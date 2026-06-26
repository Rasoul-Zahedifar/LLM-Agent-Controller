// frontend/src/api/downloadWithAuth.ts
import { API_BASE_URL } from '../constants/api.constants';
import { STORAGE_KEYS } from '../constants/storage.constants';

function extractFilename(dispositionHeader: string | null, fallback: string): string {
  if (!dispositionHeader) return fallback;
  const utf8Match = dispositionHeader.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]).replace(/"/g, '').trim() || fallback;
    } catch {
      return utf8Match[1].replace(/"/g, '').trim() || fallback;
    }
  }
  const plainMatch = dispositionHeader.match(/filename="?([^"]+)"?/i);
  if (plainMatch?.[1]) return plainMatch[1].trim() || fallback;
  return fallback;
}

export default async function downloadWithAuth(
  apiPath: string,
  fallbackFilename = 'download-file'
): Promise<void> {
  const userToken = localStorage.getItem(STORAGE_KEYS.TOKEN);
  const adminToken = localStorage.getItem('admin_token');
  const token = userToken || adminToken;
  if (!token) throw new Error('Not authenticated');

  const response = await fetch(`${API_BASE_URL}${apiPath}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    let message = `Download failed (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.detail) message = String(payload.detail);
    } catch {
      // noop
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition');
  const filename = extractFilename(disposition, fallbackFilename);

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
