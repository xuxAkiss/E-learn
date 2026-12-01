import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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
        orderBy: { id: "asc" },
        include: { word: true },
      },
    },
  });

  if (!batch) {
    return NextResponse.json({ error: "批次不存在" }, { status: 404 });
  }

  return NextResponse.json({
    id: batch.id,
    title: batch.title,
    status: batch.status,
    words: batch.words.map((bw) => ({
      batchWordId: bw.id,
      wordId: bw.wordId,
      lemma: bw.word.lemma,
      phonetic: bw.word.phonetic,
      meanings: JSON.parse(bw.word.meaningsJson),
      phrases: JSON.parse(bw.word.phrasesJson),
      sentences: JSON.parse(bw.word.sentencesJson),
      surfaceForm: bw.surfaceForm,
      sourceSentence: bw.sourceSentence,
      memorized: bw.memorized,
      memorizedStep: bw.memorizedStep,
    })),
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ batchId: string }> }
) {
  const { batchId } = await context.params;
  const id = Number(batchId);
  const body = await req.json();

  if (body.action === "markWord") {
    const batchWordId = Number(body.batchWordId);
    const memorized = Boolean(body.memorized);
    await prisma.batchWord.update({
      where: { id: batchWordId },
      data: {
        memorized,
        memorizedStep: memorized ? 2 : 1,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "complete") {
    const batch = await prisma.dailyBatch.findUnique({
      where: { id },
      include: { words: true },
    });
    if (!batch) {
      return NextResponse.json({ error: "批次不存在" }, { status: 404 });
    }

    const wordIds = batch.words.map((w) => w.wordId);
    await prisma.$transaction([
      prisma.batchWord.updateMany({
        where: { batchId: id },
        data: { memorized: true, memorizedStep: 2 },
      }),
      prisma.dailyBatch.update({
        where: { id },
        data: { status: "VERIFYING", memorizedAt: new Date() },
      }),
      prisma.userWordState.updateMany({
        where: { wordId: { in: wordIds } },
        data: { status: "VERIFYING" },
      }),
    ]);

    return NextResponse.json({ ok: true, batchId: id });
  }

  return NextResponse.json({ error: "未知操作" }, { status: 400 });
}
