import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/api";
import { RegisterForm } from "@/components/AuthForms";
import { AuthCard } from "@/components/AuthCard";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  if (await getMe()) redirect("/");
  return (
    <AuthCard title="Create your account" subtitle="Join Yomi Blogs to comment on technical deep dives and follow authors.">
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthCard>
  );
}
