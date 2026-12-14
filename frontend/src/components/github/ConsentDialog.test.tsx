import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConsentDialog } from "./ConsentDialog";

function setup(props: Partial<Parameters<typeof ConsentDialog>[0]> = {}) {
  const handlers = { onConsent: vi.fn(), onStaticOnly: vi.fn(), onCancel: vi.fn() };
  render(<ConsentDialog repository="octocat/secret" {...handlers} {...props} />);
  return handlers;
}

describe("ConsentDialog", () => {
  it("explique que le code d'un depot prive partirait vers un service externe", () => {
    setup();
    const dialog = screen.getByRole("dialog", { name: /Envoyer ce code à l'IA/ });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveTextContent("octocat/secret");
    expect(dialog).toHaveTextContent(/service d'IA externe/);
  });

  it("propose trois choix distincts", async () => {
    const h = setup();
    await userEvent.click(screen.getByRole("button", { name: "Autoriser et analyser" }));
    await userEvent.click(screen.getByRole("button", { name: "Analyse statique seulement" }));
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(h.onConsent).toHaveBeenCalledTimes(1);
    expect(h.onStaticOnly).toHaveBeenCalledTimes(1);
    expect(h.onCancel).toHaveBeenCalledTimes(1);
  });

  it("se ferme avec Echap, sauf pendant un traitement", async () => {
    const h = setup();
    await userEvent.keyboard("{Escape}");
    expect(h.onCancel).toHaveBeenCalledTimes(1);
  });

  it("n'offre pas l'analyse statique quand le langage n'en a pas", () => {
    setup({ staticOnlyAvailable: false });
    expect(screen.queryByRole("button", { name: "Analyse statique seulement" })).not.toBeInTheDocument();
  });

  it("ignore Echap et les clics pendant un traitement", async () => {
    const h = setup({ busy: true });
    await userEvent.keyboard("{Escape}");
    expect(h.onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled();
  });
});
