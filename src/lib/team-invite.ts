const INVITE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isTeamInviteId(value: unknown): value is string {
  return typeof value === "string" && INVITE_ID.test(value);
}

export function teamInvitePath(id: string) {
  return `/team-invite/${encodeURIComponent(id)}`;
}
