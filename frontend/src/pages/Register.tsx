import { UserPlus } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { TextField } from "../components/common/TextField";
import { useAuth } from "../hooks/useAuth";
import { getErrorMessage } from "../services/api";
import { AuthShell } from "./AuthShell";

const USERNAME_RE = /^[A-Za-z0-9_.-]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ username?: string; email?: string; password?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!USERNAME_RE.test(username)) next.username = "3 à 30 caractères : lettres, chiffres, point, tiret ou underscore.";
    if (!EMAIL_RE.test(email)) next.email = "Saisis une adresse email valide.";
    if (password.length < 8 || password.length > 64) next.password = "Le mot de passe doit contenir entre 8 et 64 caractères.";
    setErrors(next);
    setApiError(null);
    if (Object.keys(next).length > 0) return;

    setLoading(true);
    try {
      await register(username, email, password);
      navigate("/", { replace: true });
    } catch (err) {
      setApiError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Créer un compte" subtitle="Quelques secondes pour lancer ta première revue de code.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {apiError && <Alert tone="error">{apiError}</Alert>}
        <TextField
          label="Nom d'utilisateur"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          error={errors.username}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <TextField
          label="Mot de passe"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <Button type="submit" loading={loading} icon={<UserPlus className="size-4" />} className="w-full">
          Créer mon compte
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-fg-muted">
        Déjà un compte ?{" "}
        <Link to="/login" className="font-medium text-accent-text hover:text-accent-hover">
          Se connecter
        </Link>
      </p>
    </AuthShell>
  );
}
