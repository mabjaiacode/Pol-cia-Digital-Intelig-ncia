export function formatDateTimePt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hh}:${mm}`;
}

export function formatDatePt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function maskDocumentNumber(doc?: string): string {
  if (!doc || doc.length < 4) return '••••';
  return `${'•'.repeat(Math.max(4, doc.length - 4))}${doc.slice(-4)}`;
}

export function generateProtocol(existingCount: number): string {
  const seq = String(existingCount + 101).padStart(4, '0');
  const suffix = Math.floor(Math.random() * 90 + 10);
  return `MPZ-2026-${seq.slice(0, 2)}${suffix}`;
}

export function generateUniqueProtocol(existingProtocols: Set<string>): string {
  for (let i = 0; i < 50; i++) {
    const num = Math.floor(1000 + Math.random() * 8999);
    const code = `MPZ-2026-${num}`;
    if (!existingProtocols.has(code)) return code;
  }
  return `MPZ-2026-${String(Date.now()).slice(-4)}`;
}

export function generateUniqueBoNumber(existingBos: Set<string>): string {
  for (let i = 0; i < 50; i++) {
    const num = Math.floor(1000 + Math.random() * 8999);
    const code = `BO-MPZ-2026-${num}`;
    if (!existingBos.has(code)) return code;
  }
  return `BO-MPZ-2026-${String(Date.now()).slice(-4)}`;
}

export function generateVerificationCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadBinaryFile(filename: string, bytes: Uint8Array): void {
  const blob = new Blob([bytes as BlobPart], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function hoursElapsed(iso: string, nowMs = Date.now()): number {
  return Math.max(0, Math.round(((nowMs - new Date(iso).getTime()) / 3600_000) * 10) / 10);
}
