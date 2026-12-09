import { GitBranch } from "lucide-react";
import { ComingSoon } from "../components/common/ComingSoon";

export default function GitHubRepositories() {
  return (
    <ComingSoon
      icon={GitBranch}
      title="Dépôts GitHub"
      description="Connecte ton compte GitHub, choisis un dépôt et analyse ses fichiers."
      day="semaine 3 (jours 15 à 19)"
    />
  );
}
