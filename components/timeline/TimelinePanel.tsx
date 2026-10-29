"use client";

import { useMemo, useState } from "react";
import { CircleCheck, Circle, Clock3, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Progress } from "@/components/ui/Progress";
import { usePlan, type TaskDraft } from "@/components/providers/PlanProvider";
import { sortTasks, isOverdue, isDueSoon } from "@/lib/timeline";
import { formatDisplayDate } from "@/lib/dates";
import { PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/lib/constants";
import type { Priority, TaskStatus, TimelineTask } from "@/lib/types";

const EMPTY_DRAFT: TaskDraft = {
  title: "",
  description: "",
  dueDaysBefore: 7,
  priority: "medium",
  category: "Planning",
  dependencies: [],
};

export function TimelinePanel() {
  const { plan, today, setTaskStatus, deleteTask, addTask, updateTask } = usePlan();
  const sorted = useMemo(() => sortTasks(plan.tasks), [plan.tasks]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<TaskDraft>(EMPTY_DRAFT);
  const [titleError, setTitleError] = useState<string | null>(null);

  const doneCount = plan.tasks.filter((t) => t.status === "done").length;
  const t = today ?? "";

  const openAdd = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setTitleError(null);
    setModalOpen(true);
  };

  const openEdit = (task: TimelineTask) => {
    setEditingId(task.id);
    setDraft({
      title: task.title,
      description: task.description,
      dueDaysBefore: task.dueDaysBefore,
      priority: task.priority,
      category: task.category,
      dependencies: task.dependencies,
    });
    setTitleError(null);
    setModalOpen(true);
  };

  const saveTask = () => {
    if (!draft.title.trim()) {
      setTitleError("Give the task a title.");
      return;
    }
    const payload: TaskDraft = { ...draft, title: draft.title.trim(), category: draft.category.trim() || "Planning" };
    if (editingId) updateTask(editingId, payload);
    else addTask(payload);
    setModalOpen(false);
  };

  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader
          title="Timeline"
          subtitle="Deadlines are computed from your event date. Overdue work is flagged, never moved silently."
          actions={
            <Button size="sm" onClick={openAdd}>
              <Plus aria-hidden className="h-4 w-4" />
              Add task
            </Button>
          }
        />
        <div className="border-b border-ivory-200 px-5 py-3">
          <div className="flex items-center justify-between text-sm text-plum-600">
            <span>
              {doneCount} of {plan.tasks.length} done
            </span>
            {sorted.some((task) => isOverdue(task, t)) && (
              <Badge tone="danger">
                <TriangleAlert aria-hidden className="h-3 w-3" />
                {sorted.filter((task) => isOverdue(task, t)).length} overdue
              </Badge>
            )}
          </div>
          <Progress className="mt-2" label="Tasks completed" value={doneCount} max={Math.max(1, plan.tasks.length)} tone="sage" />
        </div>

        <ul className="divide-y divide-ivory-200">
          {sorted.length === 0 && (
            <li className="px-5 py-8 text-center text-sm text-plum-500">
              No tasks yet — add the first one.
            </li>
          )}
          {sorted.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              allTasks={plan.tasks}
              today={t}
              onToggle={() => setTaskStatus(task.id, task.status === "done" ? "todo" : "done")}
              onSetStatus={(status) => setTaskStatus(task.id, status)}
              onEdit={() => openEdit(task)}
              onDelete={() => deleteTask(task.id)}
            />
          ))}
        </ul>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit task" : "Add a task"}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={saveTask}>
              {editingId ? "Save changes" : "Add task"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Title" error={titleError}>
            {({ id, describedBy, invalid }) => (
              <Input
                id={id}
                value={draft.title}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, title: e.target.value }));
                  setTitleError(null);
                }}
                maxLength={160}
                aria-describedby={describedBy}
                aria-invalid={invalid}
              />
            )}
          </Field>
          <Field label="Description" optional>
            {({ id }) => (
              <Textarea
                id={id}
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                maxLength={800}
              />
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Due (days before event)" hint="0 = event day">
              {({ id }) => (
                <Input
                  id={id}
                  type="number"
                  min={0}
                  max={365}
                  value={draft.dueDaysBefore}
                  onChange={(e) => setDraft((d) => ({ ...d, dueDaysBefore: Math.max(0, Math.round(Number(e.target.value) || 0)) }))}
                />
              )}
            </Field>
            <Field label="Priority">
              {({ id }) => (
                <Select
                  id={id}
                  value={draft.priority}
                  onChange={(e) => setDraft((d) => ({ ...d, priority: e.target.value as Priority }))}
                >
                  {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Category">
              {({ id }) => (
                <Input
                  id={id}
                  value={draft.category}
                  onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                  maxLength={80}
                />
              )}
            </Field>
          </div>
          {plan.tasks.length > 1 && (
            <fieldset>
              <legend className="text-sm font-medium text-plum-900">Depends on (optional)</legend>
              <div className="mt-2 grid max-h-40 gap-1.5 overflow-y-auto rounded-lg border border-ivory-200 p-3 sm:grid-cols-2">
                {plan.tasks
                  .filter((t2) => t2.id !== editingId)
                  .map((t2) => (
                    <Checkbox
                      key={t2.id}
                      label={t2.title}
                      checked={draft.dependencies.includes(t2.id)}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          dependencies: e.target.checked
                            ? [...d.dependencies, t2.id]
                            : d.dependencies.filter((dep) => dep !== t2.id),
                        }))
                      }
                    />
                  ))}
              </div>
            </fieldset>
          )}
        </div>
      </Modal>
    </div>
  );
}

function TaskRow({
  task,
  allTasks,
  today,
  onToggle,
  onSetStatus,
  onEdit,
  onDelete,
}: {
  task: TimelineTask;
  allTasks: TimelineTask[];
  today: string;
  onToggle: () => void;
  onSetStatus: (status: TaskStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const overdue = today && isOverdue(task, today);
  const dueSoon = today && isDueSoon(task, today, 7);
  const depTitles = task.dependencies
    .map((depId) => allTasks.find((t2) => t2.id === depId)?.title)
    .filter(Boolean) as string[];

  return (
    <li className="flex items-start gap-3 px-5 py-3.5">
      <button
        type="button"
        onClick={onToggle}
        role="checkbox"
        aria-checked={task.status === "done"}
        aria-label={`Mark “${task.title}” ${task.status === "done" ? "not done" : "done"}`}
        className="mt-0.5 shrink-0 text-plum-400 hover:text-sage-600"
      >
        {task.status === "done" ? (
          <CircleCheck aria-hidden className="h-5 w-5 text-sage-600" />
        ) : (
          <Circle aria-hidden className="h-5 w-5" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className={"text-sm font-medium " + (task.status === "done" ? "text-plum-400 line-through" : "text-plum-900")}>
            {task.title}
          </p>
          <Badge tone={task.priority === "high" ? "danger" : task.priority === "medium" ? "warning" : "neutral"}>
            {PRIORITY_LABELS[task.priority]}
          </Badge>
          {overdue && (
            <Badge tone="danger">
              <TriangleAlert aria-hidden className="h-3 w-3" />
              Overdue
            </Badge>
          )}
          {!overdue && dueSoon && (
            <Badge tone="warning">
              <Clock3 aria-hidden className="h-3 w-3" />
              Due this week
            </Badge>
          )}
        </div>
        {task.description && <p className="mt-0.5 text-sm text-plum-600">{task.description}</p>}
        <p className="mt-1 text-xs text-plum-500">
          Due {formatDisplayDate(task.dueDate)} · {task.category}
          {depTitles.length > 0 && ` · after: ${depTitles.join(", ")}`}
        </p>
        {overdue && task.status !== "done" && (
          <p className="mt-1.5 rounded-lg bg-wine-100/60 px-2.5 py-1.5 text-xs text-wine-700">
            Catch-up suggestion: finish “{task.title}” within the next 3 days, or move its deadline deliberately
            (edit → adjust days) so the timeline stays honest.
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <label className="sr-only" htmlFor={`status-${task.id}`}>
          Status of {task.title}
        </label>
        <Select
          id={`status-${task.id}`}
          value={task.status}
          onChange={(e) => onSetStatus(e.target.value as TaskStatus)}
          className="w-32 px-2 py-1 text-xs"
        >
          {Object.entries(TASK_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${task.title}`}
          className="rounded p-1.5 text-plum-400 hover:bg-ivory-100 hover:text-plum-900"
        >
          <Pencil aria-hidden className="h-4 w-4" />
        </button>
        {confirming ? (
          <span className="inline-flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={onDelete}
              className="rounded bg-wine-700 px-2 py-1 font-medium text-white hover:bg-wine-600"
            >
              Delete
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded px-1 py-1 text-plum-500 hover:bg-ivory-100">
              Keep
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Delete ${task.title}`}
            className="rounded p-1.5 text-plum-300 hover:bg-wine-100 hover:text-wine-700"
          >
            <Trash2 aria-hidden className="h-4 w-4" />
          </button>
        )}
      </div>
    </li>
  );
}
