import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../../hooks/useAuth";
import { tokenStore } from "../../services/api";
import * as authService from "../../services/auth";
import { ProtectedRoute, PublicOnlyRoute } from "./ProtectedRoute";

vi.mock("../../services/auth");
const mocked = vi.mocked(authService);

function setup(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<p>Page login</p>} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<p>Page privée</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => vi.resetAllMocks());

describe("routes protegees", () => {
  it("redirige vers /login sans token", async () => {
    setup("/");
    expect(await screen.findByText("Page login")).toBeInTheDocument();
  });

  it("laisse passer un utilisateur connecte et le garde hors de /login", async () => {
    tokenStore.set("jwt");
    mocked.fetchMe.mockResolvedValue({ id: 1, username: "c", email: "c@example.com", created_at: "2026-12-07T10:00:00" });
    setup("/login");
    expect(await screen.findByText("Page privée")).toBeInTheDocument();
  });

  it("supprime un token invalide et renvoie vers /login", async () => {
    tokenStore.set("expire");
    mocked.fetchMe.mockRejectedValue(new Error("401"));
    setup("/");
    expect(await screen.findByText("Page login")).toBeInTheDocument();
    expect(tokenStore.get()).toBeNull();
  });
});
