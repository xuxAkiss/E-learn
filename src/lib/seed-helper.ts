import fs from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";

interface CompactWord {
  lemma: string;
  phonetic: string;
  meanings: Array<{ pos: string; cn: string }>;
  phrases: Array<{ en: string; cn: string }>;
  sentences: Array<{ en: string; cn: string }>;
  frequencyLevel: number;
}

export async function seedKaoyanDatabase(prisma: PrismaClient): Promise<{
  seededWords: number;
  skipped: boolean;
}> {
  const existingCount = await prisma.word.count();
  let seededWords = 0;
  let skipped = true;

  if (existingCount < 5000) {
    skipped = false;
    const jsonPath = path.join(process.cwd(), "data", "kaoyan_6000.json");
    if (!fs.existsSync(jsonPath)) {
      throw new Error(`找不到词库文件：${jsonPath}`);
    }

    const words: CompactWord[] = JSON.parse(fs.readFileSync(jsonPath, "utf8"));

    await prisma.$transaction(
      async (tx) => {
        await tx.userWordState.deleteMany();
        await tx.word.deleteMany();

        const chunkSize = 1000;
        for (let i = 0; i < words.length; i += chunkSize) {
          const chunk = words.slice(i, i + chunkSize);
          await tx.word.createMany({
            data: chunk.map((w) => ({
              lemma: w.lemma,
              phonetic: w.phonetic || "",
              meaningsJson: JSON.stringify(w.meanings || []),
              phrasesJson: JSON.stringify(w.phrases || []),
              sentencesJson: JSON.stringify(w.sentences || []),
              frequencyLevel: w.frequencyLevel || 3,
              isSyllabus: true,
            })),
            skipDuplicates: true,
          });
        }

        const inserted = await tx.word.findMany({ select: { id: true } });
        for (let i = 0; i < inserted.length; i += chunkSize) {
          const chunk = inserted.slice(i, i + chunkSize);
          await tx.userWordState.createMany({
            data: chunk.map((w) => ({
              wordId: w.id,
              status: "UNSEEN",
            })),
            skipDuplicates: true,
          });
        }
        seededWords = inserted.length;
      },
      { timeout: 120000 }
    );
  }

  const defaults: Array<[string, string]> = [
    ["deepseek_api_key", process.env.DEEPSEEK_API_KEY || ""],
    ["deepseek_base_url", "https://api.deepseek.com"],
    ["deepseek_model", "deepseek-chat"],
    ["daily_target_count", "50"],
    ["daily_review_cap", "50"],
  ];

  for (const [key, value] of defaults) {
    await prisma.appSetting.upsert({
      where: { key },
      create: { key, value },
      update: {},
    });
  }

  const passageCount = await prisma.passage.count();
  if (passageCount === 0) {
    await prisma.passage.createMany({
      data: [
        {
          title: "示例真题风格语段 · 数字时代的阅读焦虑",
          source: "REAL_EXAM",
          content:
            "While digital platforms have democratized access to information, they have simultaneously eroded our capacity for sustained contemplation. Scholars contend that fragmented reading habits undermine deep comprehension, compelling readers to skim rather than scrutinize complex arguments. Nevertheless, cultivating deliberate cognitive discipline can counteract this superficial tendency and restore intellectual rigor.",
          referenceTrans:
            "尽管数字平台使获取信息变得更加普及，但它们同时也削弱了我们进行持续沉思的能力。学者们认为，碎片化的阅读习惯会损害深度理解，迫使读者只是略读而非仔细审视复杂的论点。然而，培养刻意的认知自律可以抵消这种浅薄的倾向，并恢复思维的严谨性。",
        },
        {
          title: "示例真题风格语段 · 人工智能与劳动力转型",
          source: "REAL_EXAM",
          content:
            "Automation rarely eliminates entire occupations overnight; instead, it reconfigures the composition of tasks within existing professions. Consequently, policymakers must anticipate structural dislocations and invest heavily in lifelong vocational training. Only by aligning educational curricula with emerging technological realities can societies mitigate economic inequality and foster inclusive prosperity.",
          referenceTrans:
            "自动化很少在一夜之间消除整个职业；相反，它会重构现有职业内部的任务构成。因此，政策制定者必须预见结构性错位，并在终身职业培训上大力投入。只有使教育课程与新兴技术现实保持一致，社会才能缓解经济不平等并促进包容性繁荣。",
        },
      ],
    });
  }

  return { seededWords: seededWords || existingCount, skipped };
}
