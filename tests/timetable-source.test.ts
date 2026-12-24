import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadCourses } from "../src/content/timetable/source";
import { KEYS } from "../src/lib/storage";

const page = readFileSync(join(import.meta.dirname, "fixtures/home_all_y2026.html"), "utf8");
const fetchMock = vi.fn(async () => new Response(page));
let store: Record<string, unknown>;

beforeEach(() => {
  store = {};
  fetchMock.mockClear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("chrome", {
    storage: {
      local: {
        get: async (key: string) => ({ [key]: store[key] }),
        set: async (items: Record<string, unknown>) => void Object.assign(store, items),
      },
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("loadCourses", () => {
  it("読み込んだコースを保存し、次はキャッシュを使う。force なら読み込み直す", async () => {
    const first = await loadCourses(2026, false);
    expect(first.kind).toBe("ok");
    expect(store[KEYS.cachePrefix + 2026]).toBeDefined();
    expect(await loadCourses(2026, false)).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await loadCourses(2026, true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("拡張機能の更新の後で chrome.storage を読めなくても、ページからコースを読む", async () => {
    // 更新・再読み込みの後、開いたままのページの content script からは chrome.storage がなくなる
    vi.stubGlobal("chrome", {});
    const result = await loadCourses(2026, false);
    expect(result.kind === "ok" && result.courses.length).toBeGreaterThan(0);
  });
});
