import { api } from "./api";
import { downloadReport } from "./reports";

function setup(headers: Record<string, string>) {
  vi.restoreAllMocks(); // evite d'empiler les espions entre deux appels
  vi.spyOn(api, "get").mockResolvedValue({ data: new Blob(["x"]), headers });
  const click = vi.fn();
  const created: HTMLAnchorElement[] = [];
  const realCreate = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
    const el = realCreate(tag);
    if (tag === "a") {
      (el as HTMLAnchorElement).click = click;
      created.push(el as HTMLAnchorElement);
    }
    return el;
  });
  URL.createObjectURL = vi.fn(() => "blob:fake");
  URL.revokeObjectURL = vi.fn();
  return { click, created };
}

afterEach(() => vi.restoreAllMocks());

describe("downloadReport", () => {
  it("telecharge un rapport d'analyse avec le nom donne par le serveur", async () => {
    const { click, created } = setup({ "content-disposition": 'attachment; filename="rapport-api-12.md"' });
    await downloadReport("analysis", 12, "markdown");
    expect(api.get).toHaveBeenCalledWith("/api/reports/12/markdown", { responseType: "blob" });
    expect(created[0].download).toBe("rapport-api-12.md");
    expect(created[0].href).toContain("blob:fake");
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("utilise la route des revues de Pull Request", async () => {
    setup({ "content-disposition": 'attachment; filename="revue-octocat-hello-pr-5.pdf"' });
    await downloadReport("review", 3, "pdf");
    expect(api.get).toHaveBeenCalledWith("/api/reports/pull-requests/3/pdf", { responseType: "blob" });
  });

  it("neutralise les separateurs de chemin et prevoit un nom par defaut", async () => {
    const a = setup({ "content-disposition": 'attachment; filename="../../evil.md"' });
    await downloadReport("analysis", 1, "markdown");
    expect(a.created[0].download).not.toContain("/");
    const b = setup({});
    await downloadReport("analysis", 7, "pdf");
    expect(b.created[0].download).toBe("rapport-7.pdf");
  });
});
