import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveLemmaCandidates } from "@/lib/nlp/lemmatizer";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("word") || "").trim().toLowerCase();
  if (!query) {
    return NextResponse.json({ error: "Missing word param" }, { status: 400 });
  }

  const candidates = resolveLemmaCandidates(query);
  const word = await prisma.word.findFirst({
    where: {
      lemma: { in: candidates.length > 0 ? candidates : [query] },
    },
    include: { state: true },
  });

  if (!word) {
    return NextResponse.json({
      found: false,
      lemma: candidates[0] || query,
      phonetic: "",
      meanings: [],
      phrases: [],
      sentences: [],
    });
  }

  return NextResponse.json({
    found: true,
    id: word.id,
    lemma: word.lemma,
    phonetic: word.phonetic,
    meanings: JSON.parse(word.meaningsJson),
    phrases: JSON.parse(word.phrasesJson),
    sentences: JSON.parse(word.sentencesJson),
    status: word.state?.status ?? "UNSEEN",
  });
}
