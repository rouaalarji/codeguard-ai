import { parsePatch } from "./diff";

describe("parsePatch", () => {
  it("numerote les lignes de l'ancien et du nouveau fichier", () => {
    const lines = parsePatch("@@ -1,2 +1,4 @@\n a\n-b\n+B\n+C\n d");
    expect(lines.map((l) => [l.kind, l.oldNo, l.newNo])).toEqual([
      ["hunk", null, null],
      ["ctx", 1, 1],
      ["del", 2, null],
      ["add", null, 2],
      ["add", null, 3],
      ["ctx", 3, 4],
    ]);
  });

  it("gere plusieurs blocs et le marqueur 'No newline'", () => {
    const lines = parsePatch("@@ -1 +1 @@\n-x\n+y\n\\ No newline at end of file\n@@ -10,1 +20,2 @@\n z\n+w");
    expect(lines.find((l) => l.kind === "meta")?.text).toContain("No newline");
    const added = lines.filter((l) => l.kind === "add").map((l) => l.newNo);
    expect(added).toEqual([1, 21]);
  });
});
