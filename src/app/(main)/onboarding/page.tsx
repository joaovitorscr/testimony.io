import type { Metadata } from "next";

import { OnboardingScreen } from "./_components/onboarding-screen";

export const metadata: Metadata = {
  title: "Get started",
};

export default function OnboardingPage() {
  return <OnboardingScreen />;
}
