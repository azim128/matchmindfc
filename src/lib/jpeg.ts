import "server-only";

/**
 * Re-encode a PNG image response as JPEG. Link previews need small files: WhatsApp drops the preview
 * when og:image is over ~300 KB, and team logos can push a PNG card past that.
 */
export async function asJpeg(res: Response, headers: Record<string, string> = {}): Promise<Response> {
  if (!res.ok) return res;
  const { default: sharp } = await import("sharp");
  const out = await sharp(Buffer.from(await res.arrayBuffer()))
    .flatten({ background: "#072619" })
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(out), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "public, max-age=3600, s-maxage=604800, stale-while-revalidate=604800",
      ...headers,
    },
  });
}
