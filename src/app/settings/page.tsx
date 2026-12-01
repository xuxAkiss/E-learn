"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  KeyRound,
  Save,
  Sliders,
  Upload,
  Wifi,
} from "lucide-react";

export default function SettingsPage() {
  const [apiKey, setApiKey] = useState("");
  const [maskedKey, setMaskedKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("https://api.deepseek.com");
  const [model, setModel] = useState("deepseek-chat");
  const [dailyTarget, setDailyTarget] = useState(50);
  const [dailyReviewCap, setDailyReviewCap] = useState(50);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        setMaskedKey(d.deepseek_api_key_masked || "");
        setBaseUrl(d.deepseek_base_url || "https://api.deepseek.com");
        setModel(d.deepseek_model || "deepseek-chat");
        setDailyTarget(d.daily_target_count || 50);
        setDailyReviewCap(d.daily_review_cap || 50);
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deepseek_api_key: apiKey || undefined,
          deepseek_base_url: baseUrl,
          deepseek_model: model,
          daily_target_count: dailyTarget,
          daily_review_cap: dailyReviewCap,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "保存失败");
      setMaskedKey(d.deepseek_api_key_masked || "");
      setApiKey("");
      setMsg({ type: "ok", text: "设置已保存" });
    } catch (err: any) {
      setMsg({ type: "err", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test",
          deepseek_api_key: apiKey || undefined,
          deepseek_base_url: baseUrl,
          deepseek_model: model,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "连接失败");
      setMsg({ type: "ok", text: `DeepSeek 连接成功（响应：${d.reply}）` });
    } catch (err: any) {
      setMsg({ type: "err", text: err.message });
    } finally {
      setTesting(false);
    }
  }

  async function handleExportBackup() {
    const res = await fetch("/api/backup");
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kaoyan-vocab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "恢复失败");
      setMsg({
        type: "ok",
        text: `已成功恢复 ${d.restoredWordStates} 条单词记忆状态！`,
      });
    } catch (err: any) {
      setMsg({ type: "err", text: err.message || "备份文件解析失败" });
    }
  }

  return (
    <main className="space-y-4 p-4">
      <header className="pt-1">
        <h1 className="text-xl font-bold text-slate-900">设置与数据备份</h1>
        <p className="text-xs text-slate-500">
          配置 DeepSeek API、每日学习负荷与本地学习进度备份
        </p>
      </header>

      {msg && (
        <div
          className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-medium ${
            msg.type === "ok"
              ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg.text}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <KeyRound className="h-4 w-4 text-blue-600" />
          <span>DeepSeek API 配置</span>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-600">
            API Key {maskedKey && <span className="text-emerald-600">（当前已配置：{maskedKey}）</span>}
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={maskedKey ? "留空则保留当前已存 Key" : "sk-..."}
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">
              Base URL
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">模型名称</label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <hr className="border-slate-100" />

        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Sliders className="h-4 w-4 text-blue-600" />
          <span>每日负荷控制</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">
              每日选词目标（个）
            </label>
            <input
              type="number"
              min={10}
              max={100}
              value={dailyTarget}
              onChange={(e) => setDailyTarget(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600">
              每日复习上限（个）
            </label>
            <input
              type="number"
              min={10}
              max={120}
              value={dailyReviewCap}
              onChange={(e) => setDailyReviewCap(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 active:scale-[0.99] disabled:opacity-60"
          >
            <Wifi className="h-4 w-4" />
            {testing ? "测试中..." : "测试连接"}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-blue-600 py-2.5 text-xs font-semibold text-white shadow-sm active:scale-[0.99] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "保存中..." : "保存配置"}
          </button>
        </div>
      </form>

      {/* Backup */}
      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-800">
          全量学习记录备份（SQLite → JSON）
        </h2>
        <p className="text-xs leading-relaxed text-slate-500">
          你的 6000 词记忆状态、FSRS 稳定度与遗忘次数均存在本地数据库中。建议定期导出备份文件防丢失。
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-blue-200 bg-blue-50 py-2.5 text-xs font-semibold text-blue-700"
          >
            <Download className="h-4 w-4" />
            导出 JSON 备份
          </button>
          <label className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700">
            <Upload className="h-4 w-4" />
            导入恢复
            <input
              type="file"
              accept="application/json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* PWA tip */}
      <section className="rounded-2xl border border-slate-200 bg-slate-100/80 p-4 text-xs leading-relaxed text-slate-600">
        <p className="font-semibold text-slate-800">手机端安装为桌面 App 技巧</p>
        <p className="mt-1">
          在手机浏览器（Safari / Chrome / Edge）访问本服务局域网地址后，点击浏览器菜单中的
          <strong>“添加到主屏幕”</strong>，即可全屏无地址栏沉浸背词。
        </p>
      </section>
    </main>
  );
}
