import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../hooks/useAuth";
import * as authService from "../services/auth";
import Register from "./Register";

vi.mock("../services/auth");
const mocked = vi.mocked(authService);

function setup() {
  return render(
    <MemoryRouter initialEntries={["/register"]}>
      <AuthProvider>
        <Routes>
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<p>Accueil</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe("Register", () => {
  it("valide username, email et mot de passe cote client", async () => {
    setup();
    await userEvent.type(screen.getByLabelText("Nom d'utilisateur"), "a b");
    await userEvent.type(screen.getByLabelText("Email"), "pas-un-email");
    await userEvent.type(screen.getByLabelText("Mot de passe"), "123");
    await userEvent.click(screen.getByRole("button", { name: /Créer mon compte/ }));
    expect(screen.getByText(/3 à 30 caractères/)).toBeInTheDocument();
    expect(screen.getByText(/adresse email valide/)).toBeInTheDocument();
    expect(screen.getByText(/entre 8 et 64/)).toBeInTheDocument();
    expect(mocked.register).not.toHaveBeenCalled();
  });

  it("cree le compte puis connecte automatiquement", async () => {
    mocked.register.mockResolvedValue({ id: 1, username: "chadha", email: "c@example.com", created_at: "2026-12-07T10:00:00" });
    mocked.login.mockResolvedValue("jwt");
    mocked.fetchMe.mockResolvedValue({ id: 1, username: "chadha", email: "c@example.com", created_at: "2026-12-07T10:00:00" });
    setup();
    await userEvent.type(screen.getByLabelText("Nom d'utilisateur"), "chadha");
    await userEvent.type(screen.getByLabelText("Email"), "c@example.com");
    await userEvent.type(screen.getByLabelText("Mot de passe"), "StrongPass123");
    await userEvent.click(screen.getByRole("button", { name: /Créer mon compte/ }));
    expect(await screen.findByText("Accueil")).toBeInTheDocument();
    expect(mocked.register).toHaveBeenCalledWith("chadha", "c@example.com", "StrongPass123");
  });
});
