import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import * as github from "../services/github";
import { makeRepo } from "../test/fixtures";
import GitHubRepositories from "./GitHubRepositories";

vi.mock("../services/github");
const mocked = vi.mocked(github);
const CONNECTED = { connected: true, github_username: "octocat", connected_at: "2026-12-07T10:00:00", warnings: [] };
const REPOS = [
  makeRepo({ full_name: "octocat/hello", name: "hello" }),
  makeRepo({ full_name: "octocat/secret-api", name: "secret-api", private: true, description: "API interne" }),
  makeRepo({ full_name: "octocat/old", name: "old", archived: true, description: null }),
];

function setup() {
  return render(
    <MemoryRouter>
      <GitHubRepositories />
    </MemoryRouter>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe("GitHubRepositories", () => {
  it("propose de connecter GitHub quand ce n'est pas fait", async () => {
    mocked.getGitHubStatus.mockResolvedValue({ connected: false, github_username: null, connected_at: null, warnings: [] });
    setup();
    expect(await screen.findByLabelText("Token GitHub")).toBeInTheDocument();
    expect(mocked.listRepositories).not.toHaveBeenCalled();
  });

  it("liste les depots avec leur visibilite et des liens vers fichiers et Pull Requests", async () => {
    mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
    mocked.listRepositories.mockResolvedValue({ items: REPOS, page: 1, has_next: false });
    setup();
    expect(await screen.findByText("octocat/secret-api")).toBeInTheDocument();
    expect(screen.getByText("@octocat")).toBeInTheDocument();
    expect(screen.getByText("Privé")).toBeInTheDocument();
    expect(screen.getAllByText("Public")).toHaveLength(2);
    expect(screen.getByText("Aucune description.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Analyser des fichiers/ })[0]).toHaveAttribute("href", "/github/octocat/hello");
    expect(screen.getAllByRole("link", { name: /Pull Requests/ })[0]).toHaveAttribute("href", "/pull-requests?repo=octocat%2Fhello");
  });

  it("filtre par recherche et par visibilite", async () => {
    mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
    mocked.listRepositories.mockResolvedValue({ items: REPOS, page: 1, has_next: false });
    setup();
    await screen.findByText("octocat/hello");
    await userEvent.type(screen.getByLabelText("Rechercher un dépôt"), "interne");
    expect(screen.getByText(/1 dépôt affiché/)).toBeInTheDocument();
    expect(screen.queryByText("octocat/hello")).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Rechercher un dépôt"));
    await userEvent.selectOptions(screen.getByLabelText("Filtrer par visibilité"), "public");
    expect(screen.getByText(/2 dépôts affichés/)).toBeInTheDocument();
    expect(screen.queryByText("octocat/secret-api")).not.toBeInTheDocument();
  });

  it("charge la page suivante", async () => {
    mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
    mocked.listRepositories
      .mockResolvedValueOnce({ items: [REPOS[0]], page: 1, has_next: true })
      .mockResolvedValueOnce({ items: [REPOS[1]], page: 2, has_next: false });
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Charger plus de dépôts" }));
    expect(mocked.listRepositories).toHaveBeenLastCalledWith(2);
    expect(await screen.findByText("octocat/secret-api")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Charger plus de dépôts" })).not.toBeInTheDocument();
  });

  it("demande de reconnecter quand GitHub refuse le token", async () => {
    mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
    mocked.listRepositories.mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { detail: "Ton token GitHub n'est plus valide.", code: "token_invalid" } } });
    setup();
    expect(await screen.findByText(/n'est plus valide/)).toBeInTheDocument();
    expect(screen.getByLabelText("Token GitHub")).toBeInTheDocument();
  });

  it("affiche un message quand aucun depot n'est accessible", async () => {
    mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
    mocked.listRepositories.mockResolvedValue({ items: [], page: 1, has_next: false });
    setup();
    expect(await screen.findByText(/Aucun dépôt accessible/)).toBeInTheDocument();
  });
});
