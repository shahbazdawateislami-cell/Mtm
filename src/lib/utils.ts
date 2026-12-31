import { VALIDATION } from './types';

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey(): string {
  return todayIsoDate().slice(0, 7);
}

export function formatLocalTime(date = new Date()): string {
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate || !VALIDATION.DATE_REGEX.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function generateClassId(name: string): string {
  const slug = sanitizeSlug(name) || 'darja';
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${slug}-${suffix}`.slice(0, 60);
}

export function generateStudentId(classId: string, rollNumber: string): string {
  const year = new Date().getFullYear().toString().slice(-2);
  const clsPart = sanitizeSlug(classId).replace(/-/g, '').slice(0, 6).toUpperCase() || 'JQ';
  const rollPart = rollNumber.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase() || '0';
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `JQ${year}-${clsPart}-${rollPart}-${rand}`.slice(0, 60);
}

export function generateQrToken(studentId: string): string {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `JQ1:${studentId}:${hex}`;
}

export function parseStudentIdFromQr(payload: string): { studentId: string | null; token: string } {
  const clean = payload.trim();
  if (clean.startsWith('JQ1:')) {
    const parts = clean.split(':');
    if (parts.length >= 3 && parts[1]) {
      return { studentId: parts[1], token: clean };
    }
  }
  // Allow scanning raw student ID as fallback
  if (VALIDATION.ID_REGEX.test(clean) && clean.length >= 3 && clean.length <= 64) {
    return { studentId: clean, token: clean };
  }
  return { studentId: null, token: clean };
}

/**
 * Compresses an uploaded/captured portrait photo into a small crisp JPEG data URL
 * strictly bounded below Firestore rules' 45,000-character photo limit.
 */
export async function compressStudentPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode the selected image.'));
    el.src = dataUrl;
  });

  const targetW = 200;
  const targetH = 240;
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }

  // Center-crop portrait aspect ratio
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);

  const srcRatio = img.width / img.height;
  const dstRatio = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

  // Reduce quality until safely under 42,000 characters
  const qualities = [0.78, 0.65, 0.52, 0.4, 0.28];
  for (const q of qualities) {
    const encoded = canvas.toDataURL('image/jpeg', q);
    if (encoded.length <= 42000) {
      return encoded;
    }
  }
  throw new Error('Image is too large even after compression. Please use a simpler photo.');
}

export function getParentPortalUrl(studentId?: string): string {
  const origin = window.location.origin;
  const url = new URL(origin + window.location.pathname);
  url.searchParams.set('portal', 'parent');
  if (studentId) {
    url.searchParams.set('id', studentId);
  }
  return url.toString();
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]): void {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}

export function playScanBeep(success: boolean): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = success ? 880 : 280;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.14 : 0.25));
  } catch {
    // Ignore audio failure on restricted mobile devices
  }
}

export function formatReadableError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'auth/operation-not-allowed';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found')) {
    return 'Invalid ID or password. Please check your credentials and try again.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this ID already exists.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (msg.includes('auth/requires-recent-login')) {
    return 'For security, please sign out and sign in again before changing your password.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Sign-in popup was closed before completing.';
  }
  if (msg.includes('Quota exceeded')) {
    return 'Daily database quota exceeded. Quota resets at midnight Pacific.';
  }
  if (msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied')) {
    return 'You do not have permission for this action.';
  }
  // If structured JSON error from handleFirestoreError, unwrap inner error
  if (msg.startsWith('{') && msg.includes('"operationType"')) {
    try {
      const parsed = JSON.parse(msg);
      if (typeof parsed?.error === 'string') {
        return parsed.error.includes('permission')
          ? 'You do not have permission for this action.'
          : parsed.error;
      }
    } catch {
      // fall through
    }
  }
  return msg;
}
