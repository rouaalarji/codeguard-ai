import { Bot, Bug, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Brand } from "../components/layout/Sidebar";

const FEATURES = [
  { icon: Bug, title: "Analyse statique réelle", text: "Ruff et Bandit lisent ton code sans jamais l'exécuter." },
  { icon: Bot, title: "Explications et corrections", text: "L'IA explique chaque problème et propose un code corrigé." },
  { icon: Lock, title: "Tes secrets restent à toi", text: "Token GitHub chiffré, envoi à l'IA seulement avec ton accord." },
];

/** Petit apercu du produit: une remarque de revue sur du code. */
function ReviewPreview() {
  return (
    <div aria-hidden="true" className="select-none overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
      <div className="flex items-center gap-1.5 border-b border-line bg-surface-2 px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="ml-3 font-mono text-xs text-fg-subtle">auth/users.py</span>
      </div>
      <div className="bg-code py-3 font-mono text-[12.5px] leading-6 text-fg-muted">
        <p className="whitespace-pre px-4"><span className="mr-4 inline-block w-5 text-right text-fg-subtle">12</span>{"def get_user(cursor, name):"}</p>
        <p className="whitespace-pre border-l-2 border-tone-red bg-tone-red-soft px-4 text-fg">
          <span className="mr-4 inline-block w-5 text-right text-tone-red-text">13</span>
          {"    query = \"SELECT * FROM users WHERE name = '\" + name"}
        </p>
        <p className="whitespace-pre px-4"><span className="mr-4 inline-block w-5 text-right text-fg-subtle">14</span>{"    cursor.execute(query)"}</p>
      </div>
      <div className="space-y-2 border-t border-line px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-tone-red-soft px-2.5 py-0.5 text-xs font-medium text-tone-red-text ring-1 ring-inset ring-tone-red-ring">
            Critique
          </span>
          <span className="rounded-full bg-tone-green-soft px-2.5 py-0.5 text-xs font-medium text-tone-green-text ring-1 ring-inset ring-tone-green-ring">
            Outil statique · Bandit
          </span>
          <span className="text-xs text-fg-subtle">ligne 13</span>
        </div>
        <p className="text-sm font-medium text-fg">Requête SQL construite par concaténation</p>
        <p className="text-sm text-fg-muted">Utilise une requête paramétrée pour éviter l'injection SQL.</p>
      </div>
    </div>
  );
}

/** Mise en page commune aux pages Connexion et Inscription. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <section className="hidden flex-col justify-between border-r border-line bg-surface-2 p-12 lg:flex xl:p-16">
        <Brand size="lg" />
        <div className="max-w-lg">
          <h2 className="text-[34px] font-semibold leading-[1.15] tracking-tight text-fg">
            Trouve les failles de ton code avant qu'elles n'arrivent en production.
          </h2>
          <ul className="mt-9 space-y-5">
            {FEATURES.map(({ icon: Icon, title: t, text }) => (
              <li key={t} className="flex gap-3.5">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-surface text-accent-text shadow-card ring-1 ring-line">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium text-fg">{t}</p>
                  <p className="text-sm text-fg-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="max-w-xl">
          <ReviewPreview />
        </div>
      </section>

      <main className="flex items-center justify-center px-5 py-12">
        <div className="animate-fade-up w-full max-w-[400px]">
          <div className="mb-10 lg:hidden">
            <Brand />
          </div>
          <h1 className="text-[28px] font-semibold tracking-tight text-fg">{title}</h1>
          <p className="mb-8 mt-2 text-sm text-fg-muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
