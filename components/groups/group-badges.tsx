import { Crown, Globe, Lock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { type GroupRole, ROLE_LABELS } from "@/lib/groups/rules";

/** Owner: filled with a crown; Admin: outlined with a shield; Member: plain. */
export function RoleBadge({ role }: { role: GroupRole }) {
  if (role === "OWNER") {
    return (
      <Badge>
        <Crown className="size-3" />
        {ROLE_LABELS[role]}
      </Badge>
    );
  }
  if (role === "ADMIN") {
    return (
      <Badge variant="outline" className="border-primary/40 text-primary">
        <ShieldCheck className="size-3" />
        {ROLE_LABELS[role]}
      </Badge>
    );
  }
  return <Badge variant="secondary">{ROLE_LABELS[role]}</Badge>;
}

export function VisibilityBadge({ isPrivate }: { isPrivate: boolean }) {
  return (
    <Badge variant="outline">
      {isPrivate ? <Lock className="size-3" /> : <Globe className="size-3" />}
      {isPrivate ? "Private" : "Public"}
    </Badge>
  );
}
