import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as github from "../../services/github";
import { GitHubConnectCard } from "./GitHubConnectCard";

vi.mock("../../services/github");
const mocked = vi.mocked(github);
const TOKEN = "github_pat_" + "A1b2C3d4E5".repeat(3);
const STATUS = { connected: true, github_username: "octocat", connected_at: "2026-12-07T10:00:00", warnings: [] };

beforeEach(() => vi.resetAllMocks());

describe("GitHubConnectCard", () => {
  it("explique les droits minimaux a donner au token", () => {
    render(<GitHubConnectCard onConnected={vi.fn()} />);
    expect(screen.getByText(/lecture seule/)).toBeInTheDocument();
    expect(screen.getByText(/Contents et Pull requests/)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Créer un token/ });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("refuse un token mal forme sans appeler le serveur", async () => {
    render(<GitHubConnectCard onConnected={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Token GitHub"), "trop court");
    await userEvent.click(screen.getByRole("button", { name: "Connecter" }));
    expect(screen.getByText(/Colle le token complet/)).toBeInTheDocument();
    expect(mocked.connectGitHub).not.toHaveBeenCalled();
  });

  it("connecte, efface le token du champ et previent le parent", async () => {
    mocked.connectGitHub.mockResolvedValue(STATUS);
    const onConnected = vi.fn();
    render(<GitHubConnectCard onConnected={onConnected} />);
    const input = screen.getByLabelText("Token GitHub") as HTMLInputElement;
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveAttribute("autocomplete", "off");
    await userEvent.type(input, ` ${TOKEN} `);
    await userEvent.click(screen.getByRole("button", { name: "Connecter" }));
    expect(mocked.connectGitHub).toHaveBeenCalledWith(TOKEN);
    expect(onConnected).toHaveBeenCalledWith(STATUS);
    expect(input.value).toBe("");
  });

  it("affiche l'erreur du serveur et garde le formulaire", async () => {
    mocked.connectGitHub.mockRejectedValue(new Error("boom"));
    const onConnected = vi.fn();
    render(<GitHubConnectCard onConnected={onConnected} />);
    await userEvent.type(screen.getByLabelText("Token GitHub"), TOKEN);
    await userEvent.click(screen.getByRole("button", { name: "Connecter" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(onConnected).not.toHaveBeenCalled();
  });
});
