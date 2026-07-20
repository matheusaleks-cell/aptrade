export function parseDocCategories(json: string | undefined | null, fallback: string[]): string[] {
  if (!json) return fallback;
  try {
    const arr = JSON.parse(json);
    if (Array.isArray(arr) && arr.length > 0 && arr.every((x) => typeof x === "string")) return arr;
  } catch {
    // ignora JSON invalido e usa o fallback
  }
  return fallback;
}
