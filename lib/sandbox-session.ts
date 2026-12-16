import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { Daytona } from "@daytonaio/sdk";

const COOKIE = "nuni_sandbox_session";

export async function sandboxLabels(create = false) {
  const jar = await cookies();
  let session = jar.get(COOKIE)?.value;
  if (!session || !/^[a-f0-9]{64}$/.test(session)) {
    if (!create) return null;
    session = randomBytes(32).toString("hex");
    jar.set(COOKIE, session, {
      httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
      path: "/api", maxAge: 86400,
    });
  }
  return { app: "nuni", session: createHash("sha256").update(session).digest("hex") };
}

export async function findSessionSandbox(daytona: Daytona, id: unknown) {
  const labels = await sandboxLabels();
  if (!labels || typeof id !== "string" || !id) return null;
  for await (const box of daytona.list({ labels })) {
    if (box.id === id && box.labels.app === labels.app && box.labels.session === labels.session) return box;
  }
  return null;
}
