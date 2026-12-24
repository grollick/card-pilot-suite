/** A distance stored in kilometres, shown in both units so it reads right in the USA and Canada. */
export function kmAndMiles(km: number): string {
  const mi = km * 0.621371;
  return `${km} km (${mi < 10 ? Math.round(mi * 10) / 10 : Math.round(mi)} mi)`;
}
