import { parsePatch } from "../../lib/diff";
import type { DiffLineKind } from "../../lib/diff";

const ROW: Record<DiffLineKind, string> = {
  add: "bg-tone-green-soft",
  del: "bg-tone-red-soft",
  hunk: "bg-surface-2 text-fg-subtle",
  ctx: "",
  meta: "text-fg-subtle italic",
};
const SIGN: Record<DiffLineKind, string> = { add: "+", del: "−", hunk: "", ctx: " ", meta: "" };

/** Affiche un diff unifie (lignes ajoutees en vert, supprimees en rouge). */
export function DiffView({ patch }: { patch: string }) {
  const lines = parsePatch(patch);
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-code">
      <table className="w-full border-collapse font-mono text-[12.5px] leading-5" aria-label="Différences du fichier">
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className={ROW[l.kind]} data-kind={l.kind}>
              <td className="w-10 select-none px-2 text-right align-top text-fg-subtle">{l.oldNo ?? ""}</td>
              <td className="w-10 select-none px-2 text-right align-top text-fg-subtle">{l.newNo ?? ""}</td>
              <td className="w-5 select-none text-center align-top text-fg-subtle">{SIGN[l.kind]}</td>
              <td className="whitespace-pre pr-4 text-fg">{l.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
