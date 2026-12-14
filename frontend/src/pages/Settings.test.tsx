import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../hooks/useAuth";
import { ThemeProvider } from "../hooks/useTheme";
import { tokenStore } from "../services/api";
import * as authService from "../services/auth";
import * as github from "../services/github";
import Settings from "./Settings";

vi.mock("../services/auth");
vi.mock("../services/github");
const mocked = vi.mocked(github);
const CONNECTED = { connected: true, github_username: "octocat", connected_at: "2026-12-07T10:00:00", warnings: [] };
const DISCONNECTED = { connected: false, github_username: null, connected_at: null, warnings: [] };

function setup() {
  tokenStore.set("jwt");
  vi.mocked(authService.fetchMe).mockResolvedValue({ id: 1, username: "chadha", email: "chadha@example.com", created_at: "2026-11-02T10:00:00" });
  return render(
    <ThemeProvider>
      <MemoryRouter>
        <AuthProvider>
          <Settings />
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-accent");
});

describe("Settings", () => {
  it("affiche le profil sans heure", async () => {
    mocked.getGitHubStatus.mockResolvedValue(DISCONNECTED);
    setup();
    expect(await screen.findByText("chadha@example.com")).toBeInTheDocument();
    expect(screen.getByText(/Membre depuis le 2 novembre 2026/)).toBeInTheDocument();
  });

  it("change le theme et l'accent et les memorise", async () => {
    mocked.getGitHubStatus.mockResolvedValue(DISCONNECTED);
    setup();
    const theme = await screen.findByRole("radiogroup", { name: "Thème" });
    expect(within(theme).getByRole("radio", { name: /Clair/ })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(within(theme).getByRole("radio", { name: /Sombre/ }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("codeguard_theme")).toBe("dark");

    const accents = screen.getByRole("radiogroup", { name: "Couleur d'accent" });
    expect(within(accents).getAllByRole("radio")).toHaveLength(6);
    await userEvent.click(within(accents).getByRole("radio", { name: "Orange" }));
    expect(document.documentElement.dataset.accent).toBe("orange");
    expect(within(accents).getByRole("radio", { name: "Orange" })).toHaveAttribute("aria-checked", "true");
    expect(localStorage.getItem("codeguard_accent")).toBe("orange");
  });

  it("memorise la preference d'utilisation de l'IA", async () => {
    mocked.getGitHubStatus.mockResolvedValue(DISCONNECTED);
    setup();
    const toggle = await screen.findByRole("switch", { name: /Utiliser l'IA par défaut/ });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(localStorage.getItem("codeguard_use_ai_default")).toBe("false");
  });

  it("propose la connexion GitHub quand elle n'existe pas et affiche les avertissements", async () => {
    mocked.getGitHubStatus.mockResolvedValue(DISCONNECTED);
    mocked.connectGitHub.mockResolvedValue({ ...CONNECTED, warnings: ["Ce token a des droits trop larges (repo)."] });
    setup();
    await userEvent.type(await screen.findByLabelText("Token GitHub"), "ghp_" + "Z9y8X7w6V5".repeat(4));
    await userEvent.click(screen.getByRole("button", { name: "Connecter" }));
    expect(await screen.findByText(/droits trop larges/)).toBeInTheDocument();
    expect(screen.getByText(/@octocat/)).toBeInTheDocument();
  });

  it("deconnecte GitHub apres confirmation", async () => {
    mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
    mocked.disconnectGitHub.mockResolvedValue(undefined);
    setup();
    expect(await screen.findByText(/Connecté en tant que/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Déconnecter" }));
    expect(mocked.disconnectGitHub).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Oui" }));
    expect(mocked.disconnectGitHub).toHaveBeenCalledTimes(1);
    expect(await screen.findByLabelText("Token GitHub")).toBeInTheDocument();
  });

  it("permet de remplacer le token", async () => {
    mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Remplacer le token" }));
    expect(screen.getByRole("button", { name: "Enregistrer le nouveau token" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(screen.queryByRole("button", { name: "Enregistrer le nouveau token" })).not.toBeInTheDocument();
  });

  it("deconnecte l'utilisateur de CodeGuard", async () => {
    mocked.getGitHubStatus.mockResolvedValue(DISCONNECTED);
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Se déconnecter" }));
    expect(tokenStore.get()).toBeNull();
  });
});
