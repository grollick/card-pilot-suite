# Premium section skins

- Premium designs: which template wears which skin, its wording, facts and AA-checked colours live in `src/lib/cardSkins.ts`; `src/modules/card/skins/CardSkin.tsx` with `cardSkins.css` draws everything under a Pro template's top for the public card and the editor preview alike, so they cannot drift and free templates stay on the standard sections.
- Luxe gold and Glass glow copy the owner's reference files; keep their literal values as the fallbacks in `cardSkins.css` and set variables only for a pro's own colours, so the reference look cannot drift.
- Service icons come only from `src/lib/serviceIcons.ts` (whole-word matches, neutral default, optional saved pick), and sections are revealed only by `skinMotion.ts`, which also watches parts added after load, so late content is never left invisible.
