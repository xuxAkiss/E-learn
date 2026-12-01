"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Send,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import type { TextToken, TranslationGradeResult } from "@/lib/types";
import { WordDrawer, type DrawerWordData } from "@/components/WordDrawer";

interface VerifyData {
  id: number;
  title: string;
  status: string;
  targetWords: Array<{
    batchWordId: number;
    wordId: number;
    lemma: string;
    clickedVerify: boolean;
    verifyMistake: boolean;
  }>;
  passages: Array<{
    id: number;
    title: string;
    content: string;
    referenceTrans: string;
    userTrans: string;
    aiFeedback: TranslationGradeResult | null;
    tokens: TextToken[];
  }>;
}

export default function VerifyPage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = use(params);
  const router = useRouter();
  const [data, setData] = useState<VerifyData | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [draftTrans, setDraftTrans] = useState<Record<number, string>>({});
  const [showTargets, setShowTargets] = useState(false);
  const [showRef, setShowRef] = useState(false);
  const [grading, setGrading] = useState(false);
  const [settling, setSettling] = useState(false);
  const [error, setError] = useState("");
  const [drawerWord, setDrawerWord] = useState<DrawerWordData | null>(null);
  const [settlement, setSettlement] = useState<{
    rememberedCount: number;
    forgottenCount: number;
  } | null>(null);

  async function loadData() {
    const res = await fetch(`/api/verify/${batchId}`);
    const d: VerifyData = await res.json();
    setData(d);
    const drafts: Record<number, string> = {};
    for (const p of d.passages || []) {
      drafts[p.id] = p.userTrans || "";
    }
    setDraftTrans(drafts);
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId]);

  async function handleTapWord(tok: TextToken) {
    if (!tok.isWord) return;
    const res = await fetch(`/api/verify/${batchId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "peek",
        wordId: tok.wordId,
        lemma: tok.lemma,
      }),
    });
    const d = await res.json();
    setDrawerWord({
      lemma: d.lemma,
      phonetic: d.phonetic,
      meanings: d.meanings || [],
      phrases: d.phrases || [],
      sentences: d.sentences || [],
      isTargetPenalty: d.isTargetPenalty,
      sentenceContext: tok.sentence,
    });
    if (d.isTargetPenalty) {
      loadData();
    }
  }

  async function handleSubmitTranslation(passageId: number) {
    const userTrans = (draftTrans[passageId] || "").trim();
    if (!userTrans) {
      setError("请先输入或语音录入你的中文译文");
      return;
    }
    setGrading(true);
    setError("");
    try {
      const res = await fetch(`/api/verify/${batchId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submitTranslation",
          passageId,
          userTrans,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "批改失败");
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setGrading(false);
    }
  }

  async function handleFlagMistake(lemma: string) {
    await fetch(`/api/verify/${batchId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "flagMistake", lemma }),
    });
    loadData();
  }

  async function handleCompleteVerify() {
    setSettling(true);
    const res = await fetch(`/api/verify/${batchId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "complete" }),
    });
    const d = await res.json();
    setSettling(false);
    if (res.ok) {
      setSettlement(d);
    }
  }

  if (!data) {
    return (
      <div className="p-4">
        <div className="h-72 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  const targetMap = new Map(data.targetWords.map((w) => [w.wordId, w]));
  const currentPassage = data.passages[activeIdx] ?? data.passages[0];
  const forgottenCount = data.targetWords.filter(
    (w) => w.clickedVerify || w.verifyMistake
  ).length;

  return (
    <main className="space-y-4 p-4 pb-10">
      <header className="flex items-center justify-between pt-1">
        <Link
          href="/"
          className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          返回看板
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTargets((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600"
          >
            {showTargets ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            {showTargets ? "考场隐形模式" : "提示目标词"}
          </button>
          <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
            点忘 {forgottenCount} / {data.targetWords.length}
          </span>
        </div>
      </header>

      {settlement ? (
        <section className="space-y-4 rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            原文翻译验收已结算入库！
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            本次成功掌握 <strong className="text-emerald-700">{settlement.rememberedCount}</strong> 词（FSRS 已自动安排 3 天后新境复现）；
            忘记/译错 <strong className="text-rose-600">{settlement.forgottenCount}</strong> 词（已缩短间隔至 1 天内重点巩固）。
          </p>
          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="flex-1 rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white"
            >
              回到今日看板
            </button>
            <button
              type="button"
              onClick={() => router.push("/harvest")}
              className="flex-1 rounded-2xl border border-blue-200 bg-blue-50 py-3 text-xs font-bold text-blue-700"
            >
              继续选下一批 50 词
            </button>
          </div>
        </section>
      ) : (
        <>
          {data.passages.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {data.passages.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                    idx === activeIdx
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  语段 {idx + 1}
                </button>
              ))}
            </div>
          )}

          {currentPassage && (
            <>
              {/* Passage Card */}
              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <h1 className="mb-2 text-sm font-bold text-slate-900">
                  {currentPassage.title}
                </h1>
                <p className="mb-3 text-[11px] text-slate-500">
                  请先尝试直接通读并翻译。遇到卡壳可单击查词，但<strong>点击本批目标词将自动判为忘记</strong>。
                </p>

                <div className="whitespace-pre-wrap text-[17px] leading-[1.95] text-slate-800">
                  {currentPassage.tokens.map((tok) => {
                    if (!tok.isWord) return <span key={tok.index}>{tok.text}</span>;
                    const target = tok.wordId ? targetMap.get(tok.wordId) : undefined;
                    const isForgotten =
                      target && (target.clickedVerify || target.verifyMistake);

                    return (
                      <span
                        key={tok.index}
                        onClick={() => handleTapWord(tok)}
                        className={`word-token inline cursor-pointer rounded px-0.5 transition-colors ${
                          isForgotten
                            ? "bg-rose-100 font-semibold text-rose-800 underline decoration-rose-400"
                            : target && showTargets
                            ? "bg-amber-100/80 border-b-2 border-dashed border-amber-400"
                            : "hover:bg-slate-100 active:bg-slate-200"
                        }`}
                      >
                        {tok.text}
                      </span>
                    );
                  })}
                </div>
              </section>

              {/* Translation input */}
              <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    我的中文译文（支持手机语音输入）
                  </h2>
                  {currentPassage.referenceTrans && (
                    <button
                      type="button"
                      onClick={() => setShowRef((v) => !v)}
                      className="text-xs font-medium text-blue-600"
                    >
                      {showRef ? "隐藏参考译文" : "查看参考译文"}
                    </button>
                  )}
                </div>

                {showRef && currentPassage.referenceTrans && (
                  <div className="rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                    {currentPassage.referenceTrans}
                  </div>
                )}

                <textarea
                  rows={5}
                  value={draftTrans[currentPassage.id] || ""}
                  onChange={(e) =>
                    setDraftTrans((prev) => ({
                      ...prev,
                      [currentPassage.id]: e.target.value,
                    }))
                  }
                  placeholder="在此输入对上方英文段落的中文翻译..."
                  className="w-full rounded-2xl border border-slate-200 p-3 text-sm leading-relaxed outline-none focus:border-blue-500"
                />

                {error && (
                  <p className="text-xs text-rose-600">{error}</p>
                )}

                <button
                  type="button"
                  disabled={grading}
                  onClick={() => handleSubmitTranslation(currentPassage.id)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 py-3 text-xs font-bold text-white shadow-sm disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {grading ? "DeepSeek 正在逐句批改..." : "提交 DeepSeek 考研批改"}
                </button>
              </section>

              {/* AI Feedback */}
              {currentPassage.aiFeedback && (
                <section className="space-y-3 rounded-3xl border border-indigo-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      DeepSeek 阅卷报告
                    </h3>
                    <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                      {currentPassage.aiFeedback.score} /{" "}
                      {currentPassage.aiFeedback.maxScore} 分
                    </span>
                  </div>

                  <p className="rounded-2xl bg-indigo-50/70 p-3 text-xs leading-relaxed text-indigo-950">
                    {currentPassage.aiFeedback.overallComment}
                  </p>

                  {currentPassage.aiFeedback.mistakenTargetWords?.length > 0 && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-3">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-800">
                        <AlertTriangle className="h-4 w-4" />
                        <span>AI 检测到目标词疑似译错 / 漏译（点击标为忘记）</span>
                      </div>
                      <div className="space-y-1.5">
                        {currentPassage.aiFeedback.mistakenTargetWords.map(
                          (m, idx) => {
                            const tw = data.targetWords.find(
                              (w) => w.lemma === m.lemma.toLowerCase()
                            );
                            const alreadyFlagged =
                              tw && (tw.clickedVerify || tw.verifyMistake);
                            return (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                              >
                                <div>
                                  <strong className="text-slate-900">
                                    {m.lemma}
                                  </strong>
                                  <span className="ml-2 text-slate-500">
                                    {m.reason}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  disabled={Boolean(alreadyFlagged)}
                                  onClick={() => handleFlagMistake(m.lemma)}
                                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                                    alreadyFlagged
                                      ? "bg-rose-100 text-rose-700"
                                      : "bg-rose-600 text-white"
                                  }`}
                                >
                                  {alreadyFlagged ? "已标忘记" : "标为忘记"}
                                </button>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {currentPassage.aiFeedback.sentenceBreakdown?.map(
                      (sb, i) => (
                        <div
                          key={i}
                          className="space-y-1 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed"
                        >
                          <p className="font-medium text-slate-900">{sb.en}</p>
                          <p className="text-emerald-700">
                            <strong>参考：</strong>
                            {sb.refCn}
                          </p>
                          <p className="text-indigo-700">
                            <strong>语法拆解：</strong>
                            {sb.grammarNote}
                          </p>
                          <p className="text-slate-600">
                            <strong>点评：</strong>
                            {sb.comment}
                          </p>
                        </div>
                      )
                    )}
                  </div>
                </section>
              )}
            </>
          )}

          {/* Settle button */}
          <button
            type="button"
            disabled={settling}
            onClick={handleCompleteVerify}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.99]"
          >
            <Send className="h-4 w-4" />
            {settling
              ? "正在结算 FSRS 记忆调度..."
              : "完成本批原文验收 · 结算入库 FSRS"}
          </button>
        </>
      )}

      <WordDrawer word={drawerWord} onClose={() => setDrawerWord(null)} />
    </main>
  );
}
