import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initTimetable } from "../src/content/timetable";

const page = readFileSync(join(import.meta.dirname, "fixtures/home_all_y2026.html"), "utf8");

const area = () => {
  const store: Record<string, unknown> = {};
  return {
    get: async (key: string) => (key in store ? { [key]: store[key] } : {}),
    set: async (items: Record<string, unknown>) => void Object.assign(store, items),
  };
};
const today = () => document.querySelector(".mp-tt__day.mp-is-today")?.firstChild?.textContent;
const nowPeriods = () => [...document.querySelectorAll("td.mp-is-now")].map((td) => td.closest("tr")!.querySelector(".mp-tt__period-num")!.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", async () => new Response(page));
  vi.stubGlobal("chrome", { storage: { local: area(), sync: area() } });
  document.body.innerHTML = new DOMParser().parseFromString(page, "text/html").body.innerHTML;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("initTimetable", () => {
  it("開いたままでも、日や時限が変わったら、今日の列と今の時限の強調を付け直す", async () => {
    vi.setSystemTime(new Date(2026, 10, 16, 9, 53)); // 月曜の1限が終わる少し前
    await initTimetable(document);
    expect([today(), nowPeriods()]).toEqual(["月", ["1"]]);

    const table = document.querySelector(".mp-tt__table");
    vi.advanceTimersByTime(60 * 1000);
    expect(document.querySelector(".mp-tt__table")).toBe(table); // 変わらないうちは作り直さない

    vi.advanceTimersByTime(20 * 60 * 1000); // 10:14
    expect([today(), nowPeriods()]).toEqual(["月", ["2"]]);

    vi.setSystemTime(new Date(2026, 10, 17, 12, 30)); // 翌日にタブへ戻る
    document.dispatchEvent(new Event("visibilitychange"));
    expect([today(), nowPeriods()]).toEqual(["火", ["3"]]);
  });
});
