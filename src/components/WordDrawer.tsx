"use client";

import { useState } from "react";
import { Volume2, X, Sparkles, AlertTriangle } from "lucide-react";
import type { MeaningItem, PhraseItem, SentenceItem } from "@/lib/types";

export interface DrawerWordData {
  lemma: string;
  phonetic?: string;
  meanings: MeaningItem[];
  phrases?: PhraseItem[];
  sentences?: SentenceItem[];
  isTargetPenalty?: boolean;
  penaltyText?: string;
  sentenceContext?: string;
}

export function speakEnglishWord(word: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(word);
  utter.lang = "en-US";
  utter.rate = 0.92;
  window.speechSynthesis.speak(utter);
}

export function WordDrawer({
  word,
  onClose,
}: {
  word: DrawerWordData | null;
  onClose: () => void;
}) {
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTip, setAiTip] = useState<{
    contextualPos: string;
    contextualMeaning: string;
    isRareMeaning: boolean;
    collocation: string;
    grammarTip: string;
  } | null>(null);
  const [aiError, setAiError] = useState("");
  const [lastWordKey, setLastWordKey] = useState("");

  if (!word) return null;

  const currentKey = `${word.lemma}::${word.sentenceContext ?? ""}`;
  if (currentKey !== lastWordKey) {
    setLastWordKey(currentKey);
    setAiTip(null);
    setAiError("");
    setAiLoading(false);
  }

  async function handleExplainContext() {
    if (!word?.sentenceContext) return;
    setAiLoading(true);
    setAiError("");
    try {
      const res = await fetch("/api/ai/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: word.lemma,
          sentence: word.sentenceContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI 解析失败");
      setAiTip(data);
    } catch (err: any) {
      setAiError(err.message || "AI 解析失败");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="animate-slide-up w-full max-w-xl rounded-t-3xl bg-white px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" />

        {word.isTargetPenalty && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {word.penaltyText ||
                "已点击查看目标词，记忆状态已自动标记为【忘记 (Again)】，将缩短间隔加强复习。"}
            </span>
          </div>
        )}

        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-2xl font-bold tracking-tight text-slate-900">
                {word.lemma}
              </h3>
              <button
                type="button"
                onClick={() => speakEnglishWord(word.lemma)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-blue-600 active:scale-95"
                aria-label="发音"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            {word.phonetic && (
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                {word.phonetic}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="关闭"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 max-h-[55vh] space-y-3 overflow-y-auto pr-1">
          {word.meanings.length > 0 ? (
            <div className="space-y-1.5">
              {word.meanings.map((m, idx) => (
                <div
                  key={idx}
                  className="flex items-baseline gap-2 text-sm leading-relaxed"
                >
                  {m.pos && (
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                      {m.pos}
                    </span>
                  )}
                  <span className="text-slate-800">{m.cn}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              该词暂未收录于内置 6000 考纲词表（可点击下方 AI 解析当前语境）。
            </p>
          )}

          {word.sentenceContext && (
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  当前语境原句
                </span>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleExplainContext}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-60"
                >
                  <Sparkles className="h-3 w-3" />
                  {aiLoading ? "解析中..." : "AI 语境深析"}
                </button>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                {word.sentenceContext}
              </p>

              {aiError && (
                <p className="mt-2 text-xs text-rose-600">{aiError}</p>
              )}

              {aiTip && (
                <div className="mt-2.5 space-y-1 rounded-xl border border-indigo-100 bg-white p-2.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-indigo-700">
                    <span>
                      [{aiTip.contextualPos}] {aiTip.contextualMeaning}
                    </span>
                    {aiTip.isRareMeaning && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                        熟词僻义
                      </span>
                    )}
                  </div>
                  {aiTip.collocation && (
                    <p className="text-slate-600">
                      搭配：<span className="font-medium">{aiTip.collocation}</span>
                    </p>
                  )}
                  <p className="text-slate-600">{aiTip.grammarTip}</p>
                </div>
              )}
            </div>
          )}

          {word.phrases && word.phrases.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-semibold text-slate-500">
                高频短语
              </p>
              <div className="flex flex-wrap gap-1.5">
                {word.phrases.slice(0, 4).map((p, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg bg-blue-50/70 px-2 py-1 text-xs text-slate-700"
                  >
                    <strong className="font-medium text-blue-900">
                      {p.en}
                    </strong>{" "}
                    {p.cn}
                  </span>
                ))}
              </div>
            </div>
          )}

          {word.sentences && word.sentences.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-semibold text-slate-500">
                词典例句
              </p>
              <div className="space-y-1.5">
                {word.sentences.slice(0, 2).map((s, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-slate-50 p-2.5 text-xs leading-relaxed"
                  >
                    <p className="text-slate-800">{s.en}</p>
                    <p className="mt-0.5 text-slate-500">{s.cn}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
