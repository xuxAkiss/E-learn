"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Compass,
  Flame,
  Highlighter,
  Layers,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

interface DashboardData {
  totalWords: number;
  counts: Record<string, number>;
  dueReviewCount: number;
  hasApiKey: boolean;
  dailyTargetCount: number;
  activeReview: { id: number; title: string; itemCount: number } | null;
  harvestingBatch: {
    id: number;
    title: string;
    wordCount: number;
    targetCount: number;
    passageCount: number;
  } | null;
  memorizingBatch: {
    id: number;
    title: string;
    wordCount: number;
    memorizedCount: number;
  } | null;
  verifyingBatch: {
    id: number;
    title: string;
    wordCount: number;
    passageCount: number;
  } | null;
  recentCompletedCount: number;
  leeches: Array<{
    wordId: number;
    lemma: string;
    phonetic: string;
    lapses: number;
    meanings: Array<{ pos: string; cn: string }>;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedErr, setSeedErr] = useState("");

  async function loadDashboard() {
    setLoading(true);
    const d = await fetch("/api/dashboard").then((r) => r.json());
    setData(d);
    setLoading(false);
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleInitVocab() {
    setSeeding(true);
    setSeedErr("");
    try {
      const res = await fetch("/api/setup", { method: "POST" });
      const d = await res.json();
      if (!res.ok || !d.ok) throw new Error(d.error || "初始化失败");
      await loadDashboard();
    } catch (err: any) {
      setSeedErr(err.message);
    } finally {
      setSeeding(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-4 p-4">
        <div className="h-28 animate-pulse rounded-3xl bg-slate-200" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  const total = Math.max(1, data.totalWords);
  const mastered = data.counts.MASTERED || 0;
  const reviewing = data.counts.REVIEWING || 0;
  const verifying = data.counts.VERIFYING || 0;
  const learning = data.counts.LEARNING || 0;
  const queued = data.counts.QUEUED || 0;
  const skipped = data.counts.SKIPPED || 0;
  const activeCovered = mastered + reviewing + verifying + learning + queued;
  const coveragePct = ((activeCovered / total) * 100).toFixed(1);

  return (
    <main className="space-y-4 p-4">
      <header className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            研词译境 · 今日看板
          </h1>
          <p className="text-xs text-slate-500">
            选词定靶 → 隔离速记 → 原文回译 → FSRS 新境复现
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
          <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
          已完成 {data.recentCompletedCount} 批
        </div>
      </header>

      {data.totalWords === 0 && (
        <section className="space-y-2.5 rounded-3xl border border-blue-200 bg-blue-50 p-4 text-blue-950">
          <p className="text-sm font-bold">欢迎首次部署！请先初始化 6000 考研词库</p>
          <p className="text-xs text-blue-800">
            检测到当前云端数据库尚未写入单词数据，点击下方按钮一键导入全部 6000 考研大纲词汇与示例语段。
          </p>
          {seedErr && (
            <p className="text-xs font-medium text-rose-600">{seedErr}</p>
          )}
          <button
            type="button"
            disabled={seeding}
            onClick={handleInitVocab}
            className="w-full rounded-2xl bg-blue-600 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-60"
          >
            {seeding ? "正在导入 6000 词库（约需 3~5 秒）..." : "一键初始化 6000 考研词库"}
          </button>
        </section>
      )}

      {!data.hasApiKey && (
        <Link
          href="/settings"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              尚未配置 <strong>DeepSeek API Key</strong>，配置后即可自动生成考研语段与 AI 批改翻译。
            </span>
          </div>
          <span className="shrink-0 font-semibold text-amber-700">去设置 →</span>
        </Link>
      )}

      {/* 6000-word coverage card */}
      <section className="rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white shadow-lg shadow-blue-600/15">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-medium text-blue-100">
              考研大纲词库覆盖进度（共 {data.totalWords} 词）
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-bold">{activeCovered}</span>
              <span className="text-xs text-blue-100">
                已入循环 ({coveragePct}%) · 彻底掌握 {mastered} 词
              </span>
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex h-2.5 w-full overflow-hidden rounded-full bg-white/20">
          <div
            className="bg-emerald-400"
            style={{ width: `${(mastered / total) * 100}%` }}
            title={`已掌握 ${mastered}`}
          />
          <div
            className="bg-sky-300"
            style={{ width: `${(reviewing / total) * 100}%` }}
            title={`复习中 ${reviewing}`}
          />
          <div
            className="bg-amber-300"
            style={{ width: `${((verifying + learning + queued) / total) * 100}%` }}
            title={`学习与待验收 ${verifying + learning + queued}`}
          />
          <div
            className="bg-slate-300/60"
            style={{ width: `${(skipped / total) * 100}%` }}
            title={`已跳过基础词 ${skipped}`}
          />
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 text-[11px] text-blue-100">
          <div>
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 mr-1" />
            掌握 {mastered}
          </div>
          <div>
            <span className="inline-block h-2 w-2 rounded-full bg-sky-300 mr-1" />
            复习 {reviewing}
          </div>
          <div>
            <span className="inline-block h-2 w-2 rounded-full bg-amber-300 mr-1" />
            在学 {verifying + learning + queued}
          </div>
          <div>
            <span className="inline-block h-2 w-2 rounded-full bg-white/30 mr-1" />
            未学 {data.counts.UNSEEN || 0}
          </div>
        </div>
      </section>

      {/* 4-stage pipeline tasks */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          今日学习流水线
        </h2>

        {/* Task 1: Review */}
        <Link
          href="/review"
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Stage 3 · 新境翻译复习
                </h3>
                {(data.dueReviewCount > 0 || data.activeReview) && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {data.activeReview
                      ? `进行中 ${data.activeReview.itemCount}词`
                      : `到期 ${data.dueReviewCount} 词`}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {data.activeReview
                  ? `继续完成《${data.activeReview.title}》`
                  : data.dueReviewCount > 0
                  ? "FSRS 到期词汇待新语境复现，点查即判忘"
                  : "暂无到期复习词，可进入查看 FSRS 调度"}
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </Link>

        {/* Task 2: Verify */}
        {data.verifyingBatch ? (
          <Link
            href={`/verify/${data.verifyingBatch.id}`}
            className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm transition active:scale-[0.99]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <BookOpenCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Stage 2 · 原文翻译验收
                  </h3>
                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    待验收 {data.verifyingBatch.wordCount}词
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  回译《{data.verifyingBatch.title}》原语段 · AI 逐句批改
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-emerald-600" />
          </Link>
        ) : (
          <div className="flex items-center justify-between rounded-2xl border border-dashed border-slate-200 bg-white/60 p-4 text-slate-400">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-500">
                  Stage 2 · 原文翻译验收
                </h3>
                <p className="mt-0.5 text-xs">
                  完成今日 50 词速记后自动解锁原文验收
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Task 3: Memorize */}
        {data.memorizingBatch ? (
          <Link
            href={`/memorize/${data.memorizingBatch.id}`}
            className="flex items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 shadow-sm transition active:scale-[0.99]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Stage 1 · 今日词单速记
                  </h3>
                  <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    {data.memorizingBatch.memorizedCount} /{" "}
                    {data.memorizingBatch.wordCount}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  {data.memorizingBatch.title} · 10词一组带来源原句
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-indigo-600" />
          </Link>
        ) : (
          <div className="flex items-center justify-between rounded-2xl border border-dashed border-slate-200 bg-white/60 p-4 text-slate-400">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-500">
                  Stage 1 · 今日词单速记
                </h3>
                <p className="mt-0.5 text-xs">
                  在下方选词凑满 {data.dailyTargetCount} 个并锁定后开始速记
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Task 4: Harvest */}
        <Link
          href="/harvest"
          className="flex items-center justify-between rounded-2xl border border-blue-200 bg-white p-4 shadow-sm transition active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Highlighter className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Stage 0 · 选词定靶工作台
                </h3>
                {data.harvestingBatch && (
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                    已选 {data.harvestingBatch.wordCount} /{" "}
                    {data.harvestingBatch.targetCount}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                生成或粘贴考研语段，单击陌生词凑满目标词数
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" />
        </Link>
      </section>

      {/* Leeches */}
      {data.leeches.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-700">
              顽固错词榜（高频点查遗忘）
            </h2>
            <Link
              href="/library?status=LEECHES"
              className="text-xs font-medium text-blue-600"
            >
              查看全部 →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.leeches.map((item) => (
              <div
                key={item.wordId}
                className="flex items-center gap-1.5 rounded-xl border border-rose-100 bg-rose-50/70 px-2.5 py-1.5 text-xs"
              >
                <span className="font-semibold text-rose-900">
                  {item.lemma}
                </span>
                <span className="rounded bg-rose-200/70 px-1 text-[10px] font-bold text-rose-800">
                  忘{item.lapses}次
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
