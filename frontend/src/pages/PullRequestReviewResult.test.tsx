import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import * as github from "../services/github";
import { makeReview, makeReviewFile } from "../test/fixtures";
import PullRequestReviewResult from "./PullRequestReviewResult";

vi.mock("../services/github");
vi.mock("../services/reports");
const mocked = vi.mocked(github);

function setup(id = "3") {
  return render(
    <MemoryRouter initialEntries={[`/reviews/${id}`]}>
      <Routes>
        <Route path="/reviews/:id" element={<PullRequestReviewResult />} />
        <Route path="/pull-requests" element={<p>Liste des PR</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe("PullRequestReviewResult", () => {
  it("affiche le verdict, les statistiques et le contexte de la PR", async () => {
    mocked.getReview.mockResolvedValue(makeReview());
    setup();
    expect(await screen.findByRole("heading", { name: "Ajoute le login" })).toBeInTheDocument();
    expect(mocked.getReview).toHaveBeenCalledWith("3");
    expect(screen.getByText(/À examiner en priorité/)).toBeInTheDocument();
    expect(screen.getByText("octocat/hello #5")).toBeInTheDocument();
    expect(screen.getByText("Mode démo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Rapport/ })).toBeInTheDocument();
    expect(screen.getByText(/portent sur les lignes ajoutées/)).toBeInTheDocument();
  });

  it("montre d'abord les problemes sur les lignes ajoutees et cache les anciens", async () => {
    mocked.getReview.mockResolvedValue(makeReview());
    setup();
    const file = await screen.findByRole("region", { name: "src/auth.py" });
    expect(within(file).getByText("B602: subprocess shell=True")).toBeInTheDocument();
    expect(within(file).getByText("Ligne ajoutée par la PR")).toBeInTheDocument();
    expect(within(file).queryByText("B307: eval utilisé")).not.toBeInTheDocument();
    await userEvent.click(within(file).getByRole("button", { name: /Afficher les 1 autre remarque/ }));
    expect(within(file).getByText("B307: eval utilisé")).toBeInTheDocument();
    expect(within(file).getByText("Déjà présent avant la PR")).toBeInTheDocument();
    expect(within(file).getByRole("link", { name: /Analyse complète/ })).toHaveAttribute("href", "/analysis/12");
  });

  it("liste les fichiers non analyses avec la raison", async () => {
    mocked.getReview.mockResolvedValue(
      makeReview({
        files: [
          makeReviewFile(),
          { ...makeReviewFile({ filename: "docs/notes.md", outcome: "skipped", reason: "Type de fichier non analysé.", analysis_id: null, findings: [], total_issues: 0, issues_in_diff: 0 }) },
          makeReviewFile({ filename: "src/broken.py", outcome: "failed", reason: "Introuvable sur GitHub.", analysis_id: null, findings: [], total_issues: 0, issues_in_diff: 0 }),
        ],
      }),
    );
    setup();
    const section = await screen.findByRole("region", { name: "Fichiers non analysés" });
    expect(within(section).getByText("docs/notes.md")).toBeInTheDocument();
    expect(within(section).getByText(/Type de fichier non analysé/)).toBeInTheDocument();
    expect(within(section).getByText(/En échec : Introuvable sur GitHub/)).toBeInTheDocument();
  });

  it("n'alarme pas quand rien de grave n'est ajoute", async () => {
    mocked.getReview.mockResolvedValue(
      makeReview({
        needs_attention: false,
        totals: { files_analyzed: 1, files_skipped: 0, files_failed: 0, total_issues: 1, issues_in_diff: 0, severity_in_diff: { Critical: 0, High: 0, Medium: 0, Low: 0 } },
        files: [makeReviewFile({ issues_in_diff: 0, findings: [makeReviewFile().findings[1]] })],
      }),
    );
    setup();
    expect(await screen.findByText(/Aucun problème critique ou élevé sur les lignes ajoutées/)).toBeInTheDocument();
    expect(screen.queryByText(/À examiner en priorité/)).not.toBeInTheDocument();
    expect(screen.getByText(/Aucun problème sur les lignes ajoutées par la Pull Request/)).toBeInTheDocument();
  });

  it("signale un diff indisponible", async () => {
    mocked.getReview.mockResolvedValue(makeReview({ files: [makeReviewFile({ diff_available: false })] }));
    setup();
    expect(await screen.findByText(/diff de ce fichier est indisponible/)).toBeInTheDocument();
  });

  it("supprime la revue apres confirmation", async () => {
    mocked.getReview.mockResolvedValue(makeReview());
    mocked.deleteReview.mockResolvedValue(undefined);
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Supprimer la revue" }));
    expect(mocked.deleteReview).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Oui" }));
    expect(mocked.deleteReview).toHaveBeenCalledWith(3);
    expect(await screen.findByText("Liste des PR")).toBeInTheDocument();
  });

  it("annule la suppression", async () => {
    mocked.getReview.mockResolvedValue(makeReview());
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Supprimer la revue" }));
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(mocked.deleteReview).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Supprimer la revue" })).toBeInTheDocument();
  });

  it("affiche un message clair quand la revue n'existe pas", async () => {
    mocked.getReview.mockRejectedValue({ response: { status: 404 } });
    setup("999");
    expect(await screen.findByRole("alert")).toHaveTextContent("Revue introuvable.");
  });
});
