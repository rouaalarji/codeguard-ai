import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeAnalysis } from "../../test/fixtures";
import { IssueList } from "./IssueList";

const findings = makeAnalysis().findings; // 1 High (bandit), 1 Critical (ai), 1 Low (ruff)

describe("IssueList", () => {
  it("affiche tous les problemes puis filtre par gravite", async () => {
    render(<IssueList findings={findings} />);
    expect(screen.getByText(/3 problèmes affichés sur 3/)).toBeInTheDocument();
    const chips = within(screen.getByRole("group", { name: "Filtrer par gravité" }));
    await userEvent.click(chips.getByRole("button", { name: /Critique/ }));
    expect(screen.getByText(/1 problème affiché sur 3/)).toBeInTheDocument();
    expect(screen.getByText("Entrée non validée")).toBeInTheDocument();
    expect(screen.queryByText("B602: shell=True")).not.toBeInTheDocument();
  });

  it("filtre par origine: outils statiques vs IA", async () => {
    render(<IssueList findings={findings} />);
    await userEvent.click(screen.getByRole("button", { name: "Suggestions IA" }));
    expect(screen.getByText(/1 problème affiché sur 3/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Outils statiques" }));
    expect(screen.getByText(/2 problèmes affichés sur 3/)).toBeInTheDocument();
  });

  it("desactive les gravites sans resultat et gere la liste vide", () => {
    render(<IssueList findings={[]} />);
    expect(screen.getByText(/Aucun problème détecté/)).toBeInTheDocument();
    const chips = within(screen.getByRole("group", { name: "Filtrer par gravité" }));
    expect(chips.getByRole("button", { name: /Critique/ })).toBeDisabled();
  });
});
