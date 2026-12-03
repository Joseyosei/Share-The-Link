import { describe, expect, it } from "vitest";
import { formatChapter, parseChapterLines, safeHttps, workshopCalendar, workshopPath, type WorkshopSnapshot } from "../src/lib/workshops";

const event: WorkshopSnapshot = {
  id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",title:"Workshops; signups, and reminders",description:"Notes\nBEGIN:VEVENT",
  host:null,hostName:null,phase:"scheduled",room:null,replayUrl:null,actionLabel:null,actionUrl:null,chapters:[],
  scheduledAt:"2026-12-17T19:00:00+03:00",durationMinutes:45,
};
describe("workshop links and calendar", () => {
  it("keeps one link for every workshop phase and emits an explicit timezone-safe reminder", () => {
    const ics = workshopCalendar(event,"https://sharethelink.app",new Date("2026-12-03T10:00:00Z"));
    expect(ics).toContain("DTSTART:20261217T160000Z\r\nDTEND:20261217T164500Z");
    expect(ics).toContain("TRIGGER:-PT15M");
    expect(ics.replace(/\r\n /g,"")).toContain("https://sharethelink.app"+workshopPath(event.id));
    expect(ics.split("BEGIN:VEVENT")).toHaveLength(3);
    expect(ics.split("\r\n").filter(x=>x==="BEGIN:VEVENT")).toHaveLength(1);
    expect(ics).toContain("Workshops\\; signups\\, and reminders");
    const long = workshopCalendar({...event,title:"🎙".repeat(100)},"https://sharethelink.app");
    expect(long.split("\r\n").every(line=>new TextEncoder().encode(line).length<=75)).toBe(true);
  });
  it("accepts only credential-free HTTPS actions", () => {
    expect(safeHttps("https://example.com/book")).toBe("https://example.com/book");
    for (const unsafe of ["https://alice:secret@example.com","javascript:alert(1)","http://example.com","/relative"]) {
      expect(safeHttps(unsafe)).toBeNull();
    }
  });
  it("parses sorted chapters and refuses invalid or duplicated times", () => {
    expect(parseChapterLines("5:30 Questions\n\n0:00 Welcome")).toEqual([{title:"Welcome",seconds:0},{title:"Questions",seconds:330}]);
    expect(formatChapter(333)).toBe("5:33");
    expect(()=>parseChapterLines("10:60 Never")).toThrow();
    expect(()=>parseChapterLines("0:00 Welcome\n0:00 Questions")).toThrow();
  });
});
