"use client";
import { usePathname } from "next/navigation";

/** Phone-width column for the fan app; admin gets the full desktop width. */
export function Container({ as: Tag = "div", className = "", children }: { as?: "div" | "main"; className?: string; children: React.ReactNode }) {
  const admin = usePathname().startsWith("/admin");
  return <Tag className={`mx-auto ${admin ? "max-w-7xl lg:px-8" : "max-w-md"} ${className}`}>{children}</Tag>;
}
