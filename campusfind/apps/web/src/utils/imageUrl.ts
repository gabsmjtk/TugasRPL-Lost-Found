import { BACKEND_URL } from '../services/api';

/**
 * Mengubah path gambar relatif (/uploads/...), format uploads/..., nama file,
 * atau URL absolut menjadi full URL gambar yang valid tanpa duplikasi path.
 *
 * Skenario:
 * - null, undefined, '' -> ''
 * - https://... atau http://... -> tetap apa adanya
 * - /uploads/foto.jpg -> ${baseUrl}/uploads/foto.jpg
 * - uploads/foto.jpg -> ${baseUrl}/uploads/foto.jpg
 * - foto.jpg -> ${baseUrl}/uploads/foto.jpg
 *
 * Pada Preview, BACKEND_URL bernilai '/api/proxy' sehingga menghasilkan '/api/proxy/uploads/foto.jpg'.
 * Pada Production, BACKEND_URL bernilai 'https://campusfind-api-one.vercel.app' sehingga tetap memakai backend Production.
 */
export function getImageUrl(pathOrFileName?: string | null, baseUrl: string = BACKEND_URL): string {
  if (!pathOrFileName) return '';

  if (pathOrFileName.startsWith('http://') || pathOrFileName.startsWith('https://')) {
    return pathOrFileName;
  }

  const normalized = pathOrFileName.startsWith('/') ? pathOrFileName : `/${pathOrFileName}`;
  const cleanPath = normalized.startsWith('/uploads/') ? normalized : `/uploads${normalized}`;
  const cleanBase = baseUrl.replace(/\/$/, '');

  return `${cleanBase}${cleanPath}`;
}
