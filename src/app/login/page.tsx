"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "验证失败");
      router.push("/");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-lg font-bold text-slate-900">
            研词译境 · 私人访问验证
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            输入你的私人访问口令即可在当前设备保持 30 天免密登录
          </p>
        </div>

        <input
          type="password"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          placeholder="输入访问口令 (APP_PASSCODE)"
          autoFocus
          className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-center text-sm outline-none focus:border-blue-500"
        />

        {error && (
          <p className="text-center text-xs font-medium text-rose-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || !passcode}
          className="w-full rounded-2xl bg-blue-600 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
        >
          {loading ? "验证中..." : "进入学习"}
        </button>
      </form>
    </main>
  );
}
