import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import * as github from "../services/github";
import { makeAnalysis } from "../test/fixtures";
import GitHubRepoFiles from "./GitHubRepoFiles";

vi.mock("../services/github");
const mocked = vi.mocked(github);
const CONNECTED = { connected: true, github_username: "octocat", connected_at: "2026-12-07T10:00:00", warnings: [] };
const FILES = {
  repository: "octocat/hello",
  ref: "HEAD",
  truncated: false,
  files: [
    { path: "src/auth.py", size: 1200, sha: "a", language: "python" as const },
    { path: "web/app.ts", size: 800, sha: "b", language: "typescript" as const },
  ],
};
const consentError = { isAxiosError: true, response: { status: 409, data: { detail: "Dépôt privé", code: "consent_required" } } };

function setup() {
  return render(
    <MemoryRouter initialEntries={["/github/octocat/hello"]}>
      <Routes>
        <Route path="/github/:owner/:repo" element={<GitHubRepoFiles />} />
        <Route path="/analysis/:id" element={<p>Page résultats</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
  mocked.listRepositoryFiles.mockResolvedValue(FILES);
});

describe("GitHubRepoFiles", () => {
  it("liste les fichiers analysables et filtre par recherche", async () => {
    setup();
    expect(await screen.findByRole("button", { name: "Analyser src/auth.py" })).toBeInTheDocument();
    expect(mocked.listRepositoryFiles).toHaveBeenCalledWith("octocat", "hello");
    await userEvent.type(screen.getByLabelText("Rechercher un fichier"), "app.ts");
    expect(screen.getByText(/1 fichier sur 2/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Analyser src/auth.py" })).not.toBeInTheDocument();
  });

  it("analyse un fichier puis ouvre le resultat", async () => {
    mocked.analyzeRepositoryFile.mockResolvedValue(makeAnalysis({ id: 42 }));
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Analyser src/auth.py" }));
    expect(await screen.findByText("Page résultats")).toBeInTheDocument();
    expect(mocked.analyzeRepositoryFile).toHaveBeenCalledWith("octocat", "hello", { path: "src/auth.py", useAi: true, consentExternalAi: undefined });
  });

  it("demande le consentement pour un depot prive puis analyse avec accord", async () => {
    mocked.analyzeRepositoryFile.mockRejectedValueOnce(consentError).mockResolvedValueOnce(makeAnalysis({ id: 7 }));
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Analyser src/auth.py" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("octocat/hello");
    await userEvent.click(screen.getByRole("button", { name: "Autoriser et analyser" }));
    expect(await screen.findByText("Page résultats")).toBeInTheDocument();
    expect(mocked.analyzeRepositoryFile).toHaveBeenLastCalledWith("octocat", "hello", { path: "src/auth.py", useAi: true, consentExternalAi: true });
  });

  it("permet l'analyse statique seulement sans envoyer le code a l'IA", async () => {
    mocked.analyzeRepositoryFile.mockRejectedValueOnce(consentError).mockResolvedValueOnce(makeAnalysis({ id: 8 }));
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Analyser src/auth.py" }));
    await userEvent.click(await screen.findByRole("button", { name: "Analyse statique seulement" }));
    expect(await screen.findByText("Page résultats")).toBeInTheDocument();
    expect(mocked.analyzeRepositoryFile).toHaveBeenLastCalledWith("octocat", "hello", { path: "src/auth.py", useAi: false, consentExternalAi: undefined });
  });

  it("n'offre pas l'analyse statique pour un langage sans outil statique", async () => {
    mocked.analyzeRepositoryFile.mockRejectedValueOnce(consentError);
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Analyser web/app.ts" }));
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "Analyse statique seulement" })).not.toBeInTheDocument();
  });

  it("annuler la demande de consentement n'analyse rien", async () => {
    mocked.analyzeRepositoryFile.mockRejectedValueOnce(consentError);
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Analyser src/auth.py" }));
    await userEvent.click(await screen.findByRole("button", { name: "Annuler" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocked.analyzeRepositoryFile).toHaveBeenCalledTimes(1);
  });

  it("affiche l'erreur d'une analyse en echec", async () => {
    mocked.analyzeRepositoryFile.mockRejectedValue({ isAxiosError: true, response: { status: 413, data: { detail: "Fichier trop grand" } } });
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Analyser src/auth.py" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Fichier trop grand");
  });

  it("signale une liste tronquee et un depot sans fichier de code", async () => {
    mocked.listRepositoryFiles.mockResolvedValue({ ...FILES, truncated: true, files: [] });
    setup();
    expect(await screen.findByText(/La liste est incomplète/)).toBeInTheDocument();
    expect(screen.getByText(/Aucun fichier Python, JavaScript, TypeScript ou Java/)).toBeInTheDocument();
  });
});
