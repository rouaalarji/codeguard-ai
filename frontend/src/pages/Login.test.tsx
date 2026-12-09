import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../hooks/useAuth";
import { tokenStore } from "../services/api";
import * as authService from "../services/auth";
import Login from "./Login";

vi.mock("../services/auth");
const mocked = vi.mocked(authService);
const USER = { id: 1, username: "chadha", email: "c@example.com", created_at: "2026-12-07T10:00:00" };

function setup() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<p>Accueil</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe("Login", () => {
  it("valide les champs vides sans appeler le serveur", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Se connecter/ }));
    expect(screen.getByText(/Saisis ton email/)).toBeInTheDocument();
    expect(screen.getByText(/Saisis ton mot de passe/)).toBeInTheDocument();
    expect(mocked.login).not.toHaveBeenCalled();
  });

  it("connecte l'utilisateur, stocke le token et redirige", async () => {
    mocked.login.mockResolvedValue("jwt-token");
    mocked.fetchMe.mockResolvedValue(USER);
    setup();
    await userEvent.type(screen.getByLabelText(/Email ou nom/), "c@example.com");
    await userEvent.type(screen.getByLabelText("Mot de passe"), "StrongPass123");
    await userEvent.click(screen.getByRole("button", { name: /Se connecter/ }));
    expect(await screen.findByText("Accueil")).toBeInTheDocument();
    expect(mocked.login).toHaveBeenCalledWith("c@example.com", "StrongPass123");
    expect(tokenStore.get()).toBe("jwt-token");
  });

  it("affiche l'erreur du serveur et ne garde pas de token", async () => {
    mocked.login.mockRejectedValue(new Error("boom"));
    setup();
    await userEvent.type(screen.getByLabelText(/Email ou nom/), "x@example.com");
    await userEvent.type(screen.getByLabelText("Mot de passe"), "mauvais");
    await userEvent.click(screen.getByRole("button", { name: /Se connecter/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/inattendue/);
    expect(tokenStore.get()).toBeNull();
  });

  it("permet d'afficher le mot de passe", async () => {
    setup();
    const input = screen.getByLabelText("Mot de passe");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    await waitFor(() => expect(input).toHaveAttribute("type", "text"));
  });
});
