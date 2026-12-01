"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  RotateCcw,
  Volume2,
  BookOpenCheck,
} from "lucide-react";
import { speakEnglishWord } from "@/components/WordDrawer";

interface MemorizeWord {
  batchWordId: number;
  wordId: number;
  lemma: string;
  phonetic: string;
  meanings: Array<{ pos: string; cn: string }>;
  phrases: Array<{ en: string; cn: string }>;
  sentences: Array<{ en: string; cn: string }>;
  surfaceForm: string;
  sourceSentence: string;
  memorized: boolean;
}

export default function MemorizePage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = use(params);
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [words, setWords] = useState<MemorizeWord[]>([]);
  const [queue, setQueue] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    fetch(`/api/memorize/${batchId}`)
      .then((r) => r.json())
      .then((data) => {
        setTitle(data.title || "今日词单速记");
        const list: MemorizeWord[] = data.words || [];
        setWords(list);
        const pendingIdx = list
          .map((w, idx) => (!w.memorized ? idx : -1))
          .filter((idx) => idx >= 0);
        setQueue(pendingIdx);
        setLoading(false);
      });
  }, [batchId]);

  const currentIdx = queue[0];
  const currentWord =
    currentIdx !== undefined ? words[currentIdx] : undefined;

  async function handleRemember() {
    if (!currentWord) return;
    await fetch(`/api/memorize/${batchId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "markWord",
        batchWordId: currentWord.batchWordId,
        memorized: true,
      }),
    });

    setWords((prev) =>
      prev.map((w, i) => (i === currentIdx ? { ...w, memorized: true } : w))
    );
    setQueue((prev) => prev.slice(1));
    setRevealed(false);
    setShowSource(false);
  }

  function handleForgot() {
    if (queue.length <= 1) {
      setRevealed(false);
      setShowSource(false);
      return;
    }
    // Re-insert into queue 4 positions later for spaced within-session recall
    const [head, ...rest] = queue;
    const insertAt = Math.min(4, rest.length);
    const nextQueue = [
      ...rest.slice(0, insertAt),
      head,
      ...rest.slice(insertAt),
    ];
    setQueue(nextQueue);
    setRevealed(false);
    setShowSource(false);
  }

  async function handleFinishBatch() {
    setFinishing(true);
    await fetch(`/api/memorize/${batchId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "complete" }),
    });
    router.push(`/verify/${batchId}`);
  }

  if (loading) {
    return (
      <div className="p-4">
        <div className="h-80 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  const memorizedCount = words.filter((w) => w.memorized).length;
  const totalCount = Math.max(1, words.length);
  const currentGroup = Math.min(
    Math.ceil((memorizedCount + 1) / 10),
    Math.ceil(totalCount / 10)
  );
  const totalGroups = Math.max(1, Math.ceil(totalCount / 10));

  return (
    <main className="flex min-h-screen flex-col justify-between p-4 pb-8">
      <div>
        {/* Header */}
        <header className="flex items-center justify-between py-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回看板
          </Link>
          <span className="text-xs font-semibold text-slate-600">
            第 {currentGroup} / {totalGroups} 组 · {memorizedCount} /{" "}
            {words.length}
          </span>
        </header>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${(memorizedCount / totalCount) * 100}%` }}
          />
        </div>

        {/* Done state */}
        {!currentWord ? (
          <div className="mt-10 space-y-5 rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                本批 {words.length} 词速记完成！
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                《{title}》已准备好。按你的学习节奏，可以明天回译原文检验掌握情况，或者现在就进入原文翻译验收。
              </p>
            </div>
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={finishing}
                onClick={handleFinishBatch}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.99]"
              >
                <BookOpenCheck className="h-4 w-4" />
                {finishing ? "解锁中..." : "解锁并进入原文翻译验收"}
              </button>
              <Link
                href="/"
                className="block w-full rounded-2xl border border-slate-200 py-3 text-xs font-semibold text-slate-600"
              >
                先回看板，明日再做原文验收
              </Link>
            </div>
          </div>
        ) : (
          /* Flashcard */
          <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between">
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                {currentWord.surfaceForm &&
                currentWord.surfaceForm.toLowerCase() !== currentWord.lemma
                  ? `原文变形：${currentWord.surfaceForm}`
                  : "考研大纲靶向词"}
              </span>
              <button
                type="button"
                onClick={() => speakEnglishWord(currentWord.lemma)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-blue-600 active:scale-95"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            <div className="py-8 text-center">
              <h2 className="text-4xl font-extrabold tracking-tight text-slate-900">
                {currentWord.lemma}
              </h2>
              {currentWord.phonetic && (
                <p className="mt-2 font-mono text-sm text-slate-400">
                  {currentWord.phonetic}
                </p>
              )}
            </div>

            {!revealed ? (
              <button
                type="button"
                onClick={() => {
                  setRevealed(true);
                  speakEnglishWord(currentWord.lemma);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/50 py-4 text-sm font-semibold text-indigo-700"
              >
                <Eye className="h-4 w-4" />
                点击显示考纲释义与原句
              </button>
            ) : (
              <div className="space-y-4 border-t border-slate-100 pt-4">
                <div className="space-y-1.5">
                  {currentWord.meanings.map((m, idx) => (
                    <div key={idx} className="flex items-baseline gap-2 text-sm">
                      {m.pos && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                          {m.pos}
                        </span>
                      )}
                      <span className="font-medium text-slate-800">{m.cn}</span>
                    </div>
                  ))}
                </div>

                {currentWord.phrases.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {currentWord.phrases.slice(0, 3).map((p, idx) => (
                      <span
                        key={idx}
                        className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] text-slate-700"
                      >
                        <strong>{p.en}</strong> {p.cn}
                      </span>
                    ))}
                  </div>
                )}

                {currentWord.sourceSentence && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowSource((v) => !v)}
                      className="text-xs font-semibold text-blue-600"
                    >
                      {showSource ? "▾ 收起昨日选词原句" : "▸ 展开昨日选词原句"}
                    </button>
                    {showSource && (
                      <p className="mt-2 rounded-xl bg-amber-50/70 p-3 text-xs leading-relaxed text-slate-700">
                        {currentWord.sourceSentence}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Thumb Actions */}
      {currentWord && (
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleForgot}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 py-3.5 text-sm font-bold text-rose-700 active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4" />
            再记一下
          </button>
          <button
            type="button"
            onClick={handleRemember}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-indigo-600 py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
          >
            <CheckCircle2 className="h-4 w-4" />
            记住了
          </button>
        </div>
      )}
    </main>
  );
}
