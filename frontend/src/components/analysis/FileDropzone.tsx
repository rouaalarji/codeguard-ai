import { FileCode2, UploadCloud, X } from "lucide-react";
import { useRef, useState } from "react";
import { formatBytes } from "../../lib/format";

interface FileDropzoneProps {
  file: File | null;
  onFile: (file: File | null) => void;
  accept: string;
}

export function FileDropzone({ file, onFile, accept }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-4">
        <FileCode2 className="size-8 shrink-0 text-accent-text" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-fg">{file.name}</p>
          <p className="text-xs text-fg-subtle">{formatBytes(file.size)}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            onFile(null);
            if (inputRef.current) inputRef.current.value = "";
          }}
          aria-label="Retirer le fichier"
          className="rounded-lg p-2 text-fg-muted hover:bg-surface-3 hover:text-fg"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        onFile(e.dataTransfer.files?.[0] ?? null);
      }}
      className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition ${
        dragging ? "border-accent-ring bg-accent-soft" : "border-line bg-surface-2 hover:border-line-strong"
      }`}
    >
      <UploadCloud className="mb-3 size-9 text-accent-text" aria-hidden="true" />
      <p className="text-sm text-fg">Glisse un fichier ici ou</p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="mt-2 rounded-lg px-3 py-1.5 text-sm font-medium text-accent-text ring-1 ring-inset ring-accent-soft-strong transition hover:bg-accent-soft"
      >
        Choisir un fichier
      </button>
      <p className="mt-3 text-xs text-fg-subtle">.py, .js, .jsx, .ts, .tsx, .java — 200 Ko maximum</p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        aria-label="Fichier de code source"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
    </div>
  );
}
