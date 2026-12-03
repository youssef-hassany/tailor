import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "@/components/auth/signup-form";
import { AiHighlight } from "@/components/landing/ai-highlight";

export const metadata: Metadata = {
  title: "Sign up — Tailor",
};

export default function SignupPage() {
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

      <SignupForm />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Log in
        </Link>
      </p>
    </>
  );
}
