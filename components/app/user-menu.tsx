import Link from "next/link";
import { LogoutButton } from "@/components/app/logout-button";
import { UserAvatar } from "@/components/app/user-avatar";
import { displayName } from "@/lib/profile";
import { getCurrentUser } from "@/lib/session";

// Signed-in user in the app header. Reads the session, so it must be rendered
// inside <Suspense>. Pages do the redirect when there is no user.
export async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  const name = displayName(user);

  return (
    <div className="flex items-center gap-1">
      <Link
        href="/settings/profile"
        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium transition-colors hover:bg-accent"
      >
        <UserAvatar name={name} imageUrl={user.profileImage} size={28} />
        <span className="hidden max-w-40 truncate sm:inline">{name}</span>
      </Link>
      <LogoutButton />
    </div>
  );
}
