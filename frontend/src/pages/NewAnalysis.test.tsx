import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { makeAnalysis } from "../test/fixtures";
import * as analysisService from "../services/analysis";
import NewAnalysis from "./NewAnalysis";

vi.mock("../services/analysis");
const mocked = vi.mocked(analysisService);

function setup() {
  return render(
    <MemoryRouter initialEntries={["/analysis/new"]}>
      <Routes>
        <Route path="/analysis/new" element={<NewAnalysis />} />
        <Route path="/analysis/:id" element={<p>Page résultats</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocked.getHealth.mockResolvedValue({ status: "ok", app: "CodeGuard AI", ai_mode: "live" });
});

describe("NewAnalysis", () => {
  it("desactive le bouton tant qu'il n'y a pas de code", () => {
    setup();
    expect(screen.getByRole("button", { name: "Lancer l'analyse" })).toBeDisabled();
  });

  it("charge l'exemple et envoie l'analyse avec les bonnes options", async () => {
    mocked.createAnalysis.mockResolvedValue(makeAnalysis({ id: 42 }));
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Charger un exemple/ }));
    expect((screen.getByTestId("monaco") as HTMLTextAreaElement).value).toContain("SuperSecret123");
    await userEvent.click(screen.getByRole("switch")); // desactive l'IA
    await userEvent.click(screen.getByRole("button", { name: "Lancer l'analyse" }));
    expect(await screen.findByText("Page résultats")).toBeInTheDocument();
    expect(mocked.createAnalysis).toHaveBeenCalledWith(
      expect.objectContaining({ language: "python", use_ai: false, project_name: "Exemple vulnérable" }),
    );
  });

  it("affiche le message d'erreur du serveur et reste sur la page", async () => {
    mocked.createAnalysis.mockRejectedValue(new Error("boom"));
    setup();
    await userEvent.type(screen.getByTestId("monaco"), "x = 1");
    await userEvent.click(screen.getByRole("button", { name: "Lancer l'analyse" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText("Page résultats")).not.toBeInTheDocument();
  });

  it("prévient quand le langage demande l'IA en mode démo", async () => {
    mocked.getHealth.mockResolvedValue({ status: "ok", app: "CodeGuard AI", ai_mode: "demo" });
    setup();
    await screen.findByText(/Mode démo/, { selector: "strong" });
    await userEvent.click(screen.getByTestId("monaco"));
    await userEvent.paste("class A {}"); // paste: "{" est un caractere special pour userEvent.type
    await userEvent.selectOptions(screen.getByLabelText("Langage"), "java");
    expect(screen.getByText(/demande l'IA/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lancer l'analyse" })).toBeDisabled();
  });

  it("refuse un fichier d'extension non autorisee", async () => {
    setup();
    await userEvent.click(screen.getByRole("tab", { name: "Importer un fichier" }));
    const input = screen.getByLabelText("Fichier de code source") as HTMLInputElement;
    await userEvent.upload(input, new File(["MZ"], "virus.exe"), { applyAccept: false });
    expect(await screen.findByText(/Type de fichier non autorisé/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lancer l'analyse" })).toBeDisabled();
  });

  it("envoie un fichier valide via l'import", async () => {
    mocked.uploadAnalysis.mockResolvedValue(makeAnalysis({ id: 9 }));
    setup();
    await userEvent.click(screen.getByRole("tab", { name: "Importer un fichier" }));
    await userEvent.upload(screen.getByLabelText("Fichier de code source"), new File(["x = 1\n"], "app.py"));
    expect(await screen.findByText(/Langage détecté/)).toHaveTextContent("Python");
    await userEvent.click(screen.getByRole("button", { name: "Lancer l'analyse" }));
    await waitFor(() => expect(mocked.uploadAnalysis).toHaveBeenCalled());
    expect(await screen.findByText("Page résultats")).toBeInTheDocument();
    expect(mocked.uploadAnalysis.mock.calls[0][1]).toEqual({ projectName: undefined, useAi: true });
  });
});
