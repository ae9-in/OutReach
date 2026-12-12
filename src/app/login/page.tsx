"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowRight, Lock } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sign in failed");
        return;
      }
      toast.success(`Welcome back, ${data.user.name}`);
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Unable to sign in right now.");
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
            <h1 className="text-sm font-semibold">Outreach</h1>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              School Research & Personalised Outreach
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-300 mb-1">
              Work Email
            </label>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@organisation.org"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-300 mb-1">
              Password
            </label>
            <Input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            <Lock className="h-3.5 w-3.5" />
            {loading ? "Signing in..." : "Sign in"}
            <ArrowRight className="h-3.5 w-3.5 ml-auto" />
          </Button>
        </form>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-zinc-400">
            New team member?
          </span>
          <Link
            href="/signup"
            className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
          >
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
}
