import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { JoinInviteForm } from "@/components/groups/join-invite-form";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/authz";
import { getInvite } from "@/lib/groups/queries";
import { inviteTokenSchema } from "@/lib/groups/schemas";

export const metadata: Metadata = {
  title: "Group invite — Tailor",
  // The token is in the URL: don't send it to other sites in the Referer header.
  referrer: "no-referrer",
  robots: { index: false },
};

// Opening the link never joins by itself (link previews and prefetchers open
// links too); the person confirms with the Join button.
export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const user = await requireUser();
  const invite = inviteTokenSchema.safeParse(token).success ? await getInvite(token, user.id) : null;

  if (!invite || invite.state !== "valid") {
    return (
      <Card>
        <h1 className="text-xl font-semibold tracking-tight">
          {invite?.state === "expired" ? "This invite link has expired" : "This invite link doesn't work"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {invite?.state === "expired"
            ? "Invite links last 7 days. Ask a group admin for a new one."
            : "It may have been revoked or mistyped. Ask a group admin for a new link."}
        </p>
        <Button variant="outline" nativeButton={false} render={<Link href="/dashboard" />}>
          Go to dashboard
        </Button>
      </Card>
    );
  }

  return (
    <Card>
      <Users className="mx-auto size-8 text-muted-foreground" />
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">You&apos;ve been invited to join</p>
        <h1 className="text-xl font-semibold tracking-tight">{invite.groupName}</h1>
        <p className="text-sm text-muted-foreground">
          {invite.memberCount} {invite.memberCount === 1 ? "member" : "members"}
        </p>
      </div>
      {invite.groupDescription && (
        <p className="line-clamp-4 whitespace-pre-line text-sm">{invite.groupDescription}</p>
      )}
      {invite.alreadyMember ? (
        <Button nativeButton={false} render={<Link href={`/groups/${invite.groupId}`} />}>
          You&apos;re already a member. Open group
        </Button>
      ) : (
        <JoinInviteForm token={token} groupName={invite.groupName} />
      )}
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-10 flex max-w-sm flex-col gap-4 rounded-xl border border-border p-6 text-center">
      {children}
    </div>
  );
}
