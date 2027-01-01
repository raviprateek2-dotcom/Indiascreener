import { z } from "zod";

export const NotificationRowSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  body: z.string(),
  href: z.string().nullable(),
  is_read: z.boolean(),
  created_at: z.string(),
});
export type NotificationRow = z.infer<typeof NotificationRowSchema>;
const InboxResponseSchema = z.object({
  notifications: z.array(NotificationRowSchema),
});

export type InboxState = {
  status: "loading" | "ready" | "failed" | "stale";
  rows: NotificationRow[] | null;
  error?: string;
};
export function inboxLoading(previous: InboxState): InboxState {
  return { status: "loading", rows: previous.rows };
}
export function inboxResult(
  previous: InboxState,
  result: NotificationRow[] | Error,
): InboxState {
  if (result instanceof Error)
    return {
      status: previous.rows === null ? "failed" : "stale",
      rows: previous.rows,
      error: result.message,
    };
  return { status: "ready", rows: result };
}
export async function fetchInbox(
  token: string,
  request: typeof fetch = fetch,
): Promise<NotificationRow[] | Error> {
  try {
    const response = await request("/api/v1/user/notifications", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok)
      return new Error(`Alert inbox failed to load (HTTP ${response.status}).`);
    const parsed = InboxResponseSchema.safeParse(await response.json());
    return parsed.success
      ? parsed.data.notifications
      : new Error("Alert inbox returned an invalid response.");
  } catch {
    return new Error("Unable to reach alert inbox.");
  }
}
