import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const [wordStates, batches, passages, reviewSessions, settings] =
    await Promise.all([
      prisma.userWordState.findMany({
        where: { status: { not: "UNSEEN" } },
        include: { word: { select: { lemma: true } } },
      }),
      prisma.dailyBatch.findMany({ include: { words: true } }),
      prisma.passage.findMany(),
      prisma.reviewSession.findMany({ include: { items: true } }),
      prisma.appSetting.findMany(),
    ]);

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    version: 1,
    wordStates: wordStates.map((s) => ({
      lemma: s.word.lemma,
      status: s.status,
      fsrsDifficulty: s.fsrsDifficulty,
      fsrsStability: s.fsrsStability,
      dueAt: s.dueAt,
      lastReviewedAt: s.lastReviewedAt,
      lapses: s.lapses,
      reps: s.reps,
      fsrsCardJson: s.fsrsCardJson,
    })),
    batches,
    passages,
    reviewSessions,
    settings: settings.filter((s) => s.key !== "deepseek_api_key"),
  });
}

export async function POST(req: Request) {
  const payload = await req.json();
  if (!payload || !Array.isArray(payload.wordStates)) {
    return NextResponse.json(
      { error: "备份文件格式无效" },
      { status: 400 }
    );
  }

  const allWords = await prisma.word.findMany({
    select: { id: true, lemma: true },
  });
  const lemmaToId = new Map(allWords.map((w) => [w.lemma, w.id]));

  let restored = 0;
  for (const ws of payload.wordStates) {
    const wordId = lemmaToId.get(String(ws.lemma).toLowerCase());
    if (!wordId) continue;
    await prisma.userWordState.upsert({
      where: { wordId },
      create: {
        wordId,
        status: ws.status || "UNSEEN",
        fsrsDifficulty: ws.fsrsDifficulty || 0,
        fsrsStability: ws.fsrsStability || 0,
        dueAt: ws.dueAt ? new Date(ws.dueAt) : null,
        lastReviewedAt: ws.lastReviewedAt ? new Date(ws.lastReviewedAt) : null,
        lapses: ws.lapses || 0,
        reps: ws.reps || 0,
        fsrsCardJson: ws.fsrsCardJson || null,
      },
      update: {
        status: ws.status || "UNSEEN",
        fsrsDifficulty: ws.fsrsDifficulty || 0,
        fsrsStability: ws.fsrsStability || 0,
        dueAt: ws.dueAt ? new Date(ws.dueAt) : null,
        lastReviewedAt: ws.lastReviewedAt ? new Date(ws.lastReviewedAt) : null,
        lapses: ws.lapses || 0,
        reps: ws.reps || 0,
        fsrsCardJson: ws.fsrsCardJson || null,
      },
    });
    restored++;
  }

  return NextResponse.json({ ok: true, restoredWordStates: restored });
}
