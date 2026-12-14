import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeFinding } from "../../test/fixtures";
import { IssueCard } from "./IssueCard";

describe("IssueCard", () => {
  it("presente un resultat d'outil statique comme tel", () => {
    render(<IssueCard finding={makeFinding({ source: "bandit" })} defaultOpen />);
    expect(screen.getByText(/Outil statique · Bandit/)).toBeInTheDocument();
    expect(screen.queryByText(/Suggestion IA/)).not.toBeInTheDocument();
    expect(screen.getByText("Élevée", { exact: false })).toBeDefined();
  });

  it("presente une suggestion de l'IA comme potentielle et non confirmee", () => {
    render(<IssueCard finding={makeFinding({ source: "ai", rule_id: null })} defaultOpen />);
    expect(screen.getByText(/Suggestion IA · potentiel/)).toBeInTheDocument();
    expect(screen.getByText(/Problème potentiel proposé par l'IA/)).toBeInTheDocument();
  });

  it("est repliee par defaut puis se developpe", async () => {
    render(<IssueCard finding={makeFinding({ description: "Description detaillee" })} />);
    expect(screen.queryByText("Description detaillee")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Développer" }));
    expect(screen.getByText("Description detaillee")).toBeInTheDocument();
  });

  it("appelle onGoToLine avec la bonne ligne", async () => {
    const onGoToLine = vi.fn();
    render(<IssueCard finding={makeFinding({ line_number: 15 })} onGoToLine={onGoToLine} />);
    await userEvent.click(screen.getByRole("button", { name: "Aller à la ligne 15" }));
    expect(onGoToLine).toHaveBeenCalledWith(15);
  });

  it("n'affiche pas de bouton de ligne quand le numero est inconnu", () => {
    render(<IssueCard finding={makeFinding({ line_number: null })} />);
    expect(screen.queryByRole("button", { name: /Aller à la ligne/ })).not.toBeInTheDocument();
  });

  it("compare original et correction (diff) quand les deux existent", async () => {
    render(
      <IssueCard
        finding={makeFinding({ original_code: "eval(x)", corrected_code: "ast.literal_eval(x)" })}
        language="python"
        defaultOpen
      />,
    );
    const diff = screen.getByTestId("monaco-diff");
    expect(diff).toHaveAttribute("data-original", "eval(x)");
    expect(diff).toHaveAttribute("data-modified", "ast.literal_eval(x)");
    expect(screen.getByText(/jamais modifié automatiquement/)).toBeInTheDocument();
  });

  it("affiche un simple bloc quand il n'y a que le code original", () => {
    render(<IssueCard finding={makeFinding({ original_code: "eval(x)", corrected_code: null })} defaultOpen />);
    expect(screen.queryByTestId("monaco-diff")).not.toBeInTheDocument();
    expect(screen.getByText("eval(x)")).toBeInTheDocument();
  });

  it("indique si la remarque porte sur une ligne ajoutee par la Pull Request", () => {
    const { rerender } = render(<IssueCard finding={{ ...makeFinding(), in_diff: true }} />);
    expect(screen.getByText("Ligne ajoutée par la PR")).toBeInTheDocument();
    rerender(<IssueCard finding={{ ...makeFinding(), in_diff: false }} />);
    expect(screen.getByText("Déjà présent avant la PR")).toBeInTheDocument();
    rerender(<IssueCard finding={makeFinding()} />);
    expect(screen.queryByText(/la PR/)).not.toBeInTheDocument();
  });
});
