import { GitPullRequest } from "lucide-react";
import { ComingSoon } from "../components/common/ComingSoon";

export default function PullRequests() {
  return (
    <ComingSoon
      icon={GitPullRequest}
      title="Revue de Pull Requests"
      description="Analyse uniquement les fichiers modifiés d'une Pull Request."
      day="semaine 3 (jours 17 à 19)"
    />
  );
}
