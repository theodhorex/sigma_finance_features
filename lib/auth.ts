import { cookies } from "next/headers";
import { NextRequest } from "next/server";

export const SESSION_COOKIE_NAME = "sigma_session";

function getSecret(): string {
  return process.env.AUTH_SECRET ?? "sigma-finance-internal-secret-2026";
}

export function checkPassword(password: string): boolean {
  const expectedPassword = process.env.AUTH_PASSWORD ?? "sigma2026";
  return password.trim() === expectedPassword.trim();
}

export function createSessionToken(): string {
  const secret = getSecret();
  return Buffer.from(`SIGMA_AUTH:${secret}`).toString("base64");
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token) return false;
  return token === createSessionToken();
}

export async function getSession(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getSessionFromRequest(req: NextRequest): boolean {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
