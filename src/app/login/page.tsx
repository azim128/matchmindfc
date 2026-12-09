import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/lib/auth/server";

export const metadata = { title: "লগইন" };

export default function Login() {
  return (
    <Suspense fallback={<div className="skeleton h-80" />}>
      <AuthForm mode="login" googleEnabled={googleEnabled()} />
    </Suspense>
  );
}
