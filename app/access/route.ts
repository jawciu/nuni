import { boundedBody } from "@/lib/request-body";
import { NextResponse } from "next/server";
import { INVITE_COOKIE, SESSION_SECONDS, invitationSecret, issueInvitation, matchesInvitation } from "@/lib/demo-access";

const headers = {
  "cache-control": "no-store",
  "content-security-policy": "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "referrer-policy": "no-referrer",
};

export function GET() {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nuni invitation</title><main><h1>Nuni invitation</h1><form method="post"><label>Invitation code <input type="password" name="invite" required autocomplete="current-password" maxlength="512"></label> <button>Continue</button></form></main></html>`, {
    headers: { ...headers, "content-type": "text/html; charset=utf-8" },
  });
}

export async function POST(request: Request) {
  const secret = invitationSecret();
  if (!secret) return new Response("Invitations are unavailable.", { status: 503, headers });
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return new Response("Origin mismatch", { status: 403, headers });
  }
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return new Response("Invalid form", { status: 415, headers });
  }
  const form = await boundedBody(request, 4096);
  if (!form) return new Response("Form too large", { status: 413, headers });
  const candidate = new URLSearchParams(await form.text()).get("invite") ?? "";
  if (!matchesInvitation(candidate, secret)) {
    return new Response("Invalid invitation code.", { status: 403, headers });
  }
  const response = new NextResponse(null, { status: 303, headers: { ...headers, location: "/" } });
  response.cookies.set(INVITE_COOKIE, issueInvitation(secret), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: SESSION_SECONDS,
  });
  return response;
}
