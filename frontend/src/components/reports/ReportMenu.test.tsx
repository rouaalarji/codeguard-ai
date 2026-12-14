import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as reports from "../../services/reports";
import { ReportMenu } from "./ReportMenu";

vi.mock("../../services/reports");
const mocked = vi.mocked(reports);

beforeEach(() => vi.resetAllMocks());

describe("ReportMenu", () => {
  it("ouvre un menu avec les formats Markdown et PDF", async () => {
    render(<ReportMenu kind="analysis" id={12} />);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Rapport/ }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Markdown/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /PDF/ })).toBeInTheDocument();
  });

  it("telecharge le format choisi puis ferme le menu", async () => {
    mocked.downloadReport.mockResolvedValue(undefined);
    render(<ReportMenu kind="review" id={3} />);
    await userEvent.click(screen.getByRole("button", { name: /Rapport/ }));
    await userEvent.click(screen.getByRole("menuitem", { name: /PDF/ }));
    expect(mocked.downloadReport).toHaveBeenCalledWith("review", 3, "pdf");
    await vi.waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("affiche l'erreur et garde le menu ouvert si le telechargement echoue", async () => {
    mocked.downloadReport.mockRejectedValue(new Error("boom"));
    render(<ReportMenu kind="analysis" id={1} />);
    await userEvent.click(screen.getByRole("button", { name: /Rapport/ }));
    await userEvent.click(screen.getByRole("menuitem", { name: /Markdown/ }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("se ferme avec Echap", async () => {
    render(<ReportMenu kind="analysis" id={1} />);
    await userEvent.click(screen.getByRole("button", { name: /Rapport/ }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
