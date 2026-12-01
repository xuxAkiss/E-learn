import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadSyllabusLookupMap, tokenizeWithMap } from "@/lib/nlp/lemmatizer";
import { scheduleWordUpdate } from "@/lib/fsrs";
import { gradeTranslationWithAI } from "@/lib/ai/deepseek";

export async function GET(
  _req: Request,
  context: { params: Promise<{ batchId: string }> }
) {
  const { batchId } = await context.params;
  const id = Number(batchId);

  const batch = await prisma.dailyBatch.findUnique({
    where: { id },
    include: {
      words: {
        include: { word: true },
        orderBy: { id: "asc" },
      },
      passages: {
        orderBy: { id: "asc" },
      },
    },
  });

  if (!batch) {
    return NextResponse.json({ error: "批次不存在" }, { status: 404 });
  }

  const wordMap = await loadSyllabusLookupMap();

  return NextResponse.json({
    id: batch.id,
    title: batch.title,
    status: batch.status,
    targetWords: batch.words.map((bw) => ({
      batchWordId: bw.id,
      wordId: bw.wordId,
      lemma: bw.word.lemma,
      clickedVerify: bw.clickedVerify,
      verifyMistake: bw.verifyMistake,
    })),
    passages: batch.passages.map((p) => ({
      id: p.id,
      title: p.title,
      content: p.content,
      referenceTrans: p.referenceTrans,
      userTrans: p.userTrans,
      aiFeedback: p.aiFeedbackJson ? JSON.parse(p.aiFeedbackJson) : null,
      tokens: tokenizeWithMap(p.content, wordMap),
    })),
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await context.params;
    const id = Number(batchId);
    const body = await req.json();

    if (body.action === "peek") {
      const wordId = body.wordId ? Number(body.wordId) : null;
      const rawLemma = String(body.lemma || "").toLowerCase();

      const targetBatchWord = wordId
        ? await prisma.batchWord.findUnique({
            where: { batchId_wordId: { batchId: id, wordId } },
          })
        : null;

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
      if (targetBatchWord && word) {
        isTargetPenalty = true;
        if (!targetBatchWord.clickedVerify) {
          const fsrsRes = scheduleWordUpdate(
            word.state?.fsrsCardJson,
            "AGAIN"
          );
          await prisma.$transaction([
            prisma.batchWord.update({
              where: { id: targetBatchWord.id },
              data: { clickedVerify: true },
            }),
            prisma.userWordState.upsert({
              where: { wordId: word.id },
              create: {
                wordId: word.id,
                status: "REVIEWING",
                fsrsDifficulty: fsrsRes.difficulty,
                fsrsStability: fsrsRes.stability,
                dueAt: fsrsRes.dueAt,
                lastReviewedAt: new Date(),
                lapses: fsrsRes.lapses,
                reps: fsrsRes.reps,
                fsrsCardJson: fsrsRes.nextCardJson,
              },
              update: {
                status: "REVIEWING",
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

    if (body.action === "submitTranslation") {
      const passageId = Number(body.passageId);
      const userTrans = String(body.userTrans || "").trim();
      if (!userTrans) {
        return NextResponse.json(
          { error: "请先输入你的中文翻译" },
          { status: 400 }
        );
      }

      const [passage, batchWords] = await Promise.all([
        prisma.passage.findUnique({ where: { id: passageId } }),
        prisma.batchWord.findMany({
          where: { batchId: id },
          include: { word: true },
        }),
      ]);

      if (!passage) {
        return NextResponse.json({ error: "语段不存在" }, { status: 404 });
      }

      const targetLemmas = batchWords.map((bw) => bw.word.lemma);
      const feedback = await gradeTranslationWithAI({
        passageContent: passage.content,
        referenceTrans: passage.referenceTrans,
        userTrans,
        targetWords: targetLemmas,
      });

      await prisma.passage.update({
        where: { id: passageId },
        data: {
          userTrans,
          aiFeedbackJson: JSON.stringify(feedback),
        },
      });

      return NextResponse.json({ feedback });
    }

    if (body.action === "flagMistake") {
      const lemma = String(body.lemma || "").toLowerCase();
      const batchWord = await prisma.batchWord.findFirst({
        where: { batchId: id, word: { lemma } },
        include: { word: { include: { state: true } } },
      });

      if (!batchWord) {
        return NextResponse.json({ error: "未找到该目标词" }, { status: 404 });
      }

      if (!batchWord.clickedVerify && !batchWord.verifyMistake) {
        const fsrsRes = scheduleWordUpdate(
          batchWord.word.state?.fsrsCardJson,
          "AGAIN"
        );
        await prisma.$transaction([
          prisma.batchWord.update({
            where: { id: batchWord.id },
            data: { verifyMistake: true },
          }),
          prisma.userWordState.update({
            where: { wordId: batchWord.wordId },
            data: {
              status: "REVIEWING",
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
      }

      return NextResponse.json({ ok: true, lemma });
    }

    if (body.action === "complete") {
      const batch = await prisma.dailyBatch.findUnique({
        where: { id },
        include: {
          words: {
            include: { word: { include: { state: true } } },
          },
        },
      });

      if (!batch) {
        return NextResponse.json({ error: "批次不存在" }, { status: 404 });
      }

      let rememberedCount = 0;
      let forgottenCount = 0;

      for (const bw of batch.words) {
        if (bw.clickedVerify || bw.verifyMistake) {
          forgottenCount++;
          continue;
        }
        rememberedCount++;
        const fsrsRes = scheduleWordUpdate(bw.word.state?.fsrsCardJson, "GOOD");
        await prisma.userWordState.upsert({
          where: { wordId: bw.wordId },
          create: {
            wordId: bw.wordId,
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
        });
      }

      await prisma.dailyBatch.update({
        where: { id },
        data: { status: "COMPLETED", verifiedAt: new Date() },
      });

      return NextResponse.json({
        ok: true,
        rememberedCount,
        forgottenCount,
      });
    }

    return NextResponse.json({ error: "未知操作" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "操作失败" },
      { status: 500 }
    );
  }
}
