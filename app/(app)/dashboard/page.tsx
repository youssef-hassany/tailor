import Link from "next/link";
import { requireUser } from "@/lib/authz";
import { displayName } from "@/lib/profile";

export default async function Dashboard() {
  const user = await requireUser();

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">
        Welcome, {displayName(user)}
      </h1>
      <p className="text-sm text-muted-foreground">
        Groups and tasks are coming next. Meanwhile, you can{" "}
        <Link
          href="/settings/profile"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          edit your profile
        </Link>
        .
      </p>
    </div>
  );
}
