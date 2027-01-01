import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { marketingPages } from "../build/marketing-html";

const source = readFileSync(new URL("../src/pages/CareersPage.tsx", import.meta.url), "utf8");
const gate = readFileSync(new URL("../scripts/pause-job-applications.sql", import.meta.url), "utf8");

describe("recruitment closure", () => {
  it("does not offer job openings or collect applicant information", () => {
    expect(source).toContain("No open positions");
    expect(source).toContain("aren't accepting new job applications");
    expect(source).not.toMatch(/<form|<input|<textarea|job_applications|\.insert\(|Apply for Position|Senior Frontend Engineer|Product Designer|Growth Marketing Manager|Customer Success Lead/);
  });
  it("advertises no vacancies in non-JavaScript and search metadata", () => {
    expect(marketingPages["/careers"].heading).toBe("No open positions");
    expect(marketingPages["/careers"].description).toContain("not accepting new job applications");
  });
  it("uses a restrictive policy solely for incoming applications", () => {
    expect(gate).toMatch(/AS RESTRICTIVE\s+FOR INSERT TO anon, authenticated WITH CHECK \(false\)/);
    const executable = gate.replace(/^\s*--.*$/gm, "");
    expect(executable).not.toMatch(/\b(?:DROP|DELETE|TRUNCATE|UPDATE|REVOKE|GRANT)\b/i);
  });
});
