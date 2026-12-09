export const guestCookieName = "bienaider_guest";
export const guestSessionDays = 7;
export const guestSessionLifetime = guestSessionDays * 24 * 60 * 60 * 1000;

export function guestSecret(cookies: { get(name: string): { value: string } | undefined }) {
  const value = cookies.get(guestCookieName)?.value;
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}
