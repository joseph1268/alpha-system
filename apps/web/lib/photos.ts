import 'server-only';
import { signedUrls, type AlphasClient } from '@alphas/shared';
import { unit } from '@/lib/unit';

/** URLs assinadas (1 h) para fotos de integrantes — bucket privado. */
export function memberPhotoUrls(client: AlphasClient, paths: ReadonlyArray<string | null | undefined>) {
  return signedUrls(client, unit.buckets.memberPhotos, paths);
}

export function announcementImageUrls(client: AlphasClient, paths: ReadonlyArray<string | null | undefined>) {
  return signedUrls(client, unit.buckets.announcementImages, paths);
}

export function achievementImageUrls(client: AlphasClient, paths: ReadonlyArray<string | null | undefined>) {
  return signedUrls(client, unit.buckets.achievementImages, paths);
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/svg+xml': 'svg' };

/** Valida e envia uma imagem ao Storage com a sessão do líder (RLS do storage). */
export async function uploadImage(client: AlphasClient, bucket: string, prefix: string, file: File, allowSvg = false) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', ...(allowSvg ? ['image/svg+xml'] : [])];
  if (!allowed.includes(file.type)) throw new Error('Formato de imagem inválido. Use JPG, PNG ou WEBP.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Imagem maior que 5 MB.');
  const path = `${prefix}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${EXT[file.type]}`;
  const { error } = await client.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error('Falha ao enviar a imagem.');
  return path;
}

export async function removeImage(client: AlphasClient, bucket: string, path: string | null | undefined) {
  if (path) await client.storage.from(bucket).remove([path]);
}
