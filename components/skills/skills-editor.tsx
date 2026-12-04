"use client";

import { Plus, X } from "lucide-react";
import { useActionState } from "react";
import { removeSkillAction, setSkillAction } from "@/app/(app)/groups/skill-actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { MemberSkill } from "@/lib/skills/queries";
import { MAX_SKILLS_PER_MEMBER, SKILL_LEVELS, SKILL_NAME_MAX } from "@/lib/skills/rules";

/** The <datalist> id the page renders once with the catalog names. */
export const SKILL_CATALOG_ID = "skill-catalog";

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

type Target = { groupId: string; userId: string };

/** D22: shown to the member themself and to owners. */
export function SkillsEditor({
  groupId,
  userId,
  name,
  isSelf,
  skills,
}: Target & { name: string; isSelf: boolean; skills: MemberSkill[] }) {
  const full = skills.length >= MAX_SKILLS_PER_MEMBER;
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        {skills.length === 0 && isSelf ? "Add your skills" : "Edit skills"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isSelf ? "Your skills" : `${name}'s skills`}</DialogTitle>
          <DialogDescription>
            Skills in this group, from 1 (Beginner) to 5 (Expert). They help match people to tasks.
          </DialogDescription>
        </DialogHeader>

        {skills.length > 0 && (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {skills.map((s) => (
              <li key={s.skillId} className="flex items-center gap-2 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
                <LevelSelect groupId={groupId} userId={userId} skill={s} />
                <RemoveSkill groupId={groupId} userId={userId} skill={s} />
              </li>
            ))}
          </ul>
        )}

        {full ? (
          <p className="text-sm text-muted-foreground">
            That&apos;s the maximum of {MAX_SKILLS_PER_MEMBER} skills. Remove one to add another.
          </p>
        ) : (
          <AddSkill groupId={groupId} userId={userId} />
        )}
        <p className="text-xs text-muted-foreground">
          {skills.length} of {MAX_SKILLS_PER_MEMBER} skills
        </p>
      </DialogContent>
    </Dialog>
  );
}

function LevelOptions() {
  return SKILL_LEVELS.map((l) => (
    <option key={l.level} value={l.level}>
      {l.level} · {l.label}
    </option>
  ));
}

function AddSkill({ groupId, userId }: Target) {
  const [state, action, pending] = useActionState(setSkillAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="userId" value={userId} />
      <div className="flex gap-2">
        <Input
          name="name"
          required
          maxLength={SKILL_NAME_MAX}
          list={SKILL_CATALOG_ID}
          placeholder="Add a skill, e.g. React"
          aria-label="Skill"
          autoComplete="off"
          className="h-8"
        />
        <select name="level" defaultValue="3" aria-label="Level" className={selectClass}>
          <LevelOptions />
        </select>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <Spinner /> : <Plus className="size-4" />}
          Add
        </Button>
      </div>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
    </form>
  );
}

/** Saves as soon as the level changes. */
function LevelSelect({ groupId, userId, skill }: Target & { skill: MemberSkill }) {
  const [state, action, pending] = useActionState(setSkillAction, undefined);
  return (
    <form action={action} className="flex items-center gap-2">
      {pending && <Spinner className="text-muted-foreground" />}
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="name" value={skill.name} />
      <select
        name="level"
        defaultValue={skill.level}
        key={skill.level}
        disabled={pending}
        aria-label={`Level for ${skill.name}`}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className={selectClass}
      >
        <LevelOptions />
      </select>
      {state?.error && <p className="text-xs text-destructive">{state.error}</p>}
    </form>
  );
}

function RemoveSkill({ groupId, userId, skill }: Target & { skill: MemberSkill }) {
  const [state, action, pending] = useActionState(removeSkillAction, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="skillId" value={skill.skillId} />
      <Button
        type="submit"
        size="icon-sm"
        variant="ghost"
        disabled={pending}
        aria-label={`Remove ${skill.name}`}
        title={state?.error ?? `Remove ${skill.name}`}
      >
        {pending ? <Spinner /> : <X className="size-4" />}
      </Button>
    </form>
  );
}
