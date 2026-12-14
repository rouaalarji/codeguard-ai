import { ArrowRight, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnalysisTable } from "../components/analysis/AnalysisTable";
import { Alert } from "../components/common/Alert";
import { Button, ButtonLink } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import { FullPageSpinner } from "../components/common/Spinner";
import { languageLabel } from "../lib/languages";
import { deleteAnalysis, listAnalyses } from "../services/analysis";
import { getErrorMessage } from "../services/api";
import type { AnalysisSummary } from "../types";

const PAGE_SIZE = 20;

export default function History() {
  const [items, setItems] = useState<AnalysisSummary[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("all");

  useEffect(() => {
    let cancelled = false;
    listAnalyses(PAGE_SIZE, 0)
      .then((page) => {
        if (cancelled) return;
        setItems(page);
        setHasMore(page.length === PAGE_SIZE);
      })
      .catch((err) => !cancelled && setError(getErrorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, []);

  async function loadMore() {
    if (!items) return;
    setLoadingMore(true);
    setActionError(null);
    try {
      const page = await listAnalyses(PAGE_SIZE, items.length);
      setItems([...items, ...page]);
      setHasMore(page.length === PAGE_SIZE);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleDelete(analysis: AnalysisSummary) {
    setActionError(null);
    try {
      await deleteAnalysis(analysis.id);
      setItems((prev) => (prev ? prev.filter((a) => a.id !== analysis.id) : prev));
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  const languages = useMemo(() => [...new Set((items ?? []).map((a) => a.language))].sort(), [items]);
  const filtering = search.trim() !== "" || language !== "all";
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (items ?? []).filter(
      (a) => (language === "all" || a.language === language) && (q === "" || a.project_name.toLowerCase().includes(q)),
    );
  }, [items, search, language]);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Historique"
        subtitle="Retrouve, rouvre et supprime tes analyses."
        actions={
          <ButtonLink to="/analysis/new" icon={<Plus className="size-4" />}>
            Nouvelle analyse
          </ButtonLink>
        }
      />

      {error ? (
        <Alert tone="error">{error}</Alert>
      ) : items === null ? (
        <FullPageSpinner label="Chargement de l'historique…" />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line-strong bg-surface py-16 text-center">
          <p className="text-sm text-fg-muted">Ton historique est vide.</p>
          <Link to="/analysis/new" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-accent-text hover:text-accent-hover">
            Lance ta première analyse
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-60 flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un projet…"
                aria-label="Rechercher un projet"
                className="w-full rounded-lg border border-line bg-surface py-2.5 pl-10 pr-3.5 shadow-card text-sm text-fg placeholder:text-fg-subtle focus:border-accent-ring focus:outline-none focus:ring-2 focus:ring-accent-ring/30"
              />
            </div>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Filtrer par langage"
              className="rounded-lg border border-line bg-surface px-3.5 py-2.5 shadow-card text-sm text-fg focus:border-accent-ring focus:outline-none focus:ring-2 focus:ring-accent-ring/30"
            >
              <option value="all">Tous les langages</option>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {languageLabel(l)}
                </option>
              ))}
            </select>
            <p className="text-xs text-fg-subtle" aria-live="polite">
              {visible.length} analyse{visible.length > 1 ? "s" : ""} affichée{visible.length > 1 ? "s" : ""}
            </p>
          </div>

          {actionError && <Alert tone="error">{actionError}</Alert>}

          {visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line py-12 text-center text-sm text-fg-muted">
              Aucune analyse ne correspond à ces filtres.
            </div>
          ) : (
            <AnalysisTable analyses={visible} onDelete={handleDelete} />
          )}

          {filtering && hasMore && (
            <p className="text-xs text-fg-subtle">Les filtres s'appliquent aux analyses déjà chargées. Charge-en plus pour élargir la recherche.</p>
          )}
          {hasMore && (
            <div className="flex justify-center">
              <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
                Charger plus
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
