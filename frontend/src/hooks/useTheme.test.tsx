import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider, useTheme } from "./useTheme";

function Probe() {
  const { mode, resolved, accent, setMode, setAccent } = useTheme();
  return (
    <div>
      <p data-testid="state">{`${mode}|${resolved}|${accent}`}</p>
      <button onClick={() => setMode("dark")}>dark</button>
      <button onClick={() => setMode("system")}>system</button>
      <button onClick={() => setAccent("orange")}>orange</button>
    </div>
  );
}

function mockMatchMedia(dark: boolean) {
  const listeners = new Set<(e: { matches: boolean }) => void>();
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: dark,
    addEventListener: (_: string, cb: (e: { matches: boolean }) => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: (e: { matches: boolean }) => void) => listeners.delete(cb),
  })) as unknown as typeof window.matchMedia;
  return (matches: boolean) => listeners.forEach((cb) => cb({ matches }));
}

afterEach(() => {
  // @ts-expect-error nettoyage du mock
  delete window.matchMedia;
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-accent");
});

describe("ThemeProvider", () => {
  it("demarre en theme clair avec l'accent sarcelle", () => {
    render(<ThemeProvider><Probe /></ThemeProvider>);
    expect(screen.getByTestId("state")).toHaveTextContent("light|light|teal");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.dataset.accent).toBe("teal");
  });

  it("applique et memorise le theme et l'accent", async () => {
    render(<ThemeProvider><Probe /></ThemeProvider>);
    await userEvent.click(screen.getByText("dark"));
    await userEvent.click(screen.getByText("orange"));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.accent).toBe("orange");
    expect(localStorage.getItem("codeguard_theme")).toBe("dark");
    expect(localStorage.getItem("codeguard_accent")).toBe("orange");
  });

  it("relit les choix enregistres et ignore les valeurs invalides", () => {
    localStorage.setItem("codeguard_theme", "dark");
    localStorage.setItem("codeguard_accent", "pas-une-couleur");
    render(<ThemeProvider><Probe /></ThemeProvider>);
    expect(screen.getByTestId("state")).toHaveTextContent("dark|dark|teal");
  });

  it("suit le reglage du systeme en mode Systeme", async () => {
    const emit = mockMatchMedia(true);
    render(<ThemeProvider><Probe /></ThemeProvider>);
    await userEvent.click(screen.getByText("system"));
    expect(screen.getByTestId("state")).toHaveTextContent("system|dark|teal");
    act(() => emit(false));
    expect(screen.getByTestId("state")).toHaveTextContent("system|light|teal");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("fonctionne sans provider (valeurs par defaut)", () => {
    render(<Probe />);
    expect(screen.getByTestId("state")).toHaveTextContent("light|light|teal");
  });
});
