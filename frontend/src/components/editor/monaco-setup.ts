/**
 * Monaco est embarque dans l'application (pas de CDN): l'editeur fonctionne meme hors ligne,
 * sur un reseau filtre, et sans dependre d'un service externe.
 * Ce module n'est charge que par les pages qui affichent du code (chargement a la demande).
 */
import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import TsWorker from "monaco-editor/language/typescript/ts.worker?worker";

self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    if (label === "typescript" || label === "javascript") return new TsWorker();
    return new EditorWorker();
  },
};

// Le code analyse est souvent un extrait: on garde la coloration et les erreurs de syntaxe,
// mais pas les erreurs "semantiques" (modules introuvables, types manquants...).
const quiet = { noSemanticValidation: true, noSyntaxValidation: false, noSuggestionDiagnostics: true };
monaco.typescript.typescriptDefaults.setDiagnosticsOptions(quiet);
monaco.typescript.javascriptDefaults.setDiagnosticsOptions(quiet);

loader.config({ monaco });
