import { render, screen } from "@testing-library/react";
import { ScoreGauge } from "./ScoreGauge";

describe("ScoreGauge", () => {
  it("affiche le score arrondi", () => {
    render(<ScoreGauge label="Score de qualité" score={53.5} />);
    expect(screen.getByLabelText("Score de qualité: 53.5 sur 100")).toHaveTextContent("54");
  });
  it("affiche un tiret quand le score n'existe pas", () => {
    render(<ScoreGauge label="Score de sécurité" score={null} />);
    expect(screen.getByLabelText(/non disponible/)).toHaveTextContent("—");
  });
});
