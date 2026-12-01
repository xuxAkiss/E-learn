export const AUTH_COOKIE_NAME = "kaoyan_vocab_auth";

export async function computePasscodeToken(passcode: string): Promise<string> {
  const data = new TextEncoder().encode(`kaoyan-vocab::${passcode}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function isValidPasscodeCookie(
  cookieValue: string | undefined,
  expectedPasscode: string
): Promise<boolean> {
  if (!expectedPasscode) return true;
  if (!cookieValue) return false;
  const expectedToken = await computePasscodeToken(expectedPasscode);
  return cookieValue === expectedToken;
}
