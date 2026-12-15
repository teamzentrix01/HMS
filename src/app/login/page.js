"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Headphones, LockKeyhole, Mail, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!identity.trim() || !password) {
      setError("Enter your hospital email, username or employee ID and password.");
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: identity.trim(), password, rememberMe }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to sign in. Check your credentials.");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err.message || "Unable to sign in. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#edf8f8] lg:grid lg:grid-cols-[1.1fr_.9fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#0d6570] px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 18% 20%, #bceee6 0 1px, transparent 1px), linear-gradient(135deg, transparent 42%, rgba(255,255,255,.16) 42%, rgba(255,255,255,.16) 43%, transparent 43%)", backgroundSize: "24px 24px, 100% 100%" }} />
        <div className="relative z-10">
          <img src="/jigyasa-logo.svg" alt="Jigyasa Super Speciality Hospital" className="h-16 w-auto brightness-0 invert" />
          <div className="mt-20 max-w-xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-teal-50"><ShieldCheck className="h-4 w-4" /> Trusted hospital information system</div>
            <h1 className="text-5xl font-bold leading-[1.08] tracking-tight">One secure portal for every care team.</h1>
            <p className="mt-5 max-w-md text-base leading-7 text-teal-50/85">Connect registration, OPD, IPD, diagnostics, pharmacy and hospital administration through one controlled workspace.</p>
          </div>
        </div>
        <div className="relative z-10 grid max-w-xl grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4"><div className="text-2xl font-bold">24×7</div><div className="mt-1 text-teal-50/75">Clinical operations</div></div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4"><div className="text-2xl font-bold">RBAC</div><div className="mt-1 text-teal-50/75">Role-based access</div></div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4"><div className="text-2xl font-bold">Audit</div><div className="mt-1 text-teal-50/75">Every action logged</div></div>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><img src="/jigyasa-logo.svg" alt="Jigyasa Super Speciality Hospital" className="h-14 w-auto" /></div>
          <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-[0_22px_60px_rgba(23,83,89,.12)] sm:p-9">
            <div className="mb-7 flex items-start justify-between gap-4 border-b border-slate-100 pb-6">
              <div><p className="text-[11px] font-bold uppercase tracking-[.2em] text-teal-700">Staff access</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Welcome back</h2><p className="mt-1 text-sm text-slate-500">Sign in to your hospital workspace.</p></div>
              <img src="/jigyasa-mark.svg" alt="" className="h-11 w-11" />
            </div>
            <form onSubmit={handleLogin} className="space-y-5">
              <div><label className="mb-1.5 block text-xs font-semibold text-slate-700">Hospital email, username or employee ID</label><div className="relative"><Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" /><input value={identity} onChange={(e) => setIdentity(e.target.value)} autoComplete="username" required placeholder="email, username, or employee ID" className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-3 text-sm outline-none transition focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-600/10" /></div></div>
              <div><div className="mb-1.5 flex items-center justify-between"><label className="block text-xs font-semibold text-slate-700">Password</label><span className="text-[11px] text-slate-400">Contact IT support if locked</span></div><div className="relative"><LockKeyhole className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" /><input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required placeholder="Enter your password" className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-11 text-sm outline-none transition focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-600/10" /><button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-slate-400 hover:text-teal-700" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
              <div className="flex items-center justify-between text-xs"><label className="flex items-center gap-2 text-slate-600"><input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="rounded border-slate-300 text-teal-700 focus:ring-teal-600" /> Remember this workstation</label><span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Secure access</span></div>
              {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">{error}</div>}
              <button type="submit" disabled={isLoading} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#078b83] px-4 text-sm font-bold text-white shadow-lg shadow-teal-800/15 transition hover:bg-[#06766f] disabled:cursor-not-allowed disabled:opacity-60">{isLoading ? "Verifying access…" : <>Sign in to Hospital Portal <ArrowRight className="h-4 w-4" /></>}</button>
            </form>
            <div className="mt-7 border-t border-slate-100 pt-5 text-xs text-slate-500"><div className="flex items-center gap-2"><Headphones className="h-4 w-4 text-teal-700" /><span>Hospital IT Helpdesk · Ext 101</span></div><p className="mt-3 text-[11px] text-slate-400">Access is monitored and recorded for patient safety, privacy and hospital governance.</p></div>
          </div>
          <p className="mt-5 text-center text-[11px] text-slate-400">Jigyasa Super Speciality Hospital · Enterprise Clinical Management System</p>
        </div>
      </section>
    </main>
  );
}
