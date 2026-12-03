export type Chapter = { title: string; seconds: number };
export type WorkshopPhase = "scheduled" | "live" | "ended" | "replay";
export type Signal = "rsvp" | "live_play" | "replay_play" | "action_click";
export interface WorkshopSnapshot {
  id: string; title: string; description: string | null; scheduledAt: string; durationMinutes: number;
  host: string | null; hostName: string | null; phase: WorkshopPhase; room: string | null; replayUrl: string | null;
  chapters: Chapter[]; actionLabel: string | null; actionUrl: string | null;
}
export const workshopPath = (id: string) => "/workshop/" + encodeURIComponent(id);
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function safeHttps(value: string | null | undefined) {
  if (!value || value.length > 1024) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
export function formatChapter(seconds: number) {
  const m = Math.floor(seconds / 60), s = String(seconds % 60).padStart(2, "0");
  return m + ":" + s;
}
export function parseChapterLines(value: string): Chapter[] {
  const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length > 20) throw new Error("Add no more than 20 chapters.");
  const chapters = lines.map(line => {
    const match = /^(\d{1,3}):([0-5]\d)\s+(.{1,100})$/u.exec(line);
    if (!match) throw new Error("Use minutes:seconds then a title, for example 5:30 Questions.");
    return { seconds: Number(match[1]) * 60 + Number(match[2]), title: match[3] };
  }).sort((a, b) => a.seconds - b.seconds);
  if (chapters.some((c, i) => i > 0 && c.seconds === chapters[i - 1].seconds)) throw new Error("Give each chapter a different time.");
  return chapters;
}
const escapeCalendar = (text: string) => text.replace(/\\/g, "\\\\").replace(/\r\n|\n|\r/g, "\\n").replace(/[;,]/g, "\\$&");
const dateValue = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
function foldLine(line: string) {
  let result = "", bytes = 0;
  const encoder = new TextEncoder();
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (bytes + length > 75) { result += "\r\n "; bytes = 1; }
    result += char;
    bytes += length;
  }
  return result;
}
export function workshopCalendar(workshop: WorkshopSnapshot, origin: string, now = new Date()) {
  const start = new Date(workshop.scheduledAt);
  const end = new Date(start.getTime() + workshop.durationMinutes * 60_000);
  const url = new URL(workshopPath(workshop.id), origin).href;
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Share The Link//Workshops//EN", "BEGIN:VEVENT",
    "UID:" + workshop.id + "@sharethelink.app", "DTSTAMP:" + dateValue(now),
    "DTSTART:" + dateValue(start), "DTEND:" + dateValue(end),
    "SUMMARY:" + escapeCalendar(workshop.title), "DESCRIPTION:" + escapeCalendar([workshop.description, url].filter(Boolean).join("\n")),
    "URL:" + url, "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:Workshop starts soon",
    "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
  ].map(foldLine).join("\r\n");
}
