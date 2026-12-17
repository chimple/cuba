export type PathwayStickerSource = 'learning_pathway' | 'homework_pathway';

/** Only expose session entries explicitly owned by the requested pathway. */
export const parsePathwayStickerSession = <T = Record<string, any>>(
  raw: string | null,
  source: PathwayStickerSource,
): T | null => {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as T & {
      source?: PathwayStickerSource;
      payload?: { source?: PathwayStickerSource };
    };
    const storedSource = parsed?.source ?? parsed?.payload?.source;
    return storedSource === source ? parsed : null;
  } catch {
    return null;
  }
};

export const clearPathwayStickerSessionForSource = (
  key: string,
  source: PathwayStickerSource,
): void => {
  const raw = sessionStorage.getItem(key);
  if (!raw) return;

  try {
    const parsed = JSON.parse(raw) as {
      source?: PathwayStickerSource;
      payload?: { source?: PathwayStickerSource };
    };
    const storedSource = parsed?.source ?? parsed?.payload?.source;
    // Untagged legacy records have no known owner, so never clear them here.
    if (storedSource === source) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore malformed records; parsing callers treat these as unavailable.
  }
};
