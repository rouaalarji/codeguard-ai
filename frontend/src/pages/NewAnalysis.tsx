import { FlaskConical, Play, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileDropzone } from "../components/analysis/FileDropzone";
import { Alert } from "../components/common/Alert";
import { Button } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import { CodeEditor } from "../components/editor/CodeEditor";
import { byteLength } from "../lib/format";
import {
  EXTENSION_TO_LANGUAGE,
  LANGUAGES,
  MAX_CODE_BYTES,
  languageFromFilename,
  languageLabel,
} from "../lib/languages";
import { VULNERABLE_PYTHON_SAMPLE } from "../lib/samples";
import { createAnalysis, getHealth, uploadAnalysis } from "../services/analysis";
import { getErrorMessage } from "../services/api";
import type { HealthInfo, Language } from "../types";

type Tab = "paste" | "upload";

const TAB_LABELS: Record<Tab, string> = { paste: "Coller du code", upload: "Importer un fichier" };

export default function NewAnalysis() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("paste");
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState<Language>("python");
  const [projectName, setProjectName] = useState("");
  const [useAi, setUseAi] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((h) => !cancelled && setHealth(h))
      .catch(() => undefined); // le bandeau est optionnel
    return () => {
      cancelled = true;
    };
  }, []);

  const effectiveLanguage: Language | null = tab === "paste" ? language : file ? languageFromFilename(file.name) : null;
  const demo = health?.ai_mode === "demo";

  // Cas ou le serveur refuserait la demande: on previent avant l'envoi.
  let blocker: string | null = null;
  if (effectiveLanguage && effectiveLanguage !== "python") {
    if (!useAi) {
      blocker = `Aucun outil statique n'existe pour ${languageLabel(effectiveLanguage)} : active l'IA pour analyser ce langage.`;
    } else if (demo) {
      blocker = `L'analyse de ${languageLabel(effectiveLanguage)} demande l'IA. Configure GROQ_API_KEY côté serveur (le mode démo ne couvre que Python).`;
    }
  }

  const hasInput = tab === "paste" ? code.trim().length > 0 : file !== null;
  const canSubmit = hasInput && !blocker && !loading;

  function handleFile(next: File | null) {
    setFileError(null);
    if (!next) return setFile(null);
    if (!languageFromFilename(next.name)) {
      setFile(null);
      return setFileError(`Type de fichier non autorisé. Extensions acceptées : ${Object.keys(EXTENSION_TO_LANGUAGE).join(", ")}.`);
    }
    if (next.size > MAX_CODE_BYTES) {
      setFile(null);
      return setFileError("Fichier trop grand (200 Ko maximum).");
    }
    setFile(next);
  }

  function loadSample() {
    setTab("paste");
    setCode(VULNERABLE_PYTHON_SAMPLE);
    setLanguage("python");
    if (!projectName) setProjectName("Exemple vulnérable");
  }

  async function submit() {
    setError(null);
    if (tab === "paste" && byteLength(code) > MAX_CODE_BYTES) {
      return setError("Le code est trop long (200 Ko maximum).");
    }
    setLoading(true);
    try {
      const name = projectName.trim() || undefined;
      const result =
        tab === "paste"
          ? await createAnalysis({ code, language, project_name: name, use_ai: useAi })
          : await uploadAnalysis(file as File, { projectName: name, useAi });
      navigate(`/analysis/${result.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Nouvelle analyse"
        subtitle="Colle ou importe du code : il est analysé sans jamais être exécuté."
        actions={
          <Button variant="secondary" onClick={loadSample} icon={<FlaskConical className="size-4" />}>
            Charger un exemple vulnérable
          </Button>
        }
      />

      {demo && (
        <div className="mb-5">
          <Alert tone="warning">
            <strong className="font-semibold">Mode démo.</strong> Aucune clé IA n'est configurée : les problèmes viennent des
            vrais outils statiques, mais les recommandations sont prédéfinies (pas générées par l'IA).
          </Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section className="min-w-0 rounded-2xl border border-line bg-ink-900/80 p-4 sm:p-5">
          <div role="tablist" aria-label="Source du code" className="mb-4 inline-flex rounded-xl bg-ink-850 p-1 ring-1 ring-inset ring-line">
            {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  tab === t ? "bg-ink-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {TAB_LABELS[t]}
              </button>
            ))}
          </div>

          {tab === "paste" ? (
            <CodeEditor value={code} onChange={setCode} language={language} />
          ) : (
            <div className="space-y-3">
              <FileDropzone file={file} onFile={handleFile} accept={Object.keys(EXTENSION_TO_LANGUAGE).join(",")} />
              {fileError && <Alert tone="error">{fileError}</Alert>}
              {file && effectiveLanguage && (
                <p className="text-sm text-slate-400">
                  Langage détecté : <span className="font-medium text-slate-200">{languageLabel(effectiveLanguage)}</span>
                </p>
              )}
            </div>
          )}
        </section>

        <aside className="space-y-5 lg:sticky lg:top-8 lg:self-start">
          <div className="space-y-4 rounded-2xl border border-line bg-ink-900/80 p-5">
            <div>
              <label htmlFor="project" className="mb-1.5 block text-sm font-medium text-slate-300">
                Nom du projet <span className="font-normal text-slate-500">(facultatif)</span>
              </label>
              <input
                id="project"
                value={projectName}
                maxLength={200}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="ex. API de paiement"
                className="w-full rounded-xl border border-line bg-ink-850 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
              />
            </div>

            {tab === "paste" && (
              <div>
                <label htmlFor="language" className="mb-1.5 block text-sm font-medium text-slate-300">
                  Langage
                </label>
                <select
                  id="language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="w-full rounded-xl border border-line bg-ink-850 px-3.5 py-2.5 text-sm text-white focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-start justify-between gap-4 rounded-xl bg-ink-850 p-3.5 ring-1 ring-inset ring-line">
              <div className="min-w-0">
                <p id="ai-label" className="text-sm font-medium text-white">Utiliser l'IA</p>
                <p id="ai-desc" className="mt-1 text-xs leading-relaxed text-slate-400">
                  {demo
                    ? "Mode démo : pas de clé IA, recommandations prédéfinies."
                    : useAi
                      ? "Le code est envoyé à un service IA externe (Groq) pour générer explications et corrections."
                      : "Analyse statique seulement : le code ne quitte pas ton serveur."}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={useAi}
                aria-labelledby="ai-label"
                aria-describedby="ai-desc"
                onClick={() => setUseAi((v) => !v)}
                className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400 ${
                  useAi ? "bg-brand-600" : "bg-ink-600"
                }`}
              >
                <span
                  className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${useAi ? "left-[22px]" : "left-0.5"}`}
                />
              </button>
            </div>

            {blocker && <Alert tone="warning">{blocker}</Alert>}
            {error && <Alert tone="error">{error}</Alert>}

            <Button onClick={submit} disabled={!canSubmit} loading={loading} icon={<Play className="size-4" />} className="w-full">
              {loading ? "Analyse en cours…" : "Lancer l'analyse"}
            </Button>
            {loading && (
              <p className="text-center text-xs text-slate-500" role="status">
                Avec l'IA, cela peut prendre jusqu'à une minute.
              </p>
            )}
          </div>

          <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-slate-500">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-500/80" aria-hidden="true" />
            Ton code est analysé de façon statique : il n'est jamais exécuté.
          </p>
        </aside>
      </div>
    </div>
  );
}
