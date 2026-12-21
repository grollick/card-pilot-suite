/** Returns the value only when it is a plain public IP address; anything else is never sent to the location lookup. */
export function publicIp(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const ip = value.trim().toLowerCase();
  if (!ip || ip.length > 45) return null;

  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const p = v4.slice(1).map(Number);
    if (p.some((n) => n > 255)) return null;
    const [a, b] = p;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return null;
    if (a === 169 && b === 254) return null;
    if (a === 172 && b >= 16 && b <= 31) return null;
    if (a === 192 && b === 168) return null;
    if (a === 100 && b >= 64 && b <= 127) return null;
    return ip;
  }

  // IPv6: hex groups and colons only, at most one "::".
  if (!/^[0-9a-f:]+$/.test(ip) || !ip.includes(":")) return null;
  if ((ip.match(/::/g) ?? []).length > 1 || ip.includes(":::")) return null;
  const groups = ip.split(":");
  if (groups.length < 3 || groups.length > 8 || groups.some((g) => g.length > 4)) return null;
  if (!ip.includes("::") && groups.length !== 8) return null;
  if (ip === "::" || ip === "::1" || /^(fe[89ab]|f[cd]|ff)/.test(ip)) return null;
  return ip;
}
