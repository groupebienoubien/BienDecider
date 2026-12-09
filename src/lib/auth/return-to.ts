export function internalReturnPath(value: string | null | undefined): string | null {
  if (!value?.startsWith("/") ||
      [...value].some((char) => char === "\\" || char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return null;

  const path = value.split(/[?#]/, 1)[0];
  if (path.includes("//") || /%(?:2f|5c|25|0[0-9a-f]|1[0-9a-f]|7f)/i.test(path)) return null;

  // URL normalization of dot segments can turn an internal path into one beginning with //.
  const { pathname } = new URL(value, "https://return.invalid");
  if (pathname.startsWith("//")) return null;
  return value;
}
