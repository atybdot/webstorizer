import { describe, expect, it } from "vite-plus/test";

import { formatBytes, formatDuration, plural } from "./format";

describe("format", () => {
  it("keeps small sizes in bytes", () => {
    expect(formatBytes(512)).toBe("512 B");
  });

  it("switches to kilobytes and megabytes", () => {
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(3 * 1024 * 1024)).toBe("3.0 MB");
  });

  it("uses milliseconds under a second and seconds above", () => {
    expect(formatDuration(640)).toBe("640 ms");
    expect(formatDuration(2400)).toBe("2.4 s");
    expect(formatDuration(65_000)).toBe("1m 5s");
  });

  it("pluralises with an optional irregular form", () => {
    expect(plural(1, "color")).toBe("color");
    expect(plural(2, "color")).toBe("colors");
    expect(plural(2, "entry", "entries")).toBe("entries");
  });
});
