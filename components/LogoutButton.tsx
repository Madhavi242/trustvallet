"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }
  return (
    <button type="button" onClick={logout} className="mt-2 text-left text-sm font-medium text-blue-300 hover:text-blue-200">
      Log out
    </button>
  );
}
