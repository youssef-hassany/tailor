import type { MemberSkill } from "@/lib/skills/queries";
import { levelLabel } from "@/lib/skills/rules";

/** A member's skills as small labels, e.g. "React 4". */
export function SkillChips({ skills }: { skills: MemberSkill[] }) {
  if (skills.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Skills">
      {skills.map((s) => (
        <li
          key={s.skillId}
          title={`${s.name}: ${s.level} · ${levelLabel(s.level)}`}
          className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs"
        >
          {s.name}
          <span className="font-semibold text-muted-foreground">{s.level}</span>
        </li>
      ))}
    </ul>
  );
}
