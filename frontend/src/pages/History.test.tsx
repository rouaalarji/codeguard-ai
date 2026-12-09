import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { makeSummary } from "../test/fixtures";
import * as analysisService from "../services/analysis";
import History from "./History";

vi.mock("../services/analysis");
const mocked = vi.mocked(analysisService);

function setup() {
  return render(
    <MemoryRouter>
      <History />
    </MemoryRouter>,
  );
}

const page = [
  makeSummary({ id: 3, project_name: "API paiement", language: "java" }),
  makeSummary({ id: 2, project_name: "Script ETL", language: "python" }),
  makeSummary({ id: 1, project_name: "API utilisateurs", language: "python" }),
];

beforeEach(() => vi.resetAllMocks());

describe("History", () => {
  it("liste les analyses recuperees", async () => {
    mocked.listAnalyses.mockResolvedValue(page);
    setup();
    expect(await screen.findByRole("link", { name: "API paiement" })).toBeInTheDocument();
    expect(mocked.listAnalyses).toHaveBeenCalledWith(20, 0);
    expect(screen.getByText(/3 analyses affichées/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Charger plus" })).not.toBeInTheDocument();
  });

  it("filtre par nom et par langage", async () => {
    mocked.listAnalyses.mockResolvedValue(page);
    setup();
    await screen.findByRole("link", { name: "API paiement" });
    await userEvent.type(screen.getByLabelText("Rechercher un projet"), "api");
    expect(screen.getByText(/2 analyses affichées/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Script ETL" })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Filtrer par langage"), "python");
    expect(screen.getByText(/1 analyse affichée/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "API utilisateurs" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Rechercher un projet"), "zzz");
    expect(screen.getByText(/Aucune analyse ne correspond/)).toBeInTheDocument();
  });

  it("supprime une analyse apres confirmation", async () => {
    mocked.listAnalyses.mockResolvedValue(page);
    mocked.deleteAnalysis.mockResolvedValue(undefined);
    setup();
    await screen.findByRole("link", { name: "Script ETL" });
    await userEvent.click(screen.getByRole("button", { name: "Supprimer l'analyse Script ETL" }));
    await userEvent.click(screen.getByRole("button", { name: "Oui" }));
    expect(mocked.deleteAnalysis).toHaveBeenCalledWith(2);
    await vi.waitFor(() => expect(screen.queryByRole("link", { name: "Script ETL" })).not.toBeInTheDocument());
    expect(screen.getByText(/2 analyses affichées/)).toBeInTheDocument();
  });

  it("affiche l'erreur si la suppression echoue et garde la ligne", async () => {
    mocked.listAnalyses.mockResolvedValue(page);
    mocked.deleteAnalysis.mockRejectedValue(new Error("boom"));
    setup();
    await screen.findByRole("link", { name: "Script ETL" });
    await userEvent.click(screen.getByRole("button", { name: "Supprimer l'analyse Script ETL" }));
    await userEvent.click(screen.getByRole("button", { name: "Oui" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Script ETL" })).toBeInTheDocument();
  });

  it("charge la page suivante avec le bon decalage", async () => {
    const full = Array.from({ length: 20 }, (_, i) => makeSummary({ id: 100 - i, project_name: `Projet ${i}` }));
    mocked.listAnalyses.mockResolvedValueOnce(full).mockResolvedValueOnce([makeSummary({ id: 1, project_name: "Dernier" })]);
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Charger plus" }));
    expect(mocked.listAnalyses).toHaveBeenLastCalledWith(20, 20);
    expect(await screen.findByRole("link", { name: "Dernier" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Charger plus" })).not.toBeInTheDocument();
  });

  it("gere l'historique vide et l'erreur de chargement", async () => {
    mocked.listAnalyses.mockResolvedValueOnce([]);
    const { unmount } = setup();
    expect(await screen.findByText("Ton historique est vide.")).toBeInTheDocument();
    unmount();
    mocked.listAnalyses.mockRejectedValueOnce(new Error("boom"));
    setup();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("garde les filtres dans le tableau uniquement", async () => {
    mocked.listAnalyses.mockResolvedValue(page);
    setup();
    await screen.findByRole("link", { name: "API paiement" });
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(4); // en-tete + 3 lignes
  });
});
