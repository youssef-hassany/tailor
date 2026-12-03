import { requireUser } from "@/lib/authz";
import { Button } from "@/components/ui/button";
import { logout } from "@/app/(auth)/actions";

export default async function Dashboard() {
  const user = await requireUser();

  return (
    <form action={logout}>
      <p>Hi {user.username}</p>
      <Button type="submit">Log out</Button>
    </form>
  );
}
