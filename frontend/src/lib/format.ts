/** Le backend peut renvoyer une date sans fuseau (SQLite): on la traite comme UTC. */
export function parseDate(value: string): Date {
  const hasTimezone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  return new Date(hasTimezone ? value : `${value}Z`);
}

export function formatDate(value: string): string {
  return parseDate(value).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}

export function formatDay(value: string): string {
  return parseDate(value).toLocaleDateString("fr-FR", { dateStyle: "long" });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  return `${(bytes / 1024).toFixed(1)} Ko`;
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}
