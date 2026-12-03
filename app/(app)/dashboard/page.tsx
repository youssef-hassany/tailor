// app/dashboard/page.tsx
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { logout } from "@/app/(auth)/actions";

export default async function Dashboard() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <form action={logout}>
      <p>Hi {user.username}</p>
      <Button type="submit">Log out</Button>
    </form>
  );
}
