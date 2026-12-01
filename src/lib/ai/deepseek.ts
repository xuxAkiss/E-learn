import OpenAI from "openai";
import { getAppSettings } from "@/lib/settings";
import {
  buildContextExplainPrompt,
  buildPassageGenerationPrompt,
  buildTranslationGradePrompt,
} from "@/lib/ai/prompts";
import type { TranslationGradeResult } from "@/lib/types";

async function createClient() {
  const settings = await getAppSettings();
  if (!settings.deepseek_api_key) {
    throw new Error(
      "尚未配置 DeepSeek API Key，请前往底部【设置】页面填入 API Key 后再使用 AI 生成与批改功能。"
    );
  }
  const client = new OpenAI({
    apiKey: settings.deepseek_api_key,
    baseURL: settings.deepseek_base_url,
  });
  return { client, model: settings.deepseek_model };
}

async function callJsonChat<T>(
  system: string,
  user: string,
  temperature = 0.6
): Promise<T> {
  const { client, model } = await createClient();
  const completion = await client.chat.completions.create({
    model,
    temperature,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  try {
    return JSON.parse(raw) as T;
  } catch {
    const cleaned = raw.replace(/```json|```/g, "").trim();
    return JSON.parse(cleaned) as T;
  }
}

export async function generateKaoyanPassage(params: {
  mode: "harvest" | "review";
  targetWords: string[];
  topicHint?: string;
}): Promise<{
  title: string;
  content: string;
  referenceTrans: string;
  usedTargetWords: string[];
}> {
  const { system, user } = buildPassageGenerationPrompt(params);
  return callJsonChat(system, user, params.mode === "review" ? 0.5 : 0.7);
}

export async function gradeTranslationWithAI(params: {
  passageContent: string;
  referenceTrans: string;
  userTrans: string;
  targetWords: string[];
}): Promise<TranslationGradeResult> {
  const { system, user } = buildTranslationGradePrompt(params);
  return callJsonChat<TranslationGradeResult>(system, user, 0.2);
}

export async function explainWordInContextWithAI(params: {
  word: string;
  sentence: string;
}): Promise<{
  contextualPos: string;
  contextualMeaning: string;
  isRareMeaning: boolean;
  collocation: string;
  grammarTip: string;
}> {
  const { system, user } = buildContextExplainPrompt(params);
  return callJsonChat(system, user, 0.2);
}

export async function testDeepSeekConnection(
  apiKey: string,
  baseUrl: string,
  model: string
): Promise<{ ok: boolean; reply?: string; error?: string }> {
  try {
    const client = new OpenAI({ apiKey, baseURL: baseUrl });
    const res = await client.chat.completions.create({
      model,
      max_tokens: 24,
      messages: [{ role: "user", content: "Reply with OK only." }],
    });
    return {
      ok: true,
      reply: res.choices[0]?.message?.content?.trim() || "OK",
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "连接失败，请检查 API Key 与 Base URL",
    };
  }
}
