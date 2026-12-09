import { Settings as SettingsIcon } from "lucide-react";
import { ComingSoon } from "../components/common/ComingSoon";

export default function Settings() {
  return (
    <ComingSoon
      icon={SettingsIcon}
      title="Paramètres"
      description="Profil, connexion GitHub et préférences d'analyse."
      day="au jour 21"
    />
  );
}
