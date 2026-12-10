export const CREATE_REPORT_DRAFT_KEY = 'campusfind_draft_create_report';
export const getClaimDraftKey = (reportId: string) => `campusfind_draft_claim_${reportId}`;

export function loadDraft<T extends Record<string, unknown>>(key: string): Partial<T> | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Partial<T>;
  } catch {
    return null;
  }
}

export function saveDraft<T extends Record<string, unknown>>(key: string, data: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Abaikan jika storage dibatasi (mis. private mode / quota penuh)
  }
}

export function clearDraft(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Abaikan jika storage dibatasi
  }
}

export function hasNonEmptyFields(
  data: Record<string, unknown>,
  ignoredKeys: string[] = []
): boolean {
  const ignored = new Set(ignoredKeys);
  return Object.entries(data).some(([key, value]) => {
    if (ignored.has(key)) return false;
    return typeof value === 'string' && value.trim().length > 0;
  });
}
