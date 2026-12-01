import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, computePasscodeToken } from "@/lib/auth";

export async function GET() {
  return NextResponse.json({
    passcodeEnabled: Boolean(process.env.APP_PASSCODE?.trim()),
  });
}

export async function POST(req: Request) {
  const expected = process.env.APP_PASSCODE?.trim() || "";
  const body = await req.json();

  if (body.action === "logout") {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(AUTH_COOKIE_NAME);
    return res;
  }

  if (!expected) {
    return NextResponse.json({ ok: true });
  }

  const passcode = String(body.passcode || "").trim();
  if (passcode !== expected) {
    return NextResponse.json({ error: "访问口令不正确" }, { status: 401 });
  }

  const token = await computePasscodeToken(expected);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
