import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/lib/auth/server";

export const metadata = { title: "সাইন আপ" };

export default function Signup() {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <AuthForm mode="signup" googleEnabled={googleEnabled()} />
    </Suspense>
  );
}
