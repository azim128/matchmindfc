"use client";
import { startTransition, useActionState } from "react";
import { updateProfile } from "@/app/actions/account";

export function ProfileForm({ name, username }: { name: string; username: string }) {
  const [state, action, pending] = useActionState(updateProfile, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="card space-y-3 p-4"
    >
      <div>
        <label className="label" htmlFor="p-name">নাম</label>
        <input id="p-name" name="name" className="input" defaultValue={name} maxLength={40} required />
      </div>
      <div>
        <label className="label" htmlFor="p-username">ইউজারনেম</label>
        <input id="p-username" name="username" className="input" defaultValue={username} pattern="[a-z0-9_]{3,20}" required />
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-primary">সেভ হয়েছে</p>}
      <button className="btn btn-primary w-full" disabled={pending}>সেভ করো</button>
    </form>
  );
}
