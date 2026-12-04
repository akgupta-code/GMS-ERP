import "server-only";

/**
 * Reads a request body while enforcing a byte limit on the bytes actually received. Returns
 * `tooLarge` instead of throwing so the route can answer 413 before parsing.
 */
export async function readBody(
  request: Request,
  limit: number
): Promise<{ body: unknown; tooLarge: boolean }> {
  if (!request.body) return { body: null, tooLarge: false };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    let finished = false;
    while (!finished) {
      // The stream must be consumed sequentially to enforce the limit on received bytes.
      // biome-ignore lint/performance/noAwaitInLoops: Each read depends on the previous chunk.
      const { done, value } = await reader.read();
      if (done) {
        finished = true;
        continue;
      }
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => undefined);
        return { body: null, tooLarge: true };
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return {
      body: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
      tooLarge: false,
    };
  } catch {
    return { body: null, tooLarge: false };
  } finally {
    reader.releaseLock();
  }
}

/**
 * Reads a raw body while enforcing a byte limit on the bytes actually received. Returns `tooLarge`
 * instead of throwing, as `readBody` does, so the route can answer 413 before it uses the bytes.
 */
export async function readBodyBytes(
  request: Request,
  limit: number
): Promise<{ bytes: Uint8Array; tooLarge: boolean }> {
  if (!request.body) return { bytes: new Uint8Array(0), tooLarge: false };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    let finished = false;
    while (!finished) {
      // The stream is read in order, so the limit applies to the bytes actually received.
      // biome-ignore lint/performance/noAwaitInLoops: Each read depends on the previous chunk.
      const { done, value } = await reader.read();
      if (done) {
        finished = true;
        continue;
      }
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => undefined);
        return { bytes: new Uint8Array(0), tooLarge: true };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes, tooLarge: false };
}
