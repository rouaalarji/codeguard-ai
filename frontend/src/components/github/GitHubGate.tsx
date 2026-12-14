import { useState } from "react";
import type { ReactNode } from "react";
import { useGitHubStatus } from "../../hooks/useGitHubStatus";
import type { GitHubStatus } from "../../types";
import { Alert } from "../common/Alert";
import { FullPageSpinner } from "../common/Spinner";
import { GitHubConnectCard } from "./GitHubConnectCard";

interface GateContext {
  status: GitHubStatus;
  /** A appeler quand GitHub refuse le token enregistre: affiche le formulaire de reconnexion. */
  requireReconnect: (message?: string) => void;
}

/** Affiche le contenu seulement si GitHub est connecte; sinon, le formulaire de connexion. */
export function GitHubGate({ children }: { children: (ctx: GateContext) => ReactNode }) {
  const { status, setStatus, error, loading } = useGitHubStatus();
  const [reconnectMessage, setReconnectMessage] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  if (loading) return <FullPageSpinner label="Vérification de la connexion GitHub…" />;
  if (error) return <Alert tone="error">{error}</Alert>;

  if (!status?.connected || reconnectMessage !== null) {
    return (
      <div className="space-y-4">
        {reconnectMessage && <Alert tone="warning">{reconnectMessage}</Alert>}
        <GitHubConnectCard
          title={reconnectMessage ? "Reconnecte ton compte GitHub" : "Connecte ton compte GitHub"}
          onConnected={(s) => {
            setStatus(s);
            setWarnings(s.warnings);
            setReconnectMessage(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {warnings.map((w) => (
        <Alert key={w} tone="warning">
          {w}
        </Alert>
      ))}
      {children({
        status,
        requireReconnect: (message) =>
          setReconnectMessage(message ?? "GitHub n'accepte plus ton token : colles-en un nouveau pour continuer."),
      })}
    </div>
  );
}
