"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  FilePlus2,
  Lock,
  Wand2,
  X,
  ChevronUp,
  ChevronDown,
  Info,
} from "lucide-react";
import type { TextToken } from "@/lib/types";
import { WordDrawer, type DrawerWordData } from "@/components/WordDrawer";

interface HarvestBatch {
  id: number;
  dateKey: string;
  title: string;
  status: string;
  targetCount: number;
  selectedWords: Array<{
    id: number;
    wordId: number;
    lemma: string;
    phonetic: string;
    meanings: Array<{ pos: string; cn: string }>;
    surfaceForm: string;
    sourceSentence: string;
  }>;
  passages: Array<{
    id: number;
    title: string;
    source: string;
    content: string;
    tokens: TextToken[];
  }>;
}

export default function HarvestPage() {
  const router = useRouter();
  const [batch, setBatch] = useState<HarvestBatch | null>(null);
  const [activePassageIdx, setActivePassageIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [showPaste, setShowPaste] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteContent, setPasteContent] = useState("");
  const [showBasket, setShowBasket] = useState(false);
  const [drawerWord, setDrawerWord] = useState<DrawerWordData | null>(null);

  async function loadBatch() {
    setLoading(true);
    const res = await fetch("/api/harvest/batch");
    const data = await res.json();
    setBatch(data);
    setLoading(false);
  }

  useEffect(() => {
    loadBatch();
  }, []);

  function showBriefToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? "" : prev));
    }, 2600);
  }

  async function handleGeneratePassage() {
    if (!batch) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/harvest/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", batchId: batch.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "生成失败");
      setBatch(data);
      setActivePassageIdx(0);
      showBriefToast("已生成新考研语段，点击陌生词即可加入词单");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!batch) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/harvest/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "paste",
          batchId: batch.id,
          title: pasteTitle || "自定义真题语段",
          content: pasteContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "导入失败");
      setBatch(data);
      setActivePassageIdx(0);
      setPasteTitle("");
      setPasteContent("");
      setShowPaste(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleTokenTap(tok: TextToken, passageId: number) {
    if (!batch || !tok.isWord) return;
    if (!tok.isSyllabus || !tok.wordId) {
      showBriefToast(`“${tok.text}”未收录在6000考纲词库中（不占50词名额）`);
      return;
    }

    const res = await fetch("/api/harvest/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggleWord",
        batchId: batch.id,
        passageId,
        wordId: tok.wordId,
        surfaceForm: tok.text,
        sourceSentence: tok.sentence,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setBatch(data);
      const selected = data.selectedWords.find(
        (w: any) => w.wordId === tok.wordId
      );
      if (selected) {
        const firstCn = selected.meanings?.[0]?.cn || "";
        showBriefToast(`+ ${selected.lemma}（${firstCn}）`);
      } else {
        showBriefToast(`已移出 ${tok.lemma}`);
      }
    }
  }

  async function handleSmartFill() {
    if (!batch || !currentPassage) return;
    setBusy(true);
    const res = await fetch("/api/harvest/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "smartFill",
        batchId: batch.id,
        passageId: currentPassage.id,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setBatch(data);
      showBriefToast("已自动从当前段落挑选未学考纲词");
    }
    setBusy(false);
  }

  async function handleLockBatch() {
    if (!batch) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/harvest/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "lock", batchId: batch.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "锁定失败");
      router.push(`/memorize/${batch.id}`);
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function inspectWord(lemma: string) {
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

  if (loading || !batch) {
    return (
      <div className="space-y-4 p-4">
        <div className="h-16 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  const selectedIds = new Set(batch.selectedWords.map((w) => w.wordId));
  const currentPassage = batch.passages[activePassageIdx] ?? batch.passages[0];
  const progressPct = Math.min(
    100,
    Math.round((batch.selectedWords.length / batch.targetCount) * 100)
  );

  return (
    <main className="space-y-3.5 p-4 pb-32">
      <header className="pt-1">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-slate-900">
            Stage 0 · 选词定靶
          </h1>
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
            已选 {batch.selectedWords.length} / {batch.targetCount}
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={handleGeneratePassage}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm active:scale-[0.99] disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          {busy ? "AI 生成中..." : "DeepSeek 生成新语段"}
        </button>
        <button
          type="button"
          onClick={() => setShowPaste((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700"
        >
          <FilePlus2 className="h-4 w-4 text-slate-600" />
          粘贴文本
        </button>
        {currentPassage && (
          <button
            type="button"
            disabled={busy}
            onClick={handleSmartFill}
            className="inline-flex items-center justify-center gap-1 rounded-2xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-semibold text-indigo-700"
            title="自动挑选本段中尚未学过的考研词"
          >
            <Wand2 className="h-3.5 w-3.5" />
            一键挑生词
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {showPaste && (
        <form
          onSubmit={handlePasteSubmit}
          className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <input
            type="text"
            value={pasteTitle}
            onChange={(e) => setPasteTitle(e.target.value)}
            placeholder="语段标题（如：2022考研英一翻译）"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
          />
          <textarea
            rows={5}
            value={pasteContent}
            onChange={(e) => setPasteContent(e.target.value)}
            placeholder="粘贴任意英文阅读或翻译段落..."
            className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-relaxed outline-none focus:border-blue-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPaste(false)}
              className="rounded-xl px-3 py-1.5 text-xs text-slate-500"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white"
            >
              导入并分词
            </button>
          </div>
        </form>
      )}

      {/* Passage tabs */}
      {batch.passages.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {batch.passages.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActivePassageIdx(idx)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                idx === activePassageIdx
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              语段 {idx + 1}：{p.title.slice(0, 10)}
            </button>
          ))}
        </div>
      )}

      {/* Interactive Passage */}
      {currentPassage ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              {currentPassage.title}
            </h2>
            <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
              {currentPassage.source === "AI_GENERATED"
                ? "AI 生成"
                : currentPassage.source === "REAL_EXAM"
                ? "内置示例"
                : "自定义"}
            </span>
          </div>

          <div className="mb-3 flex items-center gap-1.5 rounded-xl bg-blue-50/70 px-3 py-2 text-[11px] text-blue-800">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>
              手指<strong>单击陌生单词</strong>即可选中（自动词形还原去重），凑满{" "}
              {batch.targetCount} 个即可锁定明日背诵。
            </span>
          </div>

          <div className="whitespace-pre-wrap text-[17px] leading-[1.95] text-slate-800">
            {currentPassage.tokens.map((tok) => {
              if (!tok.isWord) {
                return <span key={tok.index}>{tok.text}</span>;
              }
              const isSelected = tok.wordId ? selectedIds.has(tok.wordId) : false;
              const isAlreadyMastered =
                tok.status === "MASTERED" || tok.status === "REVIEWING";
              return (
                <span
                  key={tok.index}
                  onClick={() => handleTokenTap(tok, currentPassage.id)}
                  className={`word-token inline cursor-pointer rounded px-0.5 transition-colors ${
                    isSelected
                      ? "bg-blue-600 font-semibold text-white"
                      : isAlreadyMastered
                      ? "text-emerald-700/80 underline decoration-emerald-200 decoration-dotted"
                      : tok.isSyllabus
                      ? "hover:bg-blue-50 active:bg-blue-100"
                      : "text-slate-500"
                  }`}
                >
                  {tok.text}
                </span>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          点击上方“DeepSeek 生成新语段”或“粘贴文本”开始选词。
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-full bg-slate-900/90 px-4 py-2 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Sticky Bottom Basket */}
      <div className="fixed bottom-16 left-0 right-0 z-30 mx-auto max-w-xl px-3">
        {showBasket && batch.selectedWords.length > 0 && (
          <div className="mb-2 max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700">
              <span>已选词篮（点击词条查释义）</span>
              <button
                type="button"
                onClick={() => setShowBasket(false)}
                className="text-slate-400"
              >
                收起
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {batch.selectedWords.map((w) => (
                <div
                  key={w.id}
                  className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs text-blue-900"
                >
                  <button
                    type="button"
                    onClick={() => inspectWord(w.lemma)}
                    className="font-semibold"
                  >
                    {w.lemma}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      fetch("/api/harvest/batch", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "toggleWord",
                          batchId: batch.id,
                          wordId: w.wordId,
                        }),
                      })
                        .then((r) => r.json())
                        .then(setBatch)
                    }
                    className="rounded-full p-0.5 text-blue-500 hover:bg-blue-100"
                    aria-label="移除"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur">
          <button
            type="button"
            onClick={() => setShowBasket((v) => !v)}
            className="flex items-center gap-1.5 text-left"
          >
            <div>
              <div className="flex items-center gap-1 text-xs font-bold text-slate-900">
                <span>
                  已选 {batch.selectedWords.length} / {batch.targetCount}
                </span>
                {showBasket ? (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                )}
              </div>
              <p className="text-[10px] text-slate-500">
                {batch.selectedWords.length < batch.targetCount
                  ? `还差 ${batch.targetCount - batch.selectedWords.length} 个词（不够可继续生成语段）`
                  : "已达标！可锁定并开始背诵"}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={busy || batch.selectedWords.length === 0}
            onClick={handleLockBatch}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            <Lock className="h-3.5 w-3.5" />
            锁定开始背诵
          </button>
        </div>
      </div>

      <WordDrawer word={drawerWord} onClose={() => setDrawerWord(null)} />
    </main>
  );
}
