import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/AuthCard";
import { VerifyEmail } from "@/components/VerifyEmail";

export const metadata: Metadata = { title: "Confirm your email" };

export default function VerifyEmailPage() {
  return (
    <AuthCard title="Confirm your email" subtitle="One moment while we check your link.">
      <Suspense><VerifyEmail /></Suspense>
    </AuthCard>
  );
}