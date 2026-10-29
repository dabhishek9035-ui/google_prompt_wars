import { describe, expect, it } from "vitest";
import { addDays, computeDueDate, diffInDays, isValidDateStr, localTodayStr } from "@/lib/dates";
import { computeDueDates, isDueSoon, isOverdue, sortTasks, validateDependencies } from "@/lib/timeline";
import type { TimelineTask } from "@/lib/types";

describe("isValidDateStr", () => {
  it("accepts valid dates", () => {
    expect(isValidDateStr("2026-02-14")).toBe(true);
    expect(isValidDateStr("2024-02-29")).toBe(true); // leap year
  });

  it("rejects malformed or impossible dates", () => {
    expect(isValidDateStr("2026-13-01")).toBe(false);
    expect(isValidDateStr("2026-02-30")).toBe(false);
    expect(isValidDateStr("2023-02-29")).toBe(false); // non-leap
    expect(isValidDateStr("14/02/2026")).toBe(false);
    expect(isValidDateStr("")).toBe(false);
  });
});

describe("addDays / diffInDays", () => {
  it("crosses month boundaries correctly", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("crosses year boundaries correctly", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("handles leap-day arithmetic", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-02-29", 1)).toBe("2024-03-01");
  });

  it("is timezone-stable: UTC-midnight arithmetic never shifts a day", () => {
    // 86_400_000 ms steps across DST transitions must still land on date boundaries.
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09"); // US DST start in 2026
  });

  it("computes signed day differences", () => {
    expect(diffInDays("2026-01-01", "2026-01-31")).toBe(30);
    expect(diffInDays("2026-01-31", "2026-01-01")).toBe(-30);
    expect(diffInDays("2026-01-01", "2026-01-01")).toBe(0);
  });

  it("rejects invalid inputs", () => {
    expect(() => addDays("nope", 1)).toThrow();
    expect(() => diffInDays("2026-01-01", "bad")).toThrow();
  });
});

describe("computeDueDate", () => {
  it("subtracts the offset from the event date", () => {
    expect(computeDueDate("2026-02-14", 30)).toBe("2026-01-15");
    expect(computeDueDate("2026-02-14", 0)).toBe("2026-02-14");
  });

  it("rejects negative or fractional offsets", () => {
    expect(() => computeDueDate("2026-02-14", -5)).toThrow(/dueDaysBefore/);
    expect(() => computeDueDate("2026-02-14", 1.5)).toThrow(/dueDaysBefore/);
  });
});

describe("computeDueDates", () => {
  it("maps relative offsets to calendar dates for every task", () => {
    const tasks = [
      { title: "A", dueDaysBefore: 10 },
      { title: "B", dueDaysBefore: 0 },
    ];
    const result = computeDueDates("2026-06-15", tasks);
    expect(result[0].dueDate).toBe("2026-06-05");
    expect(result[1].dueDate).toBe("2026-06-15");
  });
});

function makeTask(overrides: Partial<TimelineTask>): TimelineTask {
  return {
    id: "t1",
    title: "Task",
    description: "",
    dueDaysBefore: 7,
    dueDate: "2026-06-08",
    priority: "medium",
    category: "Planning",
    status: "todo",
    dependencies: [],
    ...overrides,
  };
}

describe("overdue detection", () => {
  it("marks unfinished past tasks overdue", () => {
    const task = makeTask({ dueDate: "2026-06-01", status: "todo" });
    expect(isOverdue(task, "2026-06-10")).toBe(true);
  });

  it("does not mark done tasks overdue", () => {
    const task = makeTask({ dueDate: "2026-06-01", status: "done" });
    expect(isOverdue(task, "2026-06-10")).toBe(false);
  });

  it("does not mark today or future tasks overdue", () => {
    expect(isOverdue(makeTask({ dueDate: "2026-06-10" }), "2026-06-10")).toBe(false);
    expect(isOverdue(makeTask({ dueDate: "2026-06-11" }), "2026-06-10")).toBe(false);
  });

  it("detects due-soon within the window", () => {
    expect(isDueSoon(makeTask({ dueDate: "2026-06-12" }), "2026-06-10", 3)).toBe(true);
    expect(isDueSoon(makeTask({ dueDate: "2026-06-14" }), "2026-06-10", 3)).toBe(false);
  });
});

describe("validateDependencies", () => {
  it("passes a clean graph", () => {
    const tasks = [
      makeTask({ id: "a", title: "A" }),
      makeTask({ id: "b", title: "B", dependencies: ["a"] }),
    ];
    expect(validateDependencies(tasks)).toEqual([]);
  });

  it("flags unknown dependencies", () => {
    const tasks = [makeTask({ id: "a", dependencies: ["ghost"] })];
    expect(validateDependencies(tasks)).toHaveLength(1);
  });

  it("flags self-dependencies", () => {
    const tasks = [makeTask({ id: "a", dependencies: ["a"] })];
    const problems = validateDependencies(tasks);
    expect(problems.length).toBeGreaterThanOrEqual(1);
    expect(problems.some((p) => /itself|Circular/i.test(p))).toBe(true);
  });

  it("detects cycles", () => {
    const tasks = [
      makeTask({ id: "a", title: "A", dependencies: ["b"] }),
      makeTask({ id: "b", title: "B", dependencies: ["a"] }),
    ];
    const problems = validateDependencies(tasks);
    expect(problems.some((p) => p.includes("Circular"))).toBe(true);
  });
});

describe("sortTasks", () => {
  it("sorts by date, then priority", () => {
    const sorted = sortTasks([
      makeTask({ id: "2", dueDate: "2026-06-09", priority: "high" }),
      makeTask({ id: "1", dueDate: "2026-06-08", priority: "low" }),
      makeTask({ id: "3", dueDate: "2026-06-09", priority: "medium" }),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(["1", "2", "3"]);
  });
});

describe("localTodayStr", () => {
  it("returns a valid date-only string", () => {
    expect(isValidDateStr(localTodayStr())).toBe(true);
  });
});
