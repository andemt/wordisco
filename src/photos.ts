// Bilderna som admin har satt på konton. De sparas i admin-store.ts och visas som en figur i public/avatars.js.

/** En bild från adminsidan är ungefär 20 kB */
const MAX_BYTES = 60_000;

/**
 * Det webbläsaren skickar ("data:image/jpeg;base64,…") -> base64, eller null om det inte är en liten JPEG.
 * Adminsidan gör alltid om bilden till JPEG, så att platsen och annat från kameran försvinner. Därför godtas inget annat.
 */
export function readPhoto(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MAX_BYTES * 4 / 3 + 50) return null;
  const image = value.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/)?.[1];
  if (!image || image.length % 4) return null;
  const bytes = decode(image);
  const [a, b, c, y, z] = [bytes[0], bytes[1], bytes[2], bytes.at(-2), bytes.at(-1)];
  return a === 0xff && b === 0xd8 && c === 0xff && y === 0xff && z === 0xd9 ? image : null;
}

const decode = (image: string) => Uint8Array.from(atob(image), (c) => c.charCodeAt(0));

/** GET /photo/<id>. Sparas ett dygn i webbläsaren, så att en borttagen bild inte ligger kvar längre än så. */
export async function showPhoto(env: Env, id: string): Promise<Response> {
  const found = await env.DB.prepare("SELECT image FROM photos WHERE id = ?").bind(id).first<{ image: string }>();
  if (!found) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(decode(found.image), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" },
  });
}
