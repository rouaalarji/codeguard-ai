import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { fetchMe, login as loginRequest, register as registerRequest } from "../services/auth";
import { setUnauthorizedHandler, tokenStore } from "../services/api";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => tokenStore.get() !== null);

  // Au demarrage: si un token existe, on verifie qu'il est encore valide.
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null)); // token expire => retour au login
    if (!tokenStore.get()) return () => setUnauthorizedHandler(null);
    let cancelled = false;
    fetchMe()
      .then((me) => !cancelled && setUser(me))
      .catch(() => tokenStore.clear())
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const token = await loginRequest(identifier, password);
    tokenStore.set(token);
    try {
      setUser(await fetchMe());
    } catch (error) {
      tokenStore.clear();
      throw error;
    }
  }, []);

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      await registerRequest(username, email, password);
      await login(email, password); // connexion automatique apres l'inscription
    },
    [login],
  );

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit etre utilise dans <AuthProvider>");
  return ctx;
}
