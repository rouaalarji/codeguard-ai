import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CodeComparison } from "./CodeComparison";

function setup() {
  return render(<CodeComparison original={"return eval(x)"} corrected={"return ast.literal_eval(x)"} language="python" />);
}

describe("CodeComparison", () => {
  it("affiche la comparaison cote a cote par defaut", () => {
    setup();
    expect(screen.getByTestId("monaco-diff")).toHaveAttribute("data-original", "return eval(x)");
    expect(screen.getByText("Code original")).toBeInTheDocument();
    expect(screen.getByText("Code corrigé suggéré")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Comparer/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("bascule vers l'affichage texte puis revient", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Texte/ }));
    expect(screen.queryByTestId("monaco-diff")).not.toBeInTheDocument();
    expect(screen.getByText("return eval(x)")).toBeInTheDocument();
    expect(screen.getByText("return ast.literal_eval(x)")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Comparer/ }));
    expect(screen.getByTestId("monaco-diff")).toBeInTheDocument();
  });

  it("copie uniquement le code corrige", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Copier le code corrigé/ }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith("return ast.literal_eval(x)");
    expect(await screen.findByText("Copié !")).toBeInTheDocument();
  });
});
