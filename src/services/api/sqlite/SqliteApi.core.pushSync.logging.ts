export type PushMutationResponse = {
  error?: {
    code?: string;
    details?: string;
    hint?: string;
    message?: string;
  } | null;
  status?: number;
};

export type PushQueueLogRow = {
  table_name?: string;
  change_type?: string;
  created_at?: string;
};

export type PushQueueLogContext = {
  queue_position: number;
  queue_size: number;
  table_name: string;
  change_type: string;
  queued_at: string;
};

type PushErrorLog = {
  code: string | null;
  message: string | null;
  details: string | null;
  hint: string | null;
};

const redactPushErrorText = (value?: string): string | null => {
  if (!value) return null;
  return value
    .replace(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi, '[redacted-id]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted-email]')
    .replace(/\b\+?\d[\d\s().-]{7,}\d\b/g, '[redacted-number]')
    .replace(/(\bKey\s*\([^)]*\)\s*=\s*)\([^)]*\)/gi, '$1[redacted-value]')
    .replace(
      /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
      '[redacted-token]',
    )
    .slice(0, 300);
};

const extractPushErrorJson = (
  error?: PushMutationResponse['error'],
): PushErrorLog | null => {
  if (!error) return null;
  return {
    code: error.code?.slice(0, 32) ?? null,
    message: redactPushErrorText(error.message),
    details: redactPushErrorText(error.details),
    hint: redactPushErrorText(error.hint),
  };
};

// Capacitor logcat coerces object arguments; serialize metadata to preserve JSON.
/* eslint-disable no-console */
export const logSyncPush = (event: string, details?: object): void => {
  const suffix = details === undefined ? '' : ` ${JSON.stringify(details)}`;
  console.log(`[SYNC_PUSH] ${event}${suffix}`);
};

export const logPushQueueRows = (
  event: string,
  rows: PushQueueLogRow[],
  query?: string,
  queriedRowCount = rows.length,
): void => {
  logSyncPush(event, {
    ...(query === undefined ? {} : { query }),
    queried_row_count: queriedRowCount,
    pushable_row_count: rows.length,
    rows: rows.slice(0, 100).map((row, index) => ({
      queue_position: index + 1,
      table_name: row.table_name,
      change_type: row.change_type,
      created_at: row.created_at,
    })),
    truncated_count: Math.max(0, rows.length - 100),
  });
};

export const logPushResponse = (
  event: string,
  context: PushQueueLogContext,
  userId: string | undefined,
  response: PushMutationResponse | undefined,
  failureKind: string,
  queueAction: string,
): void => {
  const error = response?.error;
  logSyncPush(event, {
    ...context,
    user_id: userId ?? null,
    response_received: Boolean(response),
    status: Number(response?.status ?? 0),
    error_code: String(error?.code ?? '').toLowerCase() || null,
    error_json: extractPushErrorJson(error),
    failure_kind: failureKind,
    queue_action: queueAction,
  });
};

export const logPushErrorMessage = (
  message: string,
  userId: string | undefined,
  status: number,
  error?: PushMutationResponse['error'],
): void => {
  const details = {
    user_id: userId ?? null,
    status,
    error_json: extractPushErrorJson(error),
  };
  console.log(`${message} ${JSON.stringify(details)}`);
};
/* eslint-enable no-console */
