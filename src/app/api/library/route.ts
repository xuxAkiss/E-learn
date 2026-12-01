import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const status = searchParams.get("status") || "ALL";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = 30;

  const where: any = {};
  if (q) {
    where.lemma = { contains: q };
  }
  if (status === "LEECHES") {
    where.state = { lapses: { gte: 1 } };
  } else if (status !== "ALL") {
    where.state = { status };
  }

  const [total, words] = await Promise.all([
    prisma.word.count({ where }),
    prisma.word.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy:
        status === "LEECHES"
          ? { state: { lapses: "desc" } }
          : [{ frequencyLevel: "asc" }, { lemma: "asc" }],
      include: { state: true },
    }),
  ]);

  return NextResponse.json({
    total,
    page,
    pageSize,
    items: words.map((w) => ({
      id: w.id,
      lemma: w.lemma,
      phonetic: w.phonetic,
      meanings: JSON.parse(w.meaningsJson),
      frequencyLevel: w.frequencyLevel,
      status: w.state?.status ?? "UNSEEN",
      lapses: w.state?.lapses ?? 0,
      reps: w.state?.reps ?? 0,
      dueAt: w.state?.dueAt ?? null,
    })),
  });
}

export async function POST(req: Request) {
  const body = await req.json();

  if (body.action === "setStatus" && body.wordId && body.status) {
    await prisma.userWordState.update({
      where: { wordId: Number(body.wordId) },
      data: { status: String(body.status) },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "skipBasicWords") {
    // Allow user to mark high-frequency level 1/2 unseen words if requested
    const updated = await prisma.userWordState.updateMany({
      where: {
        status: "UNSEEN",
        word: { frequencyLevel: { lte: 2 } },
      },
      data: { status: "SKIPPED" },
    });
    return NextResponse.json({ ok: true, count: updated.count });
  }

  if (body.action === "restoreSkippedWords") {
    const updated = await prisma.userWordState.updateMany({
      where: { status: "SKIPPED" },
      data: { status: "UNSEEN" },
    });
    return NextResponse.json({ ok: true, count: updated.count });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
