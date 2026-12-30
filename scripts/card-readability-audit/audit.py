"""Card readability audit, in a real browser.

Renders the public card and the editor preview for every template (40 plus the full-width layout)
in light and dark app theme, in four palettes (the template's own, a dark periwinkle one, a pale one
and a near-black one), and at the largest and smallest text sizes and with a thin heading font.
Every visible text node is measured against the pixels actually behind it, so gradients, see-through
surfaces and photos are all counted. Anything under 4.5:1 (3:1 for 24px, or 18.66px bold) is reported,
as is any word drawn across two lines.

Needs a signed-in test account that has a published card with every section filled in.
  bun scripts/card-readability-audit/looks.ts                 # writes looks.json beside this file
  AUDIT_HANDLE=<handle> AUDIT_NAME="<name on the card>" python3 scripts/card-readability-audit/audit.py --out public.jsonl
  AUDIT_HANDLE=... AUDIT_NAME=... python3 scripts/card-readability-audit/audit.py --editor --out editor.jsonl
  python3 scripts/card-readability-audit/agg.py public.jsonl   # totals, worst ratio, failures by source line
Nothing is saved: the look under test is swapped into the card request in the browser only.
The same rules run on every test run, without a browser, in src/test/cardReadability.test.tsx.
"""
import os
import asyncio, json, sys, io, argparse, re, time
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright

HERE = Path(__file__).parent
APP = "http://localhost:8080"
HANDLE = os.environ.get("AUDIT_HANDLE", "")
NAME = os.environ.get("AUDIT_NAME", "")
DSF = 2
BASE = {"cover_url": "https://picsum.photos/seed/gz-cover/900/1200", "logo_url": "https://picsum.photos/seed/gz-logo/300/300", "job_title": "CEO/Founder",
        "cta_config": [{"id": "call", "label": "Call", "enabled": True, "isPrimary": True}, {"id": "text", "label": "Text", "enabled": True, "isPrimary": False},
                       {"id": "quote", "label": "Get a quote", "enabled": True, "isPrimary": False}, {"id": "book", "label": "Book Now", "enabled": True, "isPrimary": False},
                       {"id": "vcard", "label": "Save", "enabled": True, "isPrimary": False}]}
PALETTES = {
    "default": None,
    "owner": {"primary": "#85a8f4", "accent": "#0ea5e9", "secondary": "#C7D2FE", "background": "#0C0A1D"},
    "light": {"primary": "#FDE68A", "accent": "#FBCFE8", "secondary": "#E5E7EB", "background": "#FFFBEB"},
    "dark": {"primary": "#1E3A8A", "accent": "#3B0764", "secondary": "#1F2937", "background": "#0A0A0F"},
}
VARIANTS = {
    "base": {},
    "big": {"nameScale": 1.4, "textScale": 1.4, "buttonScale": 1.4},
    "small": {"nameScale": 0.8, "textScale": 0.8, "buttonScale": 0.8},
    "thin": {"primary": "Raleway", "nameFontWeight": 300},
}
LOOKS = json.load(open(HERE / "looks.json"))

def theme_for(tid, pal, var):
    t = {**BASE, **LOOKS[tid]}
    if PALETTES[pal]: t["palette"] = PALETTES[pal]
    if VARIANTS[var]: t["fonts"] = {**(t.get("fonts") or {}), **VARIANTS[var]}
    return t

COLLECT = r"""
(root) => {
  const scope = root ? document.querySelector(root) : document.body;
  if (!scope) return {items: [], broken: [], scrollW: 0};
  const out = [], broken = [];
  const sx = 0, sy = 0; const ids = (window.__aud ||= new WeakMap()); window.__audN ||= 0; const VH = innerHeight, VW = innerWidth;
  const idOf = (n) => { if (!ids.has(n)) ids.set(n, ++window.__audN); return ids.get(n); };
  const clipCache = new Map(), opCache = new Map();
  const clipOf = (el) => {
    if (!el || el === document.documentElement) return [-1e9, -1e9, 1e9, 1e9];
    if (clipCache.has(el)) return clipCache.get(el);
    const p = clipOf(el.parentElement); let c = p.slice();
    const cs = getComputedStyle(el);
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
      const r = el.getBoundingClientRect();
      if (cs.overflowX !== 'visible') { c[0] = Math.max(c[0], r.left); c[2] = Math.min(c[2], r.right); }
      if (cs.overflowY !== 'visible') { c[1] = Math.max(c[1], r.top); c[3] = Math.min(c[3], r.bottom); }
    }
    clipCache.set(el, c); return c;
  };
  const opOf = (el) => {
    if (!el) return 1;
    if (opCache.has(el)) return opCache.get(el);
    const v = parseFloat(getComputedStyle(el).opacity) * opOf(el.parentElement);
    opCache.set(el, v); return v;
  };
  const srcOf = (el) => {
    const h = el.closest('[data-tsd-source]');
    return h ? h.getAttribute('data-tsd-source').replace('/src/modules/', '').replace('/src/', '') : '';
  };
  const where = (el) => {
    const s = el.closest('[id],[data-card-slot],[data-section]');
    return s ? (s.id || s.getAttribute('data-card-slot') || s.getAttribute('data-section') || '') : '';
  };
  const push = (el, text, rects, color, kind, node) => {
    const cs = getComputedStyle(el);
    const c = clipOf(el);
    const rr = [];
    for (const r of rects) {
      const x1 = Math.max(r.left, c[0]), y1 = Math.max(r.top, c[1]), x2 = Math.min(r.right, c[2]), y2 = Math.min(r.bottom, c[3]);
      if (x2 - x1 >= 2 && y2 - y1 >= 2) rr.push([x1 + sx, y1 + sy, x2 + sx, y2 + sy]);
    }
    if (!rr.length) return;
    const top = Math.min(...rr.map((r) => r[1])), bot = Math.max(...rr.map((r) => r[3]));
    const floor = VH - (window.__audBottom || 0); // the editor's own bottom bar fades over the last strip of the card
    if (bot <= 0 || top >= floor) return;
    if ((top < 0 || bot > floor) && bot - top < floor) return; // wait for the screen that shows it whole
    for (const r0 of rr) { // every line of it must be on top here; otherwise a later screen measures it
      const cx = Math.min(VW - 1, Math.max(0, (r0[0] + r0[2]) / 2));
      for (const cy of [r0[1] + 1, (r0[1] + r0[3]) / 2, r0[3] - 1]) {
        const hit = document.elementFromPoint(cx, Math.min(VH - 1, Math.max(0, cy)));
        if (hit && !(el.contains(hit) || hit.contains(el))) return;
      }
    }
    out.push({ id: idOf(node), text: text.slice(0, 60), rects: rr, color, fill: cs.webkitTextFillColor, clip: cs.backgroundClip || cs.webkitBackgroundClip,
      fs: parseFloat(cs.fontSize), fw: parseInt(cs.fontWeight) || 400, op: opOf(el), src: srcOf(el), where: where(el), kind,
      fixed: !!(function f(e){ for (; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') return true; } return false; })(el) });
  };
  const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const text = n.nodeValue.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const el = n.parentElement; if (!el) continue;
    if (el.closest('script,style,noscript,[disabled],[aria-disabled="true"],select,option,[data-audit-skip]')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible' || cs.display === 'none') continue;
    const range = document.createRange(); range.selectNodeContents(n);
    push(el, text, [...range.getClientRects()], cs.color, 'text', n);
    // words split across lines
    const raw = n.nodeValue; const re = /\S+/g; let m;
    while ((m = re.exec(raw))) {
      if (m[0].length < 3) continue;
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const tops = new Set([...r.getClientRects()].filter((q) => q.width > 0.5).map((q) => Math.round(q.top / 4)));
      if (tops.size > 1) broken.push({ id: idOf(n) + ':' + m.index, word: m[0].slice(0, 40), src: srcOf(el), where: where(el), w: Math.round(el.getBoundingClientRect().width) });
    }
  }
  for (const el of scope.querySelectorAll('input,textarea')) {
    if (el.disabled || el.type === 'hidden' || el.type === 'file' || el.type === 'range' || el.type === 'checkbox' || el.type === 'radio') continue;
    const cs = getComputedStyle(el);
    if (cs.visibility !== 'visible' || cs.display === 'none') continue;
    const r = el.getBoundingClientRect();
    const pl = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), pr = parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4, pt = parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth);
    const box = el.tagName === 'TEXTAREA' ? { left: r.left + pl, right: r.right - pr, top: r.top + pt, bottom: Math.min(r.bottom - 2, r.top + pt + lh) } : { left: r.left + pl, right: r.right - pr, top: r.top + 2, bottom: r.bottom - 2 };
    if (el.value) push(el, el.value, [box], cs.color, 'value', el);
    else if (el.placeholder) push(el, el.placeholder, [box], getComputedStyle(el, '::placeholder').color, 'placeholder', el);
  }
  return { items: out, broken, scrollW: document.documentElement.scrollWidth - document.documentElement.clientWidth };
}
"""
HIDE = """*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important;text-decoration-color:transparent!important}
::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important}"""
FREEZE = "*,*::before,*::after{transition:none!important;animation-play-state:paused!important;caret-color:transparent!important}"

def lin(c):
    c = c / 255.0
    return np.where(c <= 0.03928, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lum(a):
    l = lin(a.astype(np.float64))
    return 0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2]
def parse_rgba(s):
    m = re.match(r"rgba?\(([^)]+)\)", s or "")
    if not m: return None
    p = [float(x) for x in re.split(r"[ ,/]+", m.group(1).strip()) if x]
    return (p[0], p[1], p[2], p[3] if len(p) > 3 else 1.0)

def analyse(items, A, B):
    res, unpainted = [], 0
    H, W = A.shape[:2]
    for it in items:
        if it['op'] < 0.05: continue
        fg_all, bg_all, fromA = [], [], False
        col = parse_rgba(it["color"])
        fill = parse_rgba(it["fill"])
        if fill and col and fill != col: col = fill
        gradient_text = (col is not None and col[3] == 0)
        for (x1, y1, x2, y2) in it["rects"]:
            X1, Y1, X2, Y2 = int(x1 * DSF), int(y1 * DSF), int(np.ceil(x2 * DSF)), int(np.ceil(y2 * DSF))
            X1, Y1, X2, Y2 = max(X1, 0), max(Y1, 0), min(X2, W), min(Y2, H)
            if X2 <= X1 or Y2 <= Y1: continue
            a = A[Y1:Y2, X1:X2, :3].astype(np.int32); b = B[Y1:Y2, X1:X2, :3].astype(np.int32)
            d = np.abs(a - b).max(axis=2)
            mx = d.max()
            if mx < 12: continue
            mask = d >= max(12, 0.6 * mx)
            bg = b[mask]
            if gradient_text or col is None:
                fg = a[mask]; fromA = True
            else:
                al = col[3] * it["op"]
                fg = al * np.array(col[:3]) + (1 - al) * bg
            fg_all.append(fg); bg_all.append(bg)
        if not fg_all:
            unpainted += 1; continue
        fg = np.concatenate(fg_all); bg = np.concatenate(bg_all)
        lf, lb = lum(fg), lum(bg)
        ratio = (np.maximum(lf, lb) + 0.05) / (np.minimum(lf, lb) + 0.05)
        r = float(np.percentile(ratio, 10))
        large = it["fs"] >= 24 or (it["fs"] >= 18.66 and it["fw"] >= 700)
        need = 3.0 if large else 4.5
        res.append({"id": it["id"], "text": it["text"], "ratio": round(r, 2), "need": need, "ok": r >= need - 0.005, "fs": it["fs"], "fw": it["fw"], "op": round(it["op"], 2),
                    "color": it["color"], "bg": "#%02x%02x%02x" % tuple(int(v) for v in np.median(bg, axis=0)), "src": it["src"], "where": it["where"], "kind": it["kind"],
                    "y": int(it["rects"][0][1]), "px": int(len(ratio))})
    return res, unpainted

async def raf(page):
    await page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")

async def settle(page):
    h = await page.evaluate("document.documentElement.scrollHeight")
    vh = page.viewport_size["height"]
    for y in range(0, h + vh, vh // 2):
        await page.evaluate(f"window.scrollTo(0,{y})")
        await raf(page)
    try:
        await page.wait_for_function("Array.from(document.images).every(i => i.complete)", timeout=8000)
    except Exception: pass
    await page.evaluate("document.fonts.ready")
    await page.evaluate("""async () => {
      const snap = () => { let s = 0; for (const e of document.querySelectorAll('body *')) { const c = getComputedStyle(e); s += parseFloat(c.opacity) * 1000 + (c.transform === 'none' ? 0 : c.transform.length); } return s; };
      let prev = snap(), same = 0;
      for (let i = 0; i < 60 && same < 4; i++) { await new Promise(r => setTimeout(r, 120)); const n = snap(); same = n === prev ? same + 1 : 0; prev = n; }
    }""")

async def shot(page):
    return np.array(Image.open(io.BytesIO(await page.screenshot(animations="disabled", caret="hide"))))

async def tiles(page, root=None, scroller=None, keep=None):
    """Walks the page (or one scrolling box) a screen at a time; every text is measured in the first screen that paints it whole."""
    await page.add_style_tag(content=FREEZE)
    await page.evaluate("(css) => { const s = document.createElement('style'); s.id = '__hide'; s.textContent = css; s.disabled = true; document.head.appendChild(s); s.disabled = true; }", HIDE)
    sc = scroller or "document.scrollingElement"
    total = await page.evaluate(f"{sc}.scrollHeight"); vh = await page.evaluate(f"{sc} === document.scrollingElement ? innerHeight : {sc}.clientHeight")
    done, seen, broken, scrollW, n_t = {}, set(), {}, 0, 0
    y = 0
    while True:
        await page.evaluate(f"{sc}.scrollTo(0,{y})"); await raf(page)
        # Bars that slide in over the card (sticky actions, pop-ups) must have stopped moving before anything is measured.
        await page.evaluate("""async () => {
          const snap = () => [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).position === 'fixed').map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), getComputedStyle(e).opacity].join(','); }).join('|');
          let prev = snap(), same = 0;
          for (let i = 0; i < 40 && same < 3; i++) { await new Promise(r => setTimeout(r, 100)); const n = snap(); same = n === prev ? same + 1 : 0; prev = n; }
        }""")
        if y + vh >= total: await page.evaluate("window.__audBottom = 0")  # the end of the card: nothing is left to scroll into view
        data = await page.evaluate(COLLECT, root)
        scrollW = max(scrollW, data["scrollW"])
        for b in data["broken"]: broken[b["id"]] = b
        todo = [it for it in data["items"] if it["id"] not in done]
        for it in data["items"]: seen.add(it["id"])
        if todo:
            A = await shot(page)
            await page.evaluate("document.getElementById('__hide').disabled = false"); await raf(page)
            B = await shot(page)
            await page.evaluate("document.getElementById('__hide').disabled = true"); await raf(page)
            res, _ = analyse(todo, A, B)
            for r in res: r["y"] += y; done[r["id"]] = r
            if keep: Image.fromarray(A).save(f"{keep}.{n_t}.png")
            n_t += 1
        if y + vh >= total: break
        y += int(vh * 0.45)
    return {"n": len(done), "unpainted": len(seen - set(done)), "fails": [r for r in done.values() if not r["ok"]], "broken": list(broken.values()), "scrollW": scrollW,
            "all": list(done.values()) if keep else None}

async def run_public(ctx, combo, width, keep=None):
    tid, mode, pal, var = combo
    theme = theme_for(tid, pal, var)
    page = await ctx.new_page()
    async def cards(route):
        if route.request.method != "GET": return await route.fulfill(status=200, body="[]", content_type="application/json")
        resp = await route.fetch()
        try: body = await resp.json()
        except Exception: return await route.fulfill(response=resp)
        for row in (body if isinstance(body, list) else [body]):
            if isinstance(row, dict) and "theme_json" in row: row["theme_json"] = theme
        await route.fulfill(response=resp, json=body)
    async def prof(route):
        resp = await route.fetch()
        try: body = await resp.json()
        except Exception: return await route.fulfill(response=resp)
        for row in (body if isinstance(body, list) else [body]):
            if isinstance(row, dict): row["is_on_duty"] = True
        await route.fulfill(response=resp, json=body)
    await page.route("**/rest/v1/cards*", cards)
    await page.route("**/rest/v1/rpc/get_public_card_profile*", prof)
    await page.route("**/rest/v1/analytics_events*", lambda r: r.fulfill(status=201, body="", content_type="application/json") if r.request.method == "POST" else r.continue_())
    await page.add_init_script(f"try {{ sessionStorage.setItem('popup-dismissed-{HANDLE}', '1') }} catch (e) {{}}")
    try:
        await page.set_viewport_size({"width": width, "height": 844})
        await page.goto(f"{APP}/{HANDLE}", wait_until="domcontentloaded")
        await page.get_by_text(NAME).first.wait_for(timeout=30000)
        await settle(page)
        r = await tiles(page, keep=keep)
        r["combo"] = combo
        return r
    finally:
        await page.close()

async def run_editor(ctx, combo, width, keep=None):
    tid, mode, pal, var = combo
    theme = theme_for(tid, pal, var)
    page = await ctx.new_page()
    async def cards(route):
        if route.request.method != "GET": return await route.fulfill(status=200, body="[]", content_type="application/json")
        resp = await route.fetch()
        try: body = await resp.json()
        except Exception: return await route.fulfill(response=resp)
        for row in (body if isinstance(body, list) else [body]):
            if isinstance(row, dict) and "theme_json" in row: row["theme_json"] = theme
        await route.fulfill(response=resp, json=body)
    await page.route("**/rest/v1/cards*", cards)
    await page.route("**/rest/v1/analytics_events*", lambda r: r.fulfill(status=201, body="", content_type="application/json") if r.request.method == "POST" else r.continue_())
    try:
        await page.goto(f"{APP}/app/card", wait_until="domcontentloaded")
        root = page.locator("[data-card-scroll]")
        await root.get_by_text(NAME).first.wait_for(timeout=45000)
        await page.evaluate("""async () => { const s = document.querySelector('[data-card-scroll]'); for (let y = 0; y < s.scrollHeight; y += 400) { s.scrollTo(0, y); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); } s.scrollTo(0, 0); }""")
        try: await page.wait_for_function("Array.from(document.images).every(i => i.complete)", timeout=8000)
        except Exception: pass
        await page.evaluate("document.fonts.ready")
        await page.evaluate("""async () => {
          const snap = () => { let s = 0; for (const e of document.querySelectorAll('[data-card-scroll] *')) { const c = getComputedStyle(e); s += parseFloat(c.opacity) * 1000 + (c.transform === 'none' ? 0 : c.transform.length); } return s; };
          let prev = snap(), same = 0;
          for (let i = 0; i < 60 && same < 4; i++) { await new Promise(r => setTimeout(r, 120)); const n = snap(); same = n === prev ? same + 1 : 0; prev = n; }
        }""")
        await page.evaluate("window.__audBottom = 150")
        r = await tiles(page, root="[data-card-scroll]", scroller="document.querySelector('[data-card-scroll]')", keep=keep)
        r["combo"] = combo
        return r
    finally:
        await page.close()

async def run_fade(ctx, combo, width, keep=None):
    """With motion on: after scrolling the whole card once, no text may be left part-faded."""
    tid, mode, pal, var = combo
    theme = theme_for(tid, pal, var)
    page = await ctx.new_page()
    async def cards(route):
        if route.request.method != "GET": return await route.fulfill(status=200, body="[]", content_type="application/json")
        resp = await route.fetch()
        try: body = await resp.json()
        except Exception: return await route.fulfill(response=resp)
        for row in (body if isinstance(body, list) else [body]):
            if isinstance(row, dict) and "theme_json" in row: row["theme_json"] = theme
        await route.fulfill(response=resp, json=body)
    await page.route("**/rest/v1/cards*", cards)
    await page.route("**/rest/v1/analytics_events*", lambda r: r.fulfill(status=201, body="", content_type="application/json") if r.request.method == "POST" else r.continue_())
    await page.add_init_script(f"try {{ sessionStorage.setItem('popup-dismissed-{HANDLE}', '1') }} catch (e) {{}}")
    try:
        await page.goto(f"{APP}/{HANDLE}", wait_until="domcontentloaded")
        await page.get_by_text(NAME).first.wait_for(timeout=30000)
        await settle(page)
        total = await page.evaluate("document.documentElement.scrollHeight")
        faded = {}
        y = 0
        while y < total:
            await page.evaluate(f"window.scrollTo(0,{y})"); await raf(page)
            data = await page.evaluate(COLLECT, None)
            for it in data["items"]:
                if 0.0 <= it["op"] < 0.99 and not it["fixed"]: faded[it["id"]] = {"text": it["text"], "op": round(it["op"], 2), "src": it["src"]}
            y += 500
        return {"combo": combo, "n": 0, "unpainted": 0, "fails": [], "broken": [], "scrollW": 0, "faded": list(faded.values())}
    finally:
        await page.close()

async def worker(q, ctxs, width, out, runner):
    while True:
        try: combo = q.get_nowait()
        except asyncio.QueueEmpty: return
        t = time.time()
        try:
            r = await runner(ctxs[combo[1]], combo, width)
        except Exception as e:
            r = {"combo": combo, "error": str(e)[:300]}
        out.write(json.dumps(r) + "\n"); out.flush()
        print(combo, "ERR " + r["error"] if "error" in r else f"faded={len(r.get('faded', []))} n={r['n']} fails={len(r['fails'])} broken={len(r['broken'])} unp={r['unpainted']}", f"{time.time()-t:.1f}s", flush=True)

def combos_full(tids):
    c = [(t, m, p, "base") for t in tids for m in ("light", "dark") for p in PALETTES]
    c += [(t, "light", "default", v) for t in tids for v in ("big", "small", "thin")]
    return c

async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--pal", default="")
    ap.add_argument("--out", default="public.jsonl")
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--width", type=int, default=390)
    ap.add_argument("--keep", default="")
    ap.add_argument("--shard", default="0/1")
    ap.add_argument("--skip", default="")
    ap.add_argument("--var", default="")
    ap.add_argument("--mode", default="")
    ap.add_argument("--editor", action="store_true")
    ap.add_argument("--lite", action="store_true")
    ap.add_argument("--fade", default="")
    a = ap.parse_args()
    tids = a.only.split(",") if a.only else list(LOOKS)
    combos = combos_full(tids)
    if a.pal: combos = [c for c in combos if c[2] in a.pal.split(",")]
    if a.lite: combos = [c for c in combos if c[3] == 'base' and (c[1] == 'light' or c[2] == 'default')]
    runner = run_fade if a.fade else run_editor if a.editor else run_public
    if a.fade: combos = [c for c in combos if c[3] == 'base' and c[1] == 'light']
    if a.var: combos = [c for c in combos if c[3] in a.var.split(',')]
    if a.mode: combos = [c for c in combos if c[1] == a.mode]
    if a.skip: sk = {tuple(c) for c in json.load(open(a.skip))}; combos = [c for c in combos if c not in sk]
    si, sn = map(int, a.shard.split('/')); combos = combos[si::sn]
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctxs = {}
        for mode in ("light", "dark"):
            if a.editor:
                from lovable_playwright_defaults import signed_in_context
                ctxs[mode] = await signed_in_context(b, viewport={"width": a.width, "height": 844}, device_scale_factor=DSF, reduced_motion="reduce")
                pg = await ctxs[mode].new_page(); await pg.goto(APP + "/robots.txt"); await pg.evaluate(f"localStorage.setItem('guzzl-pro-theme', '{mode}')"); await pg.close()
                continue
            ctxs[mode] = await b.new_context(viewport={"width": a.width, "height": 844}, device_scale_factor=DSF, reduced_motion=(a.fade or "reduce"),
                storage_state={"cookies": [], "origins": [{"origin": APP, "localStorage": [{"name": "guzzl-pro-theme", "value": mode}]}]})
        if a.keep:
            r = await runner(ctxs[combos[0][1]], combos[0], a.width, keep=a.keep)
            json.dump(r, open(a.keep + ".json", "w"), indent=1)
            print(len(r["all"]), "texts;", len(r["fails"]), "fails; unpainted", r["unpainted"], "broken", r["broken"])
            for f in sorted(r["fails"], key=lambda f: f["ratio"]): print(f["ratio"], f["need"], f["fs"], f["fw"], f["color"], f["bg"], repr(f["text"][:30]), f["src"], f["where"])
        else:
            q = asyncio.Queue()
            for c in combos: q.put_nowait(c)
            with open(HERE / a.out, "w") as out:
                await asyncio.gather(*[worker(q, ctxs, a.width, out, runner) for _ in range(a.workers)])
        await b.close()
asyncio.run(main())
