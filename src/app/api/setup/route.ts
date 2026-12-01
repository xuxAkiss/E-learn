import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { seedKaoyanDatabase } from "@/lib/seed-helper";

export async function POST() {
  try {
    const result = await seedKaoyanDatabase(prisma);
    return NextResponse.json({ ok: true, ...result });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "初始化词库失败" },
      { status: 500 }
    );
  }
}
