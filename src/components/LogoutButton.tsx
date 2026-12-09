"use client";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { bn } from "@/lib/bn";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      className="btn btn-ghost w-full"
      onClick={async () => {
        await authClient.signOut();
        router.replace("/");
        router.refresh();
      }}
    >
      {bn.auth.logout}
    </button>
  );
}
