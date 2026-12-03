import type { Metadata } from "next";
import { CreateGroupForm } from "@/components/groups/create-group-form";
import { requireUser } from "@/lib/authz";

export const metadata: Metadata = { title: "New group — Tailor" };

export default async function NewGroupPage() {
  await requireUser();
  return (
    <div className="max-w-lg space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">New group</h1>
        <p className="text-sm text-muted-foreground">
          A shared workspace for tasks and teammates. You&apos;ll be its owner.
        </p>
      </div>
      <CreateGroupForm />
    </div>
  );
}
