import { api } from "./api";

export type ReportKind = "analysis" | "review";
export type ReportFormat = "markdown" | "pdf";

function filenameFromDisposition(header: unknown, fallback: string): string {
  const match = typeof header === "string" ? /filename="([^"]+)"/.exec(header) : null;
  // Le nom vient du serveur (deja nettoye); on retire quand meme tout separateur de chemin.
  return match ? match[1].replace(/[\\/]/g, "_") : fallback;
}

/** Telecharge un rapport (avec le JWT) puis le propose a l'utilisateur. */
export async function downloadReport(kind: ReportKind, id: number, format: ReportFormat): Promise<void> {
  const path = kind === "analysis" ? `/api/reports/${id}/${format}` : `/api/reports/pull-requests/${id}/${format}`;
  const response = await api.get<Blob>(path, { responseType: "blob" });
  const extension = format === "pdf" ? "pdf" : "md";
  const filename = filenameFromDisposition(response.headers["content-disposition"], `rapport-${id}.${extension}`);

  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
