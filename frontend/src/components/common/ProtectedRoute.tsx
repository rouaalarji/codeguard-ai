import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { FullPageSpinner } from "./Spinner";

/** Pages privees: sans utilisateur connecte, on renvoie vers /login. */
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageSpinner label="Vérification de la session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Pages login/register: si on est deja connecte, on va au tableau de bord. */
export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner label="Chargement…" />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
