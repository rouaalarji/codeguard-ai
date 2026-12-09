import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { makeAnalysis } from "../test/fixtures";
import * as analysisService from "../services/analysis";
import AnalysisResults from "./AnalysisResults";

vi.mock("../services/analysis");
const mocked = vi.mocked(analysisService);

function setup(id = "7") {
  return render(
    <MemoryRouter initialEntries={[`/analysis/${id}`]}>
      <Routes>
        <Route path="/analysis/:id" element={<AnalysisResults />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe("AnalysisResults", () => {
  it("affiche scores, resume, notices, code et problemes", async () => {
    mocked.getAnalysis.mockResolvedValue(makeAnalysis());
    setup();
    expect(await screen.findByRole("heading", { name: "Mon projet" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Score de qualité: 53.5/)).toHaveTextContent("54");
    expect(screen.getByLabelText(/Score de sécurité: 41/)).toHaveTextContent("41");
    expect(screen.getByText("IA active")).toBeInTheDocument();
    expect(screen.getByText(/suggestions POTENTIELLES/)).toBeInTheDocument();
    expect(screen.getByText("Plusieurs risques de sécurité.")).toBeInTheDocument();
    expect(screen.getByLabelText("Code source analysé (lecture seule)")).toBeInTheDocument();
    expect(screen.getByText("Entrée non validée")).toBeInTheDocument();
    expect(screen.getByText("B602: shell=True")).toBeInTheDocument();
  });

  it("charge la bonne analyse depuis l'URL", async () => {
    mocked.getAnalysis.mockResolvedValue(makeAnalysis());
    setup("7");
    await screen.findByRole("heading", { name: "Mon projet" });
    expect(mocked.getAnalysis).toHaveBeenCalledWith("7");
  });

  it("affiche un message clair quand l'analyse n'existe pas", async () => {
    mocked.getAnalysis.mockRejectedValue({ response: { status: 404 } });
    setup("999");
    expect(await screen.findByRole("alert")).toHaveTextContent("Analyse introuvable.");
  });

  it("signale le mode demo comme un avertissement", async () => {
    mocked.getAnalysis.mockResolvedValue(
      makeAnalysis({ ai_mode: "demo", summary: null, notices: ["Mode demo: aucune cle GROQ_API_KEY n'est configuree."] }),
    );
    setup();
    expect(await screen.findByText("Mode démo")).toBeInTheDocument();
    expect(screen.getByText(/Mode demo: aucune cle/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Résumé de l'IA")).not.toBeInTheDocument();
  });

  it("n'affiche pas de faux score quand l'analyse a echoue", async () => {
    mocked.getAnalysis.mockResolvedValue(
      makeAnalysis({ status: "failed", quality_score: null, security_score: null, findings: [], total_issues: 0, ai_mode: "disabled" }),
    );
    setup();
    expect(await screen.findByText(/outils d'analyse ont échoué/)).toBeInTheDocument();
    expect(screen.getAllByLabelText(/non disponible/)).toHaveLength(2);
  });

  it("developpe une carte de probleme et affiche le code corrige copiable", async () => {
    mocked.getAnalysis.mockResolvedValue(makeAnalysis());
    setup();
    await screen.findByRole("heading", { name: "Mon projet" });
    // la premiere carte est ouverte par defaut: on ouvre celle de l'IA (corrected_code)
    const toggles = screen.getAllByRole("button", { name: "Développer" });
    await userEvent.click(toggles[0]);
    expect(screen.getAllByText("def calc(x: str) -> float: ...").length).toBeGreaterThan(0);
  });
});
