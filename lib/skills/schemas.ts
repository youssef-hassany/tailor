import { z } from "zod";
import { normalizeSkillName, SKILL_NAME_MAX } from "@/lib/skills/rules";

export const skillNameSchema = z
  .string()
  .transform(normalizeSkillName)
  .pipe(
    z
      .string()
      .min(1, "Enter a skill.")
      .max(SKILL_NAME_MAX, `Skill names can be at most ${SKILL_NAME_MAX} characters.`),
  );

/** Form value "1".."5" -> 1..5. */
export const skillLevelSchema = z.coerce
  .number({ error: "Choose a level from 1 to 5." })
  .int("Choose a level from 1 to 5.")
  .min(1, "Choose a level from 1 to 5.")
  .max(5, "Choose a level from 1 to 5.");
