import { NextResponse } from "next/server";
import { getAppSettings, updateAppSettings } from "@/lib/settings";
import { testDeepSeekConnection } from "@/lib/ai/deepseek";

export async function GET() {
  const settings = await getAppSettings();
  return NextResponse.json({
    ...settings,
    deepseek_api_key_masked: settings.deepseek_api_key
      ? `${settings.deepseek_api_key.slice(0, 6)}...${settings.deepseek_api_key.slice(-4)}`
      : "",
    has_api_key: Boolean(settings.deepseek_api_key),
  });
}

export async function POST(req: Request) {
  const body = await req.json();

  if (body.action === "test") {
    const settings = await getAppSettings();
    const apiKey = body.deepseek_api_key || settings.deepseek_api_key;
    const baseUrl = body.deepseek_base_url || settings.deepseek_base_url;
    const model = body.deepseek_model || settings.deepseek_model;
    if (!apiKey) {
      return NextResponse.json(
        { ok: false, error: "请先输入 DeepSeek API Key" },
        { status: 400 }
      );
    }
    const result = await testDeepSeekConnection(apiKey, baseUrl, model);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }

  const updates: Record<string, string | number> = {};
  if (typeof body.deepseek_api_key === "string" && body.deepseek_api_key.trim()) {
    updates.deepseek_api_key = body.deepseek_api_key.trim();
  }
  if (typeof body.deepseek_base_url === "string" && body.deepseek_base_url.trim()) {
    updates.deepseek_base_url = body.deepseek_base_url.trim();
  }
  if (typeof body.deepseek_model === "string" && body.deepseek_model.trim()) {
    updates.deepseek_model = body.deepseek_model.trim();
  }
  if (body.daily_target_count !== undefined) {
    updates.daily_target_count = Number(body.daily_target_count);
  }
  if (body.daily_review_cap !== undefined) {
    updates.daily_review_cap = Number(body.daily_review_cap);
  }

  const updated = await updateAppSettings(updates);
  return NextResponse.json({
    ...updated,
    deepseek_api_key_masked: updated.deepseek_api_key
      ? `${updated.deepseek_api_key.slice(0, 6)}...${updated.deepseek_api_key.slice(-4)}`
      : "",
    has_api_key: Boolean(updated.deepseek_api_key),
  });
}
