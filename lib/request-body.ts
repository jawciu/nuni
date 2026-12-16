// Keep a hard byte limit for requests with or without Content-Length.
export async function boundedBody(request: Request, limit: number): Promise<Response | null> {
  if (Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { headers: request.headers });
  const parts: ArrayBuffer[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => {});
        return null;
      }
      parts.push(new Uint8Array(value).buffer);
    }
  } finally {
    reader.releaseLock();
  }
  return new Response(new Blob(parts), { headers: request.headers });
}
