import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppSettings } from "@/lib/settings";
import { generateKaoyanPassage } from "@/lib/ai/deepseek";
import {
  loadSyllabusLookupMap,
  tokenizeWithMap,
} from "@/lib/nlp/lemmatizer";

async function serializeHarvestBatch(batchId: number) {
  const batch = await prisma.dailyBatch.findUnique({
    where: { id: batchId },
    include: {
      words: {
        orderBy: { createdAt: "desc" },
        include: { word: true },
      },
      passages: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!batch) return null;

  const wordMap = await loadSyllabusLookupMap();
  const passages = batch.passages.map((p) => ({
    id: p.id,
    title: p.title,
    source: p.source,
    content: p.content,
    tokens: tokenizeWithMap(p.content, wordMap),
  }));

  return {
    id: batch.id,
    dateKey: batch.dateKey,
    title: batch.title,
    status: batch.status,
    targetCount: batch.targetCount,
    selectedWords: batch.words.map((bw) => ({
      id: bw.id,
      wordId: bw.wordId,
      lemma: bw.word.lemma,
      phonetic: bw.word.phonetic,
      meanings: JSON.parse(bw.word.meaningsJson),
      surfaceForm: bw.surfaceForm,
      sourceSentence: bw.sourceSentence,
    })),
    passages,
  };
}

export async function GET() {
  const settings = await getAppSettings();
  let batch = await prisma.dailyBatch.findFirst({
    where: { status: "HARVESTING" },
    orderBy: { createdAt: "desc" },
  });

  if (!batch) {
    const today = new Date().toISOString().slice(0, 10);
    const existingCount = await prisma.dailyBatch.count();
    batch = await prisma.dailyBatch.create({
      data: {
        dateKey: `${today}#${existingCount + 1}`,
        title: `第 ${existingCount + 1} 批 · 50词靶向训练`,
        status: "HARVESTING",
        targetCount: settings.daily_target_count,
      },
    });
  }

  // Attach starter passage if batch has 0 passages and starter exists unused
  const passageCount = await prisma.passage.count({
    where: { batchId: batch.id },
  });
  if (passageCount === 0) {
    const unusedStarter = await prisma.passage.findFirst({
      where: { batchId: null, source: "REAL_EXAM" },
      orderBy: { id: "asc" },
    });
    if (unusedStarter) {
      await prisma.passage.update({
        where: { id: unusedStarter.id },
        data: { batchId: batch.id },
      });
    }
  }

  const data = await serializeHarvestBatch(batch.id);
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, batchId } = body;

    if (!batchId) {
      return NextResponse.json({ error: "缺少 batchId" }, { status: 400 });
    }

    if (action === "generate") {
      // Pick 25 unseen Kaoyan words (preferring core level 2-4)
      const unseen = await prisma.word.findMany({
        where: {
          state: { status: "UNSEEN" },
        },
        take: 180,
        orderBy: [{ frequencyLevel: "asc" }, { id: "asc" }],
        select: { lemma: true },
      });

      if (unseen.length === 0) {
        return NextResponse.json(
          { error: "所有考纲词汇均已进入学习或掌握队列！" },
          { status: 400 }
        );
      }

      // Randomly sample 24 from top 180 unseen words for variety
      const shuffled = [...unseen].sort(() => Math.random() - 0.5);
      const picked = shuffled.slice(0, 24).map((w) => w.lemma);

      const generated = await generateKaoyanPassage({
        mode: "harvest",
        targetWords: picked,
        topicHint: body.topicHint,
      });

      await prisma.passage.create({
        data: {
          batchId: Number(batchId),
          title: generated.title || "AI 生成考研选词语段",
          source: "AI_GENERATED",
          content: generated.content,
          referenceTrans: generated.referenceTrans || "",
        },
      });

      const data = await serializeHarvestBatch(Number(batchId));
      return NextResponse.json(data);
    }

    if (action === "paste") {
      const content = String(body.content || "").trim();
      const title = String(body.title || "自定义导入语段").trim();
      if (content.length < 30) {
        return NextResponse.json(
          { error: "请粘贴至少 30 个字符的英文段落" },
          { status: 400 }
        );
      }

      await prisma.passage.create({
        data: {
          batchId: Number(batchId),
          title,
          source: "CUSTOM",
          content,
          referenceTrans: String(body.referenceTrans || "").trim(),
        },
      });

      const data = await serializeHarvestBatch(Number(batchId));
      return NextResponse.json(data);
    }

    if (action === "toggleWord") {
      const wordId = Number(body.wordId);
      if (!wordId) {
        return NextResponse.json({ error: "无效单词" }, { status: 400 });
      }

      const existing = await prisma.batchWord.findUnique({
        where: {
          batchId_wordId: { batchId: Number(batchId), wordId },
        },
      });

      if (existing) {
        await prisma.$transaction([
          prisma.batchWord.delete({ where: { id: existing.id } }),
          prisma.userWordState.updateMany({
            where: { wordId, status: "QUEUED" },
            data: { status: "UNSEEN" },
          }),
        ]);
      } else {
        await prisma.$transaction([
          prisma.batchWord.create({
            data: {
              batchId: Number(batchId),
              wordId,
              passageId: body.passageId ? Number(body.passageId) : null,
              surfaceForm: String(body.surfaceForm || ""),
              sourceSentence: String(body.sourceSentence || ""),
            },
          }),
          prisma.userWordState.updateMany({
            where: { wordId, status: { in: ["UNSEEN", "SKIPPED"] } },
            data: { status: "QUEUED" },
          }),
        ]);
      }

      const data = await serializeHarvestBatch(Number(batchId));
      return NextResponse.json(data);
    }

    if (action === "smartFill") {
      // Auto-select remaining unseen syllabus words from the specified passage up to targetCount
      const batch = await prisma.dailyBatch.findUnique({
        where: { id: Number(batchId) },
        include: { words: true, passages: true },
      });
      if (!batch) {
        return NextResponse.json({ error: "批次不存在" }, { status: 404 });
      }
      const passage = batch.passages.find(
        (p) => p.id === Number(body.passageId)
      );
      if (!passage) {
        return NextResponse.json({ error: "语段不存在" }, { status: 404 });
      }

      const remaining = Math.max(0, batch.targetCount - batch.words.length);
      if (remaining > 0) {
        const wordMap = await loadSyllabusLookupMap();
        const tokens = tokenizeWithMap(passage.content, wordMap);
        const alreadyInBatch = new Set(batch.words.map((w) => w.wordId));

        let added = 0;
        for (const tok of tokens) {
          if (added >= remaining) break;
          if (
            tok.isWord &&
            tok.isSyllabus &&
            tok.wordId &&
            tok.status === "UNSEEN" &&
            !alreadyInBatch.has(tok.wordId)
          ) {
            alreadyInBatch.add(tok.wordId);
            await prisma.batchWord.create({
              data: {
                batchId: batch.id,
                wordId: tok.wordId,
                passageId: passage.id,
                surfaceForm: tok.text,
                sourceSentence: tok.sentence,
              },
            });
            await prisma.userWordState.updateMany({
              where: { wordId: tok.wordId, status: "UNSEEN" },
              data: { status: "QUEUED" },
            });
            added++;
          }
        }
      }

      const data = await serializeHarvestBatch(batch.id);
      return NextResponse.json(data);
    }

    if (action === "lock") {
      const batch = await prisma.dailyBatch.findUnique({
        where: { id: Number(batchId) },
        include: { words: true },
      });
      if (!batch || batch.words.length === 0) {
        return NextResponse.json(
          { error: "请至少选择 1 个单词后再锁定词单" },
          { status: 400 }
        );
      }

      const wordIds = batch.words.map((w) => w.wordId);
      await prisma.$transaction([
        prisma.dailyBatch.update({
          where: { id: batch.id },
          data: { status: "MEMORIZING", lockedAt: new Date() },
        }),
        prisma.userWordState.updateMany({
          where: { wordId: { in: wordIds } },
          data: { status: "LEARNING" },
        }),
      ]);

      return NextResponse.json({ ok: true, batchId: batch.id });
    }

    return NextResponse.json({ error: "未知操作" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "操作失败" },
      { status: 500 }
    );
  }
}
