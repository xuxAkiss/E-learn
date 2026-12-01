import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppSettings } from "@/lib/settings";
import {
  generateKaoyanPassage,
  gradeTranslationWithAI,
} from "@/lib/ai/deepseek";
import { loadSyllabusLookupMap, tokenizeWithMap } from "@/lib/nlp/lemmatizer";
import { scheduleWordUpdate, type ReviewGradeName } from "@/lib/fsrs";

async function serializeReviewSession(sessionId: number) {
  const session = await prisma.reviewSession.findUnique({
    where: { id: sessionId },
    include: {
      passage: true,
      items: {
        include: { word: { include: { state: true } } },
        orderBy: { id: "asc" },
      },
    },
  });
  if (!session) return null;

  const wordMap = await loadSyllabusLookupMap();
  return {
    id: session.id,
    status: session.status,
    createdAt: session.createdAt,
    passage: {
      id: session.passage.id,
      title: session.passage.title,
      content: session.passage.content,
      referenceTrans: session.passage.referenceTrans,
      userTrans: session.passage.userTrans,
      aiFeedback: session.passage.aiFeedbackJson
        ? JSON.parse(session.passage.aiFeedbackJson)
        : null,
      tokens: tokenizeWithMap(session.passage.content, wordMap),
    },
    items: session.items.map((item) => ({
      id: item.id,
      wordId: item.wordId,
      lemma: item.word.lemma,
      phonetic: item.word.phonetic,
      meanings: JSON.parse(item.word.meaningsJson),
      clickedToPeek: item.clickedToPeek,
      aiFlaggedWrong: item.aiFlaggedWrong,
      rating: item.rating,
      lapses: item.word.state?.lapses ?? 0,
      reps: item.word.state?.reps ?? 0,
      dueAt: item.word.state?.dueAt ?? null,
    })),
  };
}

export async function GET() {
  const now = new Date();
  const [dueCount, totalReviewingCount, activeSession, upcomingWords] =
    await Promise.all([
      prisma.userWordState.count({
        where: {
          status: "REVIEWING",
          OR: [{ dueAt: { lte: now } }, { dueAt: null }],
        },
      }),
      prisma.userWordState.count({
        where: { status: "REVIEWING" },
      }),
      prisma.reviewSession.findFirst({
        where: { status: "IN_PROGRESS" },
        orderBy: { createdAt: "desc" },
      }),
      prisma.userWordState.findMany({
        where: { status: "REVIEWING" },
        orderBy: [{ dueAt: "asc" }],
        take: 12,
        include: { word: { select: { lemma: true } } },
      }),
    ]);

  return NextResponse.json({
    dueCount,
    totalReviewingCount,
    activeSession: activeSession
      ? await serializeReviewSession(activeSession.id)
      : null,
    upcoming: upcomingWords.map((u) => ({
      lemma: u.word.lemma,
      dueAt: u.dueAt,
      lapses: u.lapses,
      stability: u.fsrsStability,
    })),
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === "start") {
      const settings = await getAppSettings();
      const now = new Date();
      const includeEarly = Boolean(body.includeEarly);
      const batchLimit = Math.min(25, settings.daily_review_cap);

      let candidates = await prisma.userWordState.findMany({
        where: {
          status: "REVIEWING",
          OR: [{ dueAt: { lte: now } }, { dueAt: null }],
        },
        orderBy: [{ lapses: "desc" }, { dueAt: "asc" }],
        take: batchLimit,
        include: { word: true },
      });

      if (candidates.length === 0 && includeEarly) {
        candidates = await prisma.userWordState.findMany({
          where: { status: "REVIEWING" },
          orderBy: [{ dueAt: "asc" }],
          take: Math.min(20, batchLimit),
          include: { word: true },
        });
      }

      if (candidates.length === 0) {
        return NextResponse.json(
          { error: "当前没有到期需要复习的单词，先去选词或完成验收吧！" },
          { status: 400 }
        );
      }

      const targetLemmas = candidates.map((c) => c.word.lemma);
      const generated = await generateKaoyanPassage({
        mode: "review",
        targetWords: targetLemmas,
        topicHint: body.topicHint,
      });

      const passage = await prisma.passage.create({
        data: {
          title: generated.title || "新境记忆复习语段",
          source: "AI_GENERATED",
          content: generated.content,
          referenceTrans: generated.referenceTrans || "",
        },
      });

      const session = await prisma.reviewSession.create({
        data: {
          passageId: passage.id,
          status: "IN_PROGRESS",
          items: {
            create: candidates.map((c) => ({
              wordId: c.wordId,
              rating: "PENDING",
            })),
          },
        },
      });

      const serialized = await serializeReviewSession(session.id);
      return NextResponse.json(serialized);
    }

    if (action === "peek") {
      const sessionId = Number(body.sessionId);
      const wordId = body.wordId ? Number(body.wordId) : null;
      const rawLemma = String(body.lemma || "").toLowerCase();

      const word = wordId
        ? await prisma.word.findUnique({
            where: { id: wordId },
            include: { state: true },
          })
        : await prisma.word.findUnique({
            where: { lemma: rawLemma },
            include: { state: true },
          });

      let isTargetPenalty = false;
      if (sessionId && word) {
        const reviewItem = await prisma.reviewItem.findUnique({
          where: {
            sessionId_wordId: { sessionId, wordId: word.id },
          },
        });
        if (reviewItem) {
          isTargetPenalty = true;
          if (!reviewItem.clickedToPeek) {
            await prisma.reviewItem.update({
              where: { id: reviewItem.id },
              data: {
                clickedToPeek: true,
                rating: "AGAIN",
              },
            });
          }
        }
      }

      return NextResponse.json({
        isTargetPenalty,
        lemma: word?.lemma || rawLemma,
        phonetic: word?.phonetic || "",
        meanings: word ? JSON.parse(word.meaningsJson) : [],
        phrases: word ? JSON.parse(word.phrasesJson) : [],
        sentences: word ? JSON.parse(word.sentencesJson) : [],
      });
    }

    if (action === "submitTranslation") {
      const sessionId = Number(body.sessionId);
      const userTrans = String(body.userTrans || "").trim();
      if (!userTrans) {
        return NextResponse.json(
          { error: "请先输入你的中文翻译" },
          { status: 400 }
        );
      }

      const session = await prisma.reviewSession.findUnique({
        where: { id: sessionId },
        include: {
          passage: true,
          items: { include: { word: true } },
        },
      });
      if (!session) {
        return NextResponse.json({ error: "复习会话不存在" }, { status: 404 });
      }

      const targetLemmas = session.items.map((i) => i.word.lemma);
      const feedback = await gradeTranslationWithAI({
        passageContent: session.passage.content,
        referenceTrans: session.passage.referenceTrans,
        userTrans,
        targetWords: targetLemmas,
      });

      await prisma.passage.update({
        where: { id: session.passageId },
        data: {
          userTrans,
          aiFeedbackJson: JSON.stringify(feedback),
        },
      });

      return NextResponse.json({ feedback });
    }

    if (action === "setRating") {
      const sessionId = Number(body.sessionId);
      const lemma = String(body.lemma || "").toLowerCase();
      const rating = String(body.rating || "AGAIN") as ReviewGradeName;

      const item = await prisma.reviewItem.findFirst({
        where: { sessionId, word: { lemma } },
      });
      if (!item) {
        return NextResponse.json({ error: "未找到该复习词" }, { status: 404 });
      }

      await prisma.reviewItem.update({
        where: { id: item.id },
        data: {
          rating,
          aiFlaggedWrong: body.aiFlaggedWrong ?? item.aiFlaggedWrong,
        },
      });

      return NextResponse.json({ ok: true });
    }

    if (action === "complete") {
      const sessionId = Number(body.sessionId);
      const session = await prisma.reviewSession.findUnique({
        where: { id: sessionId },
        include: {
          items: {
            include: { word: { include: { state: true } } },
          },
        },
      });
      if (!session) {
        return NextResponse.json({ error: "复习会话不存在" }, { status: 404 });
      }

      const summary: Array<{
        lemma: string;
        rating: string;
        scheduledDays: number;
        nextStatus: string;
      }> = [];

      for (const item of session.items) {
        const finalRating: ReviewGradeName =
          item.rating === "PENDING"
            ? item.clickedToPeek || item.aiFlaggedWrong
              ? "AGAIN"
              : "GOOD"
            : (item.rating as ReviewGradeName);

        const fsrsRes = scheduleWordUpdate(
          item.word.state?.fsrsCardJson,
          finalRating
        );

        await prisma.$transaction([
          prisma.reviewItem.update({
            where: { id: item.id },
            data: { rating: finalRating },
          }),
          prisma.userWordState.upsert({
            where: { wordId: item.wordId },
            create: {
              wordId: item.wordId,
              status: fsrsRes.nextStatus,
              fsrsDifficulty: fsrsRes.difficulty,
              fsrsStability: fsrsRes.stability,
              dueAt: fsrsRes.dueAt,
              lastReviewedAt: new Date(),
              lapses: fsrsRes.lapses,
              reps: fsrsRes.reps,
              fsrsCardJson: fsrsRes.nextCardJson,
            },
            update: {
              status: fsrsRes.nextStatus,
              fsrsDifficulty: fsrsRes.difficulty,
              fsrsStability: fsrsRes.stability,
              dueAt: fsrsRes.dueAt,
              lastReviewedAt: new Date(),
              lapses: fsrsRes.lapses,
              reps: fsrsRes.reps,
              fsrsCardJson: fsrsRes.nextCardJson,
            },
          }),
        ]);

        summary.push({
          lemma: item.word.lemma,
          rating: finalRating,
          scheduledDays: fsrsRes.scheduledDays,
          nextStatus: fsrsRes.nextStatus,
        });
      }

      await prisma.reviewSession.update({
        where: { id: sessionId },
        data: { status: "COMPLETED", finishedAt: new Date() },
      });

      return NextResponse.json({
        ok: true,
        summary,
        forgottenCount: summary.filter((s) => s.rating === "AGAIN").length,
        passedCount: summary.filter((s) => s.rating !== "AGAIN").length,
      });
    }

    return NextResponse.json({ error: "未知操作" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "复习操作失败" },
      { status: 500 }
    );
  }
}
