import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { makeSummary } from "../../test/fixtures";
import { AnalysisTable } from "./AnalysisTable";

const analyses = [makeSummary({ id: 1, project_name: "Projet A" }), makeSummary({ id: 2, project_name: "Projet B", quality_score: null })];

function setup(onDelete?: (a: (typeof analyses)[number]) => Promise<void>) {
  return render(
    <MemoryRouter>
      <AnalysisTable analyses={analyses} onDelete={onDelete} />
    </MemoryRouter>,
  );
}

describe("AnalysisTable", () => {
  it("affiche projets, scores, problemes et liens d'ouverture", () => {
    setup();
    expect(screen.getByRole("link", { name: "Projet A" })).toHaveAttribute("href", "/analysis/1");
    expect(screen.getByText("72")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument(); // score absent
    expect(screen.getAllByLabelText(/4 problèmes : 1 élevée, 1 moyenne, 2 faible/)).toHaveLength(2);
  });

  it("n'affiche pas de bouton supprimer sans onDelete", () => {
    setup();
    expect(screen.queryByRole("button", { name: /Supprimer/ })).not.toBeInTheDocument();
  });

  it("demande une confirmation avant de supprimer", async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    setup(onDelete);
    await userEvent.click(screen.getByRole("button", { name: "Supprimer l'analyse Projet A" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByText("Supprimer ?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Oui" }));
    expect(onDelete).toHaveBeenCalledWith(analyses[0]);
  });

  it("annule la suppression", async () => {
    const onDelete = vi.fn();
    setup(onDelete);
    await userEvent.click(screen.getByRole("button", { name: "Supprimer l'analyse Projet B" }));
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByText("Supprimer ?")).not.toBeInTheDocument();
  });
});
