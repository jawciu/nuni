import { createHmac, timingSafeEqual } from "node:crypto";

export const INVITE_COOKIE = "nuni_demo_access";
export const SESSION_SECONDS = 8 * 60 * 60;

export function invitationSecret() {
  const value = process.env.NUNI_DEMO_INVITE;
  return value && value.length >= 32 ? value : null;
}

function signature(secret: string, expires: string) {
  return createHmac("sha256", secret).update("Nuni/invite/v1:" + expires).digest("hex");
}

export function issueInvitation(secret: string) {
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return expires + "." + signature(secret, expires);
}

export function matchesInvitation(actual: string, expected: string) {
  const a = Buffer.from(actual);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function canUsePaidFeatures(req: Request) {
  const url = new URL(req.url);
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return false;
  const secret = invitationSecret();
  if (!secret) {
    return process.env.NODE_ENV === "development" && !process.env.NUNI_DEMO_INVITE &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  }
  const cookie = (req.headers.get("cookie") || "").split(";")
    .map(pair => pair.trim()).find(pair => pair.startsWith(INVITE_COOKIE + "="));
  const token = cookie?.slice(INVITE_COOKIE.length + 1);
  const match = token?.match(/^(\d{10})\.([0-9a-f]{64})$/);
  return !!match && Number(match[1]) > Date.now() / 1000 &&
    matchesInvitation(match[2], signature(secret, match[1]));
}

export function invitationRequired() {
  return Response.json({ error: "An invitation is required. Open /access to enter your code." }, {
    status: 403, headers: { "cache-control": "no-store" },
  });
}
