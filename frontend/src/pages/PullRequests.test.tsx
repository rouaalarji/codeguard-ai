import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import * as github from "../services/github";
import { makePullRequest, makeRepo } from "../test/fixtures";
import PullRequests from "./PullRequests";

vi.mock("../services/github");
const mocked = vi.mocked(github);
const CONNECTED = { connected: true, github_username: "octocat", connected_at: "2026-12-07T10:00:00", warnings: [] };
const REPOS = { items: [makeRepo(), makeRepo({ full_name: "octocat/other", name: "other" })], page: 1, has_next: false };

function setup(url = "/pull-requests") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <PullRequests />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocked.getGitHubStatus.mockResolvedValue(CONNECTED);
  mocked.listRepositories.mockResolvedValue(REPOS);
  mocked.listReviews.mockResolvedValue([]);
  mocked.listPullRequests.mockResolvedValue({
    items: [
      makePullRequest({ number: 5, title: "Ajoute le login" }),
      makePullRequest({ number: 4, title: "Corrige le formulaire", state: "closed", merged: true }),
      makePullRequest({ number: 3, title: "Brouillon paramètres", draft: true }),
    ],
    page: 1,
    has_next: false,
  });
});

describe("PullRequests", () => {
  it("charge les Pull Requests ouvertes du premier depot", async () => {
    setup();
    expect(await screen.findByText("Ajoute le login")).toBeInTheDocument();
    expect(mocked.listPullRequests).toHaveBeenCalledWith("octocat", "hello", "open", 1);
    expect(screen.getByText("Fusionnée")).toBeInTheDocument();
    expect(screen.getByText("Brouillon")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ajoute le login" })).toHaveAttribute("href", "/pull-requests/octocat/hello/5");
    expect(screen.getByRole("link", { name: "Examiner la Pull Request 5" })).toBeInTheDocument();
  });

  it("utilise le depot passe dans l'adresse", async () => {
    setup("/pull-requests?repo=octocat%2Fother");
    await screen.findByText("Ajoute le login");
    expect(mocked.listPullRequests).toHaveBeenCalledWith("octocat", "other", "open", 1);
    expect((screen.getByLabelText("Dépôt") as HTMLSelectElement).value).toBe("octocat/other");
  });

  it("recharge la liste quand on change d'etat ou de depot", async () => {
    setup();
    await screen.findByText("Ajoute le login");
    await userEvent.click(screen.getByRole("button", { name: "Fermées" }));
    expect(mocked.listPullRequests).toHaveBeenLastCalledWith("octocat", "hello", "closed", 1);
    await userEvent.selectOptions(screen.getByLabelText("Dépôt"), "octocat/other");
    await vi.waitFor(() => expect(mocked.listPullRequests).toHaveBeenLastCalledWith("octocat", "other", "closed", 1));
  });

  it("affiche un message quand il n'y a aucune Pull Request", async () => {
    mocked.listPullRequests.mockResolvedValue({ items: [], page: 1, has_next: false });
    setup();
    expect(await screen.findByText(/Aucune Pull Request ouverte/)).toBeInTheDocument();
  });

  it("charge la page suivante", async () => {
    mocked.listPullRequests
      .mockResolvedValueOnce({ items: [makePullRequest({ number: 9, title: "Première page" })], page: 1, has_next: true })
      .mockResolvedValueOnce({ items: [makePullRequest({ number: 8, title: "Deuxième page" })], page: 2, has_next: false });
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Charger plus" }));
    expect(mocked.listPullRequests).toHaveBeenLastCalledWith("octocat", "hello", "open", 2);
    expect(await screen.findByText("Deuxième page")).toBeInTheDocument();
  });

  it("liste les revues recentes avec un lien pour les rouvrir", async () => {
    mocked.listReviews.mockResolvedValue([
      { id: 3, repository: "octocat/hello", pr_number: 5, title: "Ajoute le login", head_sha: "abc", created_at: "2026-12-07T19:56:15", ai_mode: "demo", files_analyzed: 1, total_issues: 4, issues_in_diff: 2 },
    ]);
    setup();
    expect(await screen.findByText(/2 sur les lignes ajoutées/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /octocat\/hello #5/ })).toHaveAttribute("href", "/reviews/3");
  });
});
