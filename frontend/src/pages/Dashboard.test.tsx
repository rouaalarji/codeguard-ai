import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../hooks/useAuth";
import { makeStats, makeSummary } from "../test/fixtures";
import * as analysisService from "../services/analysis";
import * as authService from "../services/auth";
import { tokenStore } from "../services/api";
import * as dashboardService from "../services/dashboard";
import Dashboard from "./Dashboard";

vi.mock("../services/analysis");
vi.mock("../services/auth");
vi.mock("../services/dashboard");

async function setup() {
  tokenStore.set("jwt");
  vi.mocked(authService.fetchMe).mockResolvedValue({ id: 1, username: "chadha", email: "c@example.com", created_at: "2026-12-07T10:00:00" });
  render(
    <MemoryRouter>
      <AuthProvider>
        <Dashboard />
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe("Dashboard", () => {
  it("affiche les statistiques, les langages et les analyses recentes", async () => {
    vi.mocked(dashboardService.getDashboardStats).mockResolvedValue(makeStats());
    vi.mocked(analysisService.listAnalyses).mockResolvedValue([makeSummary({ project_name: "Projet récent" })]);
    await setup();

    expect(await screen.findByText("Analyses réalisées")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("48")).toBeInTheDocument();
    expect(screen.getByText("À traiter en priorité")).toBeInTheDocument();
    expect(screen.getByText("64")).toBeInTheDocument(); // score moyen arrondi
    expect(screen.getByRole("link", { name: "Projet récent" })).toBeInTheDocument();
    expect(await screen.findByLabelText("Activité des analyses")).toBeInTheDocument();
    expect(screen.getByLabelText("Répartition par gravité")).toHaveTextContent("48");
    const langs = screen.getByLabelText("Langages les plus analysés");
    expect(langs).toHaveTextContent("Python");
    expect(langs).toHaveTextContent("Java");
    expect(await screen.findByText(/Bonjour, chadha/)).toBeInTheDocument();
    expect(dashboardService.getDashboardStats).toHaveBeenCalledWith(14);
    expect(analysisService.listAnalyses).toHaveBeenCalledWith(5);
  });

  it("montre un etat vide propre pour un nouvel utilisateur", async () => {
    vi.mocked(dashboardService.getDashboardStats).mockResolvedValue(
      makeStats({
        total_analyses: 0,
        total_issues: 0,
        critical_issues: 0,
        avg_quality_score: null,
        avg_security_score: null,
        languages: [],
        severity_distribution: { Critical: 0, High: 0, Medium: 0, Low: 0 },
      }),
    );
    vi.mocked(analysisService.listAnalyses).mockResolvedValue([]);
    await setup();

    expect(await screen.findByText("Aucune pour le moment")).toBeInTheDocument();
    expect(screen.getByText("Lance une analyse pour l'obtenir")).toBeInTheDocument();
    expect(await screen.findByText("Aucun problème détecté pour le moment.")).toBeInTheDocument();
    expect(screen.getByText("Aucune donnée pour le moment.")).toBeInTheDocument();
    expect(screen.getByText(/Lance ta première analyse/)).toBeInTheDocument();
  });

  it("affiche une erreur si les statistiques ne se chargent pas", async () => {
    vi.mocked(dashboardService.getDashboardStats).mockRejectedValue(new Error("boom"));
    vi.mocked(analysisService.listAnalyses).mockResolvedValue([]);
    await setup();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
