export const siteConfig = {
  name: "Tailor",
  nav: [
    { label: "Features", href: "#features" },
    { label: "How it works", href: "#how-it-works" },
  ],
  auth: {
    signIn: { label: "Sign in", href: "/login" },
    cta: { label: "Get started", href: "/signup" },
  },
  hero: {
    title: "Your goals, tailored into tasks.",
    description:
      "Type what you want to achieve in plain words. Get a clear set of tasks, each with the teammate best suited to do it.",
    primaryCta: { label: "Get started", href: "/signup" },
    secondaryCta: { label: "See how it works", href: "#how-it-works" },
  },
} as const;
