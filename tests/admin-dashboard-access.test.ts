import { describe, expect, it, vi } from "vitest";
import { hasComplimentaryAdminAccess } from "../api/_lib/admin-dashboard-access";

const exact = "12345678-abcd-4321-a123-123456789abc";

describe("complimentary admin dashboard grant", () => {
  it("only reads the configured identity, then requires the existing super-admin role", async () => {
    const readRole = vi.fn(async () => "super_admin");
    expect(await hasComplimentaryAdminAccess("aaaaaaaa-abcd-4321-a123-123456789abc", exact, readRole)).toBe(false);
    expect(await hasComplimentaryAdminAccess(exact, undefined, readRole)).toBe(false);
    expect(await hasComplimentaryAdminAccess(exact, "admin", readRole)).toBe(false);
    expect(readRole).not.toHaveBeenCalled();
    expect(await hasComplimentaryAdminAccess(exact, exact, readRole)).toBe(true);
    expect(readRole).toHaveBeenCalledExactlyOnceWith(exact);
  });

  it("denies missing or lower roles and fails closed on lookup errors", async () => {
    for (const role of ["admin", null]) expect(await hasComplimentaryAdminAccess(exact, exact, async () => role)).toBe(false);
    expect(await hasComplimentaryAdminAccess(exact, exact, async () => { throw Error("database unavailable"); })).toBe(false);
  });
});
