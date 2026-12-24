import { randomUUID } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { badRequest, unavailable } from './errors';
import { publicFileUrl, SIGNED_URL_TTL_SECONDS, supabaseAdmin, type BUCKETS } from './supabase';

type Bucket = (typeof BUCKETS)[keyof typeof BUCKETS];

const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export interface ImageFile {
  data: Buffer;
  contentType: string;
  extension: string;
}

export async function readImage(req: FastifyRequest, maxBytes: number): Promise<ImageFile> {
  const file = await req.file({ limits: { fileSize: maxBytes, files: 1 } });
  if (!file) throw badRequest('Missing file');
  const data = await file.toBuffer();
  const extension = EXTENSIONS[file.mimetype];
  if (!extension) throw badRequest('The file must be a JPEG, PNG or WebP image');
  return { data, contentType: file.mimetype, extension };
}

/** Stores an image under a new name in `folder` and returns its path. */
export async function uploadImage(bucket: Bucket, folder: string, image: ImageFile): Promise<string> {
  const path = `${folder}/${randomUUID()}.${image.extension}`;
  const { error } = await supabaseAdmin.storage.from(bucket).upload(path, image.data, { contentType: image.contentType });
  if (error) throw unavailable(`Image upload failed: ${error.message}`);
  return path;
}

export async function removeImage(bucket: Bucket, path: string): Promise<void> {
  await supabaseAdmin.storage.from(bucket).remove([path]);
}

export async function signImages(bucket: Bucket, paths: string[]): Promise<Map<string, string>> {
  if (paths.length === 0) return new Map();
  const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
  if (error) throw unavailable(`Could not sign image URLs: ${error.message}`);
  return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, publicFileUrl(d.signedUrl)]] : [])));
}
