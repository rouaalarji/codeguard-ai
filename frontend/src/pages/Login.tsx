import { LogIn } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { TextField } from "../components/common/TextField";
import { useAuth } from "../hooks/useAuth";
import { getErrorMessage } from "../services/api";
import { AuthShell } from "./AuthShell";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!identifier.trim()) next.identifier = "Saisis ton email ou ton nom d'utilisateur.";
    if (!password) next.password = "Saisis ton mot de passe.";
    setErrors(next);
    setApiError(null);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    try {
      await login(identifier.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setApiError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Content de te revoir" subtitle="Connecte-toi pour retrouver tes analyses.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {apiError && <Alert tone="error">{apiError}</Alert>}
        <TextField
          label="Email ou nom d'utilisateur"
          autoComplete="username"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={errors.identifier}
        />
        <TextField
          label="Mot de passe"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <Button type="submit" loading={loading} icon={<LogIn className="size-4" />} className="w-full">
          Se connecter
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-fg-muted">
        Pas encore de compte ?{" "}
        <Link to="/register" className="font-medium text-accent-text hover:text-accent-hover">
          Créer un compte
        </Link>
      </p>
    </AuthShell>
  );
}
