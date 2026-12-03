import type { Metadata } from "next";
import { AuthFormWithNext } from "@/components/auth/auth-form-with-next";
import { AiHighlight } from "@/components/landing/ai-highlight";

export const metadata: Metadata = {
  title: "Sign up — Tailor",
};

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <>
      <div className="mb-8 space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          <AiHighlight text="Create your Tailor account" />
        </h1>
        <p className="text-sm text-muted-foreground">
          Describe a goal and get your first plan in minutes.
        </p>
      </div>

      <AuthFormWithNext kind="signup" searchParams={searchParams} />
    </>
  );
}
