"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserPlus } from "lucide-react";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [designation, setDesignation] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, designation, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sign up failed");
        return;
      }
      toast.success("Account created. Welcome to Outreach!");
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Unable to register right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] dark:bg-[#0b0d12] p-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#12151c] p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-5">
          <div className="h-7 w-7 rounded bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
            O
          </div>
          <div>
            <h1 className="text-sm font-semibold">Join Outreach</h1>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Create your researcher account to begin
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-300 mb-1">
              Full Name
            </label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Riya Sharma"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-300 mb-1">
              Work Email
            </label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="riya@organisation.org"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-300 mb-1">
              Designation (Optional)
            </label>
            <Input
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="School Partnerships Associate"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-300 mb-1">
              Password (6+ characters)
            </label>
            <Input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            <UserPlus className="h-3.5 w-3.5" />
            {loading ? "Creating account..." : "Create Researcher Account"}
          </Button>
        </form>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-zinc-400">
            Already registered?
          </span>
          <Link
            href="/login"
            className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
