"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Compass,
  CheckCircle2,
  AlertTriangle,
  Eye,
  CalendarClock,
} from "lucide-react";
import type { TextToken, TranslationGradeResult } from "@/lib/types";
import { WordDrawer, type DrawerWordData } from "@/components/WordDrawer";

interface ReviewItem {
  id: number;
  wordId: number;
  lemma: string;
  phonetic: string;
  meanings: Array<{ pos: string; cn: string }>;
  clickedToPeek: boolean;
  aiFlaggedWrong: boolean;
  rating: string;
  lapses: number;
  reps: number;
}

interface ReviewSessionData {
  id: number;
  status: string;
  passage: {
    id: number;
    title: string;
    content: string;
    referenceTrans: string;
    userTrans: string;
    aiFeedback: TranslationGradeResult | null;
    tokens: TextToken[];
  };
  items: ReviewItem[];
}

interface ReviewDashboard {
  dueCount: number;
  totalReviewingCount: number;
  activeSession: ReviewSessionData | null;
  upcoming: Array<{
    lemma: string;
    dueAt: string | null;
    lapses: number;
    stability: number;
  }>;
}

export default function ReviewPage() {
  const [data, setData] = useState<ReviewDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [userTrans, setUserTrans] = useState("");
  const [showRef, setShowRef] = useState(false);
  const [drawerWord, setDrawerWord] = useState<DrawerWordData | null>(null);
  const [settlement, setSettlement] = useState<{
    passedCount: number;
    forgottenCount: number;
    summary: Array<{
      lemma: string;
      rating: string;
      scheduledDays: number;
      nextStatus: string;
    }>;
  } | null>(null);

  async function loadReview() {
    setLoading(true);
    const res = await fetch("/api/review");
    const d: ReviewDashboard = await res.json();
    setData(d);
    if (d.activeSession) {
      setUserTrans(d.activeSession.passage.userTrans || "");
    }
    setLoading(false);
  }

  useEffect(() => {
    loadReview();
  }, []);

  async function handleStartSession(includeEarly = false) {
    setBusy(true);
    setError("");
    setSettlement(null);
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", includeEarly }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "生成复习语段失败");
      await loadReview();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleTapWord(tok: TextToken) {
    if (!tok.isWord || !data?.activeSession) return;
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "peek",
        sessionId: data.activeSession.id,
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
      penaltyText:
        "你点击查看了本轮高亮复习词，系统已自动将其掌握状态改为【忘记 (Again)】，本轮结束后将缩短周期重新巩固。",
      sentenceContext: tok.sentence,
    });
    if (d.isTargetPenalty) {
      loadReview();
    }
  }

  async function handleSubmitTranslation() {
    if (!data?.activeSession) return;
    if (!userTrans.trim()) {
      setError("请先输入你的中文译文");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submitTranslation",
          sessionId: data.activeSession.id,
          userTrans,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "AI 批改失败");
      await loadReview();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSetRating(
    lemma: string,
    rating: "AGAIN" | "GOOD" | "EASY",
    aiFlaggedWrong = false
  ) {
    if (!data?.activeSession) return;
    await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "setRating",
        sessionId: data.activeSession.id,
        lemma,
        rating,
        aiFlaggedWrong,
      }),
    });
    await loadReview();
  }

  async function handleCompleteSession() {
    if (!data?.activeSession) return;
    setBusy(true);
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete",
        sessionId: data.activeSession.id,
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (res.ok) {
      setSettlement(d);
      setUserTrans("");
      await loadReview();
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-4 p-4">
        <div className="h-36 animate-pulse rounded-3xl bg-slate-200" />
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  const session = data.activeSession;
  const reviewItemMap = new Map(
    (session?.items || []).map((it) => [it.wordId, it])
  );

  return (
    <main className="space-y-4 p-4 pb-10">
      <header className="pt-1">
        <h1 className="text-xl font-bold text-slate-900">
          Stage 3 · FSRS 新境翻译复习
        </h1>
        <p className="text-xs text-slate-500">
          到期词在全新语段中亮黄提醒 · 点击查义立即判忘并缩短间隔
        </p>
      </header>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {settlement && (
        <section className="space-y-3 rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
            <h2 className="text-base font-bold">本轮 FSRS 新境复习结算完成</h2>
          </div>
          <p className="text-xs text-slate-600">
            通过 <strong className="text-emerald-700">{settlement.passedCount}</strong> 词，
            忘记巩固 <strong className="text-rose-600">{settlement.forgottenCount}</strong> 词。
          </p>
          <div className="flex flex-wrap gap-1.5">
            {settlement.summary.map((s) => (
              <span
                key={s.lemma}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                  s.rating === "AGAIN"
                    ? "bg-rose-50 text-rose-700"
                    : s.nextStatus === "MASTERED"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {s.lemma} ·{" "}
                {s.nextStatus === "MASTERED"
                  ? "已彻底掌握"
                  : `${s.scheduledDays}天后`}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Active Review Session */}
      {session ? (
        <>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                {session.passage.title}
              </h2>
              <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                复习 {session.items.length} 词
              </span>
            </div>

            <div className="mb-3 flex items-center gap-2 text-[11px] text-slate-500">
              <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
                浅黄标记
              </span>
              <span>为本轮复习词，直接看懂译出即过；</span>
              <span className="inline-block rounded bg-rose-100 px-1.5 py-0.5 text-rose-800">
                点查变红
              </span>
              <span>记为忘记。</span>
            </div>

            <div className="whitespace-pre-wrap text-[17px] leading-[1.95] text-slate-800">
              {session.passage.tokens.map((tok) => {
                if (!tok.isWord) return <span key={tok.index}>{tok.text}</span>;
                const revItem = tok.wordId
                  ? reviewItemMap.get(tok.wordId)
                  : undefined;
                const isForgotten =
                  revItem &&
                  (revItem.clickedToPeek || revItem.rating === "AGAIN");

                return (
                  <span
                    key={tok.index}
                    onClick={() => handleTapWord(tok)}
                    className={`word-token inline cursor-pointer rounded px-0.5 transition-colors ${
                      isForgotten
                        ? "bg-rose-100 font-semibold text-rose-800 border-b-2 border-rose-400"
                        : revItem
                        ? "bg-amber-100/90 font-medium text-slate-900 border-b-2 border-dashed border-amber-400"
                        : "hover:bg-slate-100"
                    }`}
                  >
                    {tok.text}
                  </span>
                );
              })}
            </div>
          </section>

          {/* Translation area */}
          <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                新语境翻译作答
              </h3>
              {session.passage.referenceTrans && (
                <button
                  type="button"
                  onClick={() => setShowRef((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {showRef ? "隐藏参考译文" : "参考译文"}
                </button>
              )}
            </div>

            {showRef && session.passage.referenceTrans && (
              <div className="rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                {session.passage.referenceTrans}
              </div>
            )}

            <textarea
              rows={5}
              value={userTrans}
              onChange={(e) => setUserTrans(e.target.value)}
              placeholder="输入对上方新复习语段的中文翻译..."
              className="w-full rounded-2xl border border-slate-200 p-3 text-sm leading-relaxed outline-none focus:border-blue-500"
            />

            <button
              type="button"
              disabled={busy}
              onClick={handleSubmitTranslation}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 py-3 text-xs font-bold text-white shadow-sm disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {busy ? "DeepSeek 正在批改..." : "提交 DeepSeek 批改翻译"}
            </button>
          </section>

          {/* AI Feedback */}
          {session.passage.aiFeedback && (
            <section className="space-y-3 rounded-3xl border border-indigo-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  DeepSeek 翻译批改报告
                </h3>
                <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                  {session.passage.aiFeedback.score} /{" "}
                  {session.passage.aiFeedback.maxScore} 分
                </span>
              </div>
              <p className="rounded-2xl bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-950">
                {session.passage.aiFeedback.overallComment}
              </p>

              {session.passage.aiFeedback.mistakenTargetWords?.length > 0 && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-3">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-800">
                    <AlertTriangle className="h-4 w-4" />
                    <span>疑似译错的复习词</span>
                  </div>
                  <div className="space-y-1.5">
                    {session.passage.aiFeedback.mistakenTargetWords.map(
                      (m, idx) => {
                        const item = session.items.find(
                          (it) => it.lemma === m.lemma.toLowerCase()
                        );
                        const isAgain = item?.rating === "AGAIN";
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                          >
                            <div>
                              <strong>{m.lemma}</strong>
                              <span className="ml-2 text-slate-500">
                                {m.reason}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleSetRating(m.lemma, "AGAIN", true)
                              }
                              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                                isAgain
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-rose-600 text-white"
                              }`}
                            >
                              {isAgain ? "已标忘记" : "改判忘记"}
                            </button>
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {session.passage.aiFeedback.sentenceBreakdown?.map((sb, i) => (
                  <div
                    key={i}
                    className="space-y-1 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed"
                  >
                    <p className="font-medium text-slate-900">{sb.en}</p>
                    <p className="text-emerald-700">参考：{sb.refCn}</p>
                    <p className="text-indigo-700">拆解：{sb.grammarNote}</p>
                    <p className="text-slate-600">点评：{sb.comment}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Review Word List Rating Quick Controls */}
          <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-2.5 text-xs font-bold text-slate-700">
              本轮复习词状态预览（未点查默认结算为 Good）
            </h3>
            <div className="space-y-2">
              {session.items.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">{it.lemma}</span>
                    {it.clickedToPeek && (
                      <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                        已点击查词
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1">
                    {(["AGAIN", "GOOD", "EASY"] as const).map((r) => {
                      const active =
                        it.rating === r ||
                        (it.rating === "PENDING" && r === "GOOD");
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleSetRating(it.lemma, r)}
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                            active
                              ? r === "AGAIN"
                                ? "bg-rose-600 text-white"
                                : r === "EASY"
                                ? "bg-emerald-600 text-white"
                                : "bg-blue-600 text-white"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {r === "AGAIN"
                            ? "忘记"
                            : r === "GOOD"
                            ? "记住"
                            : "极熟"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <button
            type="button"
            disabled={busy}
            onClick={handleCompleteSession}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.99]"
          >
            <CheckCircle2 className="h-4 w-4" />
            {busy ? "结算中..." : "完成本轮复习 · 更新 FSRS 间隔"}
          </button>
        </>
      ) : (
        /* No active session */
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Compass className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                今日到期复习：{data.dueCount} 词
              </h2>
              <p className="text-xs text-slate-500">
                复习队列总计 {data.totalReviewingCount} 词（FSRS-5 动态调度）
              </p>
            </div>
          </div>

          {data.dueCount > 0 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStartSession(false)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {busy
                ? "DeepSeek 正在编织新复习语段..."
                : `生成今日新境复习语段（最多 25 词/篇）`}
            </button>
          ) : data.totalReviewingCount > 0 ? (
            <div className="space-y-2.5">
              <p className="rounded-2xl bg-emerald-50 p-3 text-xs text-emerald-800">
                太棒了！今日到期的复习词已经全部清零。如果你想加练，也可以提前抽取即将到期的单词生成新语段。
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleStartSession(true)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 py-3 text-xs font-bold text-amber-800"
              >
                <Sparkles className="h-4 w-4" />
                {busy ? "生成中..." : "提前加练一批即将到期复习词"}
              </button>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl bg-slate-50 p-4 text-center text-xs text-slate-500">
              <p>
                你的 FSRS 复习队列暂时还是空的。完成第一批 50 词“选词 → 背词 → 原文验收”后，单词就会自动进入这里定期复现！
              </p>
              <Link
                href="/harvest"
                className="inline-block rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white"
              >
                去选词定靶 →
              </Link>
            </div>
          )}

          {data.upcoming.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <CalendarClock className="h-3.5 w-3.5" />
                <span>近期复习队列排期</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {data.upcoming.map((u) => (
                  <span
                    key={u.lemma}
                    className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] text-slate-700"
                  >
                    {u.lemma} ·{" "}
                    {u.dueAt
                      ? new Date(u.dueAt).toLocaleDateString("zh-CN", {
                          month: "numeric",
                          day: "numeric",
                        })
                      : "今天"}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <WordDrawer word={drawerWord} onClose={() => setDrawerWord(null)} />
    </main>
  );
}
