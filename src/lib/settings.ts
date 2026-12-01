import { prisma } from "@/lib/prisma";

export interface AppSettingsMap {
  deepseek_api_key: string;
  deepseek_base_url: string;
  deepseek_model: string;
  daily_target_count: number;
  daily_review_cap: number;
}

export async function getAppSettings(): Promise<AppSettingsMap> {
  const rows = await prisma.appSetting.findMany();
  const raw: Record<string, string> = {};
  for (const r of rows) {
    raw[r.key] = r.value;
  }

  return {
    deepseek_api_key:
      raw.deepseek_api_key || process.env.DEEPSEEK_API_KEY || "",
    deepseek_base_url:
      raw.deepseek_base_url || "https://api.deepseek.com",
    deepseek_model: raw.deepseek_model || "deepseek-chat",
    daily_target_count: Math.max(
      10,
      Math.min(100, Number(raw.daily_target_count || 50))
    ),
    daily_review_cap: Math.max(
      10,
      Math.min(120, Number(raw.daily_review_cap || 50))
    ),
  };
}

export async function updateAppSettings(
  updates: Partial<Record<keyof AppSettingsMap, string | number>>
): Promise<AppSettingsMap> {
  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined) continue;
    await prisma.appSetting.upsert({
      where: { key },
      create: { key, value: String(value) },
      update: { value: String(value) },
    });
  }
  return getAppSettings();
}
