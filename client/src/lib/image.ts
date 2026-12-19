import { api } from './api';

/** Resize a photo in the browser (max 1400px, JPEG) before upload — keeps phone photos small. */
export async function uploadPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('That file does not look like a photo.');
  const max = 1400;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  const { url } = await api<{ url: string }>('/owner/uploads', { body: { dataUrl } });
  return url;
}
