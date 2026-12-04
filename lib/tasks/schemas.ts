import { z } from "zod";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/tasks/rules";

export const TASK_TITLE_MAX = 200;
export const TASK_DESCRIPTION_MAX = 10_000;

// Optional form fields arrive as "" when empty.
const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

/** D27: only the title is required; priority defaults to Medium. */
export const taskInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Give the task a title.")
    .max(TASK_TITLE_MAX, `Titles can be at most ${TASK_TITLE_MAX} characters.`),
  description: z
    .string()
    .trim()
    .max(TASK_DESCRIPTION_MAX, `Descriptions can be at most ${TASK_DESCRIPTION_MAX} characters.`)
    .transform((v) => (v === "" ? null : v)),
  priority: z.preprocess(blankToNull, z.enum(TASK_PRIORITIES).nullable()).transform((v) => v ?? "MEDIUM"),
  difficulty: z.preprocess(
    blankToNull,
    z.coerce.number().int().min(1, "Difficulty is 1–5.").max(5, "Difficulty is 1–5.").nullable(),
  ),
  estimatedHours: z.preprocess(
    blankToNull,
    z.coerce
      .number({ error: "Enter a number of hours." })
      .gt(0, "Enter more than 0 hours.")
      .max(10_000, "That's too many hours.")
      .transform((h) => Math.round(h * 10) / 10)
      .nullable(),
  ),
  deadline: z.preprocess(blankToNull, z.iso.date("Enter a valid date.").nullable()),
});
export type TaskInput = z.infer<typeof taskInputSchema>;

export const taskStatusSchema = z.enum(TASK_STATUSES);
