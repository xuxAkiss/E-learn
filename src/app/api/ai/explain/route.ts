import { NextResponse } from "next/server";
import { explainWordInContextWithAI } from "@/lib/ai/deepseek";

export async function POST(req: Request) {
  try {
    const { word, sentence } = await req.json();
    if (!word || !sentence) {
      return NextResponse.json(
        { error: "缺少 word 或 sentence 参数" },
        { status: 400 }
      );
    }
    const result = await explainWordInContextWithAI({ word, sentence });
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "AI 语境解析失败" },
      { status: 500 }
    );
  }
}
