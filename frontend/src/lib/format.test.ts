import { formatBytes, parseDate } from "./format";

describe("parseDate", () => {
  it("traite une date sans fuseau comme de l'UTC", () => {
    expect(parseDate("2026-12-07T19:56:15").toISOString()).toBe("2026-12-07T19:56:15.000Z");
  });
  it("respecte un fuseau explicite", () => {
    expect(parseDate("2026-12-07T20:56:15+01:00").toISOString()).toBe("2026-12-07T19:56:15.000Z");
    expect(parseDate("2026-12-07T19:56:15Z").toISOString()).toBe("2026-12-07T19:56:15.000Z");
  });
});

describe("formatBytes", () => {
  it("formate les tailles", () => {
    expect(formatBytes(512)).toBe("512 o");
    expect(formatBytes(2048)).toBe("2.0 Ko");
  });
});
