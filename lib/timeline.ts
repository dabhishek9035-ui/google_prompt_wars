/**
 * Timeline helpers: turn relative dueDaysBefore values into calendar dates,
 * detect overdue work and validate dependency graphs.
 */

import { computeDueDate, diffInDays, isValidDateStr } from "./dates";
import type { TimelineTask } from "./types";

export class TimelineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimelineError";
  }
}

/** Attach computed dueDate values to tasks (eventDate − dueDaysBefore). */
export function computeDueDates<T extends { dueDaysBefore: number }>(
  eventDate: string,
  tasks: T[],
): (T & { dueDate: string })[] {
  if (!isValidDateStr(eventDate)) throw new TimelineError(`Invalid event date: "${eventDate}"`);
  return tasks.map((t) => ({ ...t, dueDate: computeDueDate(eventDate, t.dueDaysBefore) }));
}

/** A task is overdue when its due date is before today and it is not done. */
export function isOverdue(task: TimelineTask, today: string): boolean {
  if (!isValidDateStr(task.dueDate) || !isValidDateStr(today)) return false;
  return task.status !== "done" && diffInDays(today, task.dueDate) < 0;
}

/** A task is due within the next `days` days and not done. */
export function isDueSoon(task: TimelineTask, today: string, days: number): boolean {
  if (!isValidDateStr(today) || task.status === "done") return false;
  const delta = diffInDays(today, task.dueDate);
  return delta >= 0 && delta <= days;
}

/**
 * Validate the dependency graph: every referenced task exists and there are
 * no cycles. Returns a human-readable list of problems (empty when valid).
 */
export function validateDependencies(tasks: TimelineTask[]): string[] {
  const problems: string[] = [];
  const byId = new Map(tasks.map((t) => [t.id, t]));

  for (const task of tasks) {
    for (const depId of task.dependencies) {
      if (!byId.has(depId)) {
        problems.push(`"${task.title}" depends on a task that no longer exists.`);
      } else if (depId === task.id) {
        problems.push(`"${task.title}" depends on itself.`);
      }
    }
  }

  // Cycle detection via DFS with three colors.
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const color = new Map<string, number>(tasks.map((t) => [t.id, WHITE]));

  const visit = (id: string, path: string[]): void => {
    color.set(id, GRAY);
    const task = byId.get(id);
    if (task) {
      for (const depId of task.dependencies) {
        const c = color.get(depId) ?? WHITE;
        if (c === GRAY) {
          const cycleStart = path.indexOf(depId);
          const names = path
            .slice(cycleStart === -1 ? 0 : cycleStart)
            .concat(id)
            .map((tid) => byId.get(tid)?.title ?? tid);
          problems.push(`Circular dependency: ${names.join(" → ")}.`);
        } else if (c === WHITE) {
          visit(depId, [...path, id]);
        }
      }
    }
    color.set(id, BLACK);
  };

  for (const t of tasks) {
    if ((color.get(t.id) ?? WHITE) === WHITE) visit(t.id, []);
  }

  return problems;
}

/** Tasks that are not done and all of whose dependencies are done (or none). */
export function isUnblocked(task: TimelineTask, tasks: TimelineTask[]): boolean {
  return task.dependencies.every((depId) => {
    const dep = tasks.find((t) => t.id === depId);
    return !dep || dep.status === "done";
  });
}

/** Sort tasks chronologically, then by priority, then by title. */
export function sortTasks(tasks: TimelineTask[]): TimelineTask[] {
  const priorityOrder = { high: 0, medium: 1, low: 2 } as const;
  return [...tasks].sort(
    (a, b) =>
      a.dueDate.localeCompare(b.dueDate) ||
      priorityOrder[a.priority] - priorityOrder[b.priority] ||
      a.title.localeCompare(b.title),
  );
}
