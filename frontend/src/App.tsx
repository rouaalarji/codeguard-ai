import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { FullPageSpinner } from "./components/common/Spinner";
import { ProtectedRoute, PublicOnlyRoute } from "./components/common/ProtectedRoute";
import { AppLayout } from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import GitHubRepoFiles from "./pages/GitHubRepoFiles";
import GitHubRepositories from "./pages/GitHubRepositories";
import History from "./pages/History";
import Login from "./pages/Login";
import PullRequestDetail from "./pages/PullRequestDetail";
import PullRequests from "./pages/PullRequests";
import Register from "./pages/Register";
import Settings from "./pages/Settings";

// Les pages qui embarquent l'editeur Monaco sont chargees a la demande (bundle plus leger).
const NewAnalysis = lazy(() => import("./pages/NewAnalysis"));
const AnalysisResults = lazy(() => import("./pages/AnalysisResults"));
const PullRequestReviewResult = lazy(() => import("./pages/PullRequestReviewResult"));

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="/analysis/new" element={<NewAnalysis />} />
            <Route path="/analysis/:id" element={<AnalysisResults />} />
            <Route path="/github" element={<GitHubRepositories />} />
            <Route path="/github/:owner/:repo" element={<GitHubRepoFiles />} />
            <Route path="/pull-requests" element={<PullRequests />} />
            <Route path="/pull-requests/:owner/:repo/:number" element={<PullRequestDetail />} />
            <Route path="/reviews/:id" element={<PullRequestReviewResult />} />
            <Route path="/history" element={<History />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
