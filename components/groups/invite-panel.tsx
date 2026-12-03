"use client";

import { Check, Copy, Link2 } from "lucide-react";
import { useActionState, useState } from "react";
import { createInviteAction, revokeInviteAction } from "@/app/(app)/groups/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";

export type InviteRow = { id: string; createdByName: string | null; createdLabel: string; expiresLabel: string };

// D16: invite links last 7 days and work for anyone until revoked. The full
// link is shown once, right after it's created: only its hash is stored.
export function InvitePanel({ groupId, invites }: { groupId: string; invites: InviteRow[] }) {
  const [state, action, pending] = useActionState(createInviteAction, undefined);

  return (
    <div className="space-y-4">
      <form action={action}>
        <input type="hidden" name="groupId" value={groupId} />
        <Button type="submit" disabled={pending}>
          {pending ? <Spinner /> : <Link2 className="size-4" />}
          {pending ? "Creating..." : "Create invite link"}
        </Button>
      </form>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state?.link && <NewLink link={state.link} />}

      {invites.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {invites.map((inv) => (
            <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span>
                Created {inv.createdLabel}
                {inv.createdByName && <> by {inv.createdByName}</>}
                <span className="text-muted-foreground"> · expires {inv.expiresLabel}</span>
              </span>
              <RevokeButton groupId={groupId} inviteId={inv.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NewLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4">
      <p className="text-sm font-medium">New invite link</p>
      <div className="flex gap-2">
        <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" />
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
          }}
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Copy it now: for security, it won&apos;t be shown again. Anyone with the link can join for 7 days,
        until you revoke it.
      </p>
    </div>
  );
}

function RevokeButton({ groupId, inviteId }: { groupId: string; inviteId: string }) {
  const [state, action, pending] = useActionState(revokeInviteAction, undefined);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="inviteId" value={inviteId} />
      {state?.error && <span className="text-xs text-destructive">{state.error}</span>}
      <Button type="submit" size="sm" variant="ghost" disabled={pending}>
        {pending && <Spinner />}
        {pending ? "Revoking..." : "Revoke"}
      </Button>
    </form>
  );
}
