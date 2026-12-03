import { Globe, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { type GroupRole, ROLE_LABELS } from "@/lib/groups/rules";

export function RoleBadge({ role }: { role: GroupRole }) {
  return (
    <Badge variant={role === "USER" ? "secondary" : "default"}>{ROLE_LABELS[role]}</Badge>
  );
}

export function VisibilityBadge({ isPrivate }: { isPrivate: boolean }) {
  return (
    <Badge variant="outline">
      {isPrivate ? <Lock className="size-3" /> : <Globe className="size-3" />}
      {isPrivate ? "Private" : "Public"}
    </Badge>
  );
}
