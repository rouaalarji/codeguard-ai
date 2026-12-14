import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { cloneElement, createElement } from "react";
import type { ReactElement } from "react";
import { afterEach, vi } from "vitest";

// Le module qui embarque Monaco (workers, CSS) n'est pas charge dans jsdom
vi.mock("../components/editor/monaco-setup", () => ({}));

// Monaco ne tourne pas dans jsdom: on le remplace par un simple <textarea>.
vi.mock("@monaco-editor/react", () => ({
  default: (props: {
    value?: string;
    onChange?: (v: string) => void;
    options?: { readOnly?: boolean; ariaLabel?: string };
  }) =>
    createElement("textarea", {
      "data-testid": "monaco",
      "aria-label": props.options?.ariaLabel ?? "editor",
      value: props.value ?? "",
      readOnly: props.options?.readOnly ?? false,
      onChange: (e: { target: { value: string } }) => props.onChange?.(e.target.value),
    }),
  DiffEditor: (props: { original?: string; modified?: string }) =>
    createElement("div", {
      "data-testid": "monaco-diff",
      "data-original": props.original,
      "data-modified": props.modified,
    }),
}));

// Recharts mesure le DOM: on lui donne une taille fixe dans jsdom.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<{ width?: number; height?: number }> }) =>
      createElement("div", { style: { width: 500, height: 300 } }, cloneElement(children, { width: 500, height: 300 })),
  };
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});
