import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import * as github from "../services/github";
import { makePullFiles, makeReview } from "../test/fixtures";
import PullRequestDetail from "./PullRequestDetail";

vi.mock("../services/github");
const mocked = vi.mocked(github);
const CONNECTED = { connected: true, github_username: "octocat", connected_at: "2026-12-07T10:00:00", warnings: [] };
const consentError = { isAxiosError: true, response: { status: 409, data: { detail: "Dépôt privé", code: "consent_required" } } };

function setup() {
  return render(
    <MemoryRouter initialEntries={["/pull-requests/octocat/hello/5"]}>
      <Routes>
        <Route path="/pull-requests/:owner/:repo/:number" element={<PullRequestDetail />} />
        <Route path="/reviews/:id" element={<p>Page revue</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
  mocked.getPullRequestFiles.mockResolvedValue(makePullFiles());
});

describe("PullRequestDetail", () => {
  it("affiche le titre, les statistiques et les fichiers avec leur statut d'analyse", async () => {
    setup();
    expect(await screen.findByRole("heading", { name: "Ajoute le login" })).toBeInTheDocument();
    expect(mocked.getPullRequestFiles).toHaveBeenCalledWith("octocat", "hello", "5", false);
    expect(screen.getByText("+24")).toBeInTheDocument();
    expect(screen.getByText("−3")).toBeInTheDocument();
    expect(screen.getByText(/1 analysable\)/)).toBeInTheDocument();
    expect(screen.getByText("Sera analysé")).toBeInTheDocument();
    expect(screen.getByText("Ignoré")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Voir sur GitHub/ })).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });

  it("charge les differences a la demande et les deplie", async () => {
    mocked.getPullRequestFiles
      .mockResolvedValueOnce(makePullFiles())
      .mockResolvedValueOnce(
        makePullFiles({
          files: [{ ...makePullFiles().files[0], patch: "@@ -1,2 +1,3 @@\n a\n+b\n c" }, makePullFiles().files[1]],
        }),
      );
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Afficher les différences" }));
    expect(mocked.getPullRequestFiles).toHaveBeenLastCalledWith("octocat", "hello", "5", true);
    await userEvent.click(await screen.findByRole("button", { name: "Différences de src/auth.py" }));
    const table = screen.getByRole("table", { name: "Différences du fichier" });
    expect(table.querySelector('tr[data-kind="add"]')).toHaveTextContent("b");
  });

  it("lance la revue puis ouvre son resultat", async () => {
    mocked.reviewPullRequest.mockResolvedValue(makeReview({ id: 9 }));
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Lancer la revue" }));
    expect(await screen.findByText("Page revue")).toBeInTheDocument();
    expect(mocked.reviewPullRequest).toHaveBeenCalledWith("octocat", "hello", "5", { useAi: true, consentExternalAi: undefined });
  });

  it("peut lancer la revue sans IA", async () => {
    mocked.reviewPullRequest.mockResolvedValue(makeReview({ id: 9 }));
    setup();
    await userEvent.click(await screen.findByRole("switch"));
    expect(screen.getByText(/le code reste sur ton serveur/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Lancer la revue" }));
    await screen.findByText("Page revue");
    expect(mocked.reviewPullRequest).toHaveBeenCalledWith("octocat", "hello", "5", { useAi: false, consentExternalAi: undefined });
  });

  it("demande le consentement pour un depot prive", async () => {
    mocked.reviewPullRequest.mockRejectedValueOnce(consentError).mockResolvedValueOnce(makeReview({ id: 4 }));
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Lancer la revue" }));
    await screen.findByRole("dialog");
    await userEvent.click(screen.getByRole("button", { name: "Autoriser et analyser" }));
    expect(await screen.findByText("Page revue")).toBeInTheDocument();
    expect(mocked.reviewPullRequest).toHaveBeenLastCalledWith("octocat", "hello", "5", { useAi: true, consentExternalAi: true });
  });

  it("desactive la revue quand aucun fichier n'est analysable", async () => {
    mocked.getPullRequestFiles.mockResolvedValue(makePullFiles({ files: [makePullFiles().files[1]] }));
    setup();
    expect(await screen.findByRole("button", { name: "Lancer la revue" })).toBeDisabled();
    expect(screen.getByText(/Aucun fichier de code analysable/)).toBeInTheDocument();
  });

  it("affiche l'erreur de la revue", async () => {
    mocked.reviewPullRequest.mockRejectedValue({ isAxiosError: true, response: { status: 429, data: { detail: "Trop de requêtes : réessaie dans 30 secondes." } } });
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Lancer la revue" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Trop de requêtes");
  });
});
