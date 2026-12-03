import { Logo } from "@/components/landing/logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6">
        <Logo />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-24 pt-8">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
