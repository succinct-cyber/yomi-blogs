import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/api";
import { LoginForm } from "@/components/AuthForms";
import { AuthCard } from "@/components/AuthCard";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getMe()) redirect("/");
  return (
    <AuthCard title="Sign in to Yomi Blogs" subtitle="Enter your credentials to publish articles or join the discussion.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
