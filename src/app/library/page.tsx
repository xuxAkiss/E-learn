"use client";

import { useEffect, useState } from "react";
import { Search, Filter, Volume2, FastForward, RotateCcw } from "lucide-react";
import {
  WordDrawer,
  speakEnglishWord,
  type DrawerWordData,
} from "@/components/WordDrawer";

const STATUS_FILTERS = [
  { key: "ALL", label: "全部" },
  { key: "LEECHES", label: "顽固错词" },
  { key: "REVIEWING", label: "复习中" },
  { key: "LEARNING", label: "在学" },
  { key: "MASTERED", label: "已掌握" },
  { key: "UNSEEN", label: "未接触" },
  { key: "SKIPPED", label: "已跳过" },
];

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  UNSEEN: { label: "未接触", cls: "bg-slate-100 text-slate-600" },
  QUEUED: { label: "待背诵", cls: "bg-blue-50 text-blue-700" },
  LEARNING: { label: "学习中", cls: "bg-indigo-50 text-indigo-700" },
  VERIFYING: { label: "待验收", cls: "bg-amber-50 text-amber-700" },
  REVIEWING: { label: "复习中", cls: "bg-sky-50 text-sky-700" },
  MASTERED: { label: "已掌握", cls: "bg-emerald-50 text-emerald-700" },
  SKIPPED: { label: "已跳过", cls: "bg-slate-100 text-slate-400" },
};

export default function LibraryPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerWord, setDrawerWord] = useState<DrawerWordData | null>(null);
  const [banner, setBanner] = useState("");

  async function loadWords(targetPage = page) {
    setLoading(true);
    const params = new URLSearchParams({
      q,
      status,
      page: String(targetPage),
    });
    const res = await fetch(`/api/library?${params.toString()}`);
    const data = await res.json();
    setTotal(data.total || 0);
    setItems(data.items || []);
    setLoading(false);
  }

  useEffect(() => {
    loadWords(1);
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function handleSkipBasics() {
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "skipBasicWords" }),
    });
    const d = await res.json();
    setBanner(`已一键标记 ${d.count} 个高频基础词为“已跳过”，专注攻克核心难词！`);
    loadWords(1);
  }

  async function handleRestoreSkipped() {
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "restoreSkippedWords" }),
    });
    const d = await res.json();
    setBanner(`已恢复 ${d.count} 个基础词为“未接触”。`);
    loadWords(1);
  }

  async function openWordDetail(lemma: string) {
    const res = await fetch(`/api/words/lookup?word=${encodeURIComponent(lemma)}`);
    const d = await res.json();
    setDrawerWord({
      lemma: d.lemma || lemma,
      phonetic: d.phonetic,
      meanings: d.meanings || [],
      phrases: d.phrases || [],
      sentences: d.sentences || [],
    });
  }

  return (
    <main className="space-y-3.5 p-4">
      <header className="pt-1">
        <h1 className="text-xl font-bold text-slate-900">
          考研大纲词库（共 {total} 词匹配）
        </h1>
        <p className="text-xs text-slate-500">
          检索全部 6000 词汇、查看遗忘次数与屏蔽基础词
        </p>
      </header>

      {/* Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          loadWords(1);
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="输入英文词根或单词检索..."
            className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
          />
        </div>
        <button
          type="submit"
          className="rounded-2xl bg-slate-900 px-4 text-xs font-semibold text-white"
        >
          搜索
        </button>
      </form>

      {/* Filter pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <Filter className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setStatus(f.key)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
              status === f.key
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Quick actions */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSkipBasics}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-[11px] font-semibold text-slate-700"
        >
          <FastForward className="h-3.5 w-3.5 text-blue-600" />
          跳过高频基础词
        </button>
        <button
          type="button"
          onClick={handleRestoreSkipped}
          className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-500"
        >
          <RotateCcw className="h-3 w-3" />
          恢复跳过
        </button>
      </div>

      {banner && (
        <div className="rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800">
          {banner}
        </div>
      )}

      {/* List */}
      <div className="space-y-2">
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">
            加载词库中...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center text-xs text-slate-400">
            暂无符合条件的单词
          </div>
        ) : (
          items.map((w) => {
            const badge = STATUS_BADGE[w.status] || STATUS_BADGE.UNSEEN;
            return (
              <div
                key={w.id}
                onClick={() => openWordDetail(w.lemma)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 active:bg-slate-50"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-slate-900">
                      {w.lemma}
                    </span>
                    {w.phonetic && (
                      <span className="font-mono text-[11px] text-slate-400">
                        {w.phonetic}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakEnglishWord(w.lemma);
                      }}
                      className="rounded-full p-1 text-blue-600 hover:bg-blue-50"
                      aria-label="发音"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {w.meanings
                      .slice(0, 2)
                      .map((m: any) => `${m.pos ? m.pos + " " : ""}${m.cn}`)
                      .join("；")}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                  {w.lapses > 0 && (
                    <span className="text-[10px] font-semibold text-rose-600">
                      忘 {w.lapses} 次
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {total > 30 && (
        <div className="flex items-center justify-between pt-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              const next = page - 1;
              setPage(next);
              loadWords(next);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
          >
            上一页
          </button>
          <span className="text-slate-500">
            第 {page} / {Math.ceil(total / 30)} 页
          </span>
          <button
            type="button"
            disabled={page * 30 >= total}
            onClick={() => {
              const next = page + 1;
              setPage(next);
              loadWords(next);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
          >
            下一页
          </button>
        </div>
      )}

      <WordDrawer word={drawerWord} onClose={() => setDrawerWord(null)} />
    </main>
  );
}
