import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";

export const metadata: Metadata = {
  title: "Tailor — Describe the goal, get the plan",
  description:
    "Tailor is an AI-powered task management system. Write your goal in plain text and get tasks with suggested assignees from your team.",
};

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
      </main>
    </>
  );
}
