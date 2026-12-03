import type { Metadata } from "next";
import { ProfileForm } from "@/components/app/profile-form";
import { requireUser } from "@/lib/authz";

export const metadata: Metadata = {
  title: "Profile — Tailor",
};

export default async function ProfileSettingsPage() {
  const user = await requireUser();

  return (
    <div className="max-w-md space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">
          How you appear to your teammates in every group.
        </p>
      </div>
      <ProfileForm
        username={user.username}
        nickname={user.nickname}
        profileImage={user.profileImage}
      />
    </div>
  );
}
