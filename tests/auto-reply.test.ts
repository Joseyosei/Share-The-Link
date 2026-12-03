import { describe, expect, it } from "vitest";
import { previewAutoReply, validateAutoReplyDraft, type AutoReplyDraft } from "../src/lib/auto-reply";

const draft: AutoReplyDraft = {
  platform: "instagram", trigger_keyword: " Link ", reply_message: " Thanks! ", match_type: "contains",
  include_link: true, link_url: " https://example.com/workshop ",
};

describe("auto-reply drafts", () => {
  it("sanitizes persisted draft fields and drops read-only fields", () => {
    const saved = { ...draft, id: "existing", created_at: "yesterday", is_active: true, user_id: "old-owner" };
    expect(validateAutoReplyDraft(saved)).toEqual({
      draft: { ...draft, trigger_keyword: "link", reply_message: "Thanks!", link_url: "https://example.com/workshop" },
    });
    expect(validateAutoReplyDraft({ ...draft, include_link: false })).toMatchObject({ draft: { link_url: null } });
  });

  it.each(["", "data:text/plain,Hi", "example.com", "https://login:secret@example.com", "https://exa mple.com"])(
    "rejects invalid reply link %j", link => {
      expect(validateAutoReplyDraft({ ...draft, link_url: link })).toHaveProperty("error");
    },
  );

  it("requires a bounded keyword and reply", () => {
    expect(validateAutoReplyDraft({ ...draft, trigger_keyword: " " })).toHaveProperty("error");
    expect(validateAutoReplyDraft({ ...draft, reply_message: "a".repeat(1001) })).toHaveProperty("error");
  });

  it("previews contains, starts-with and exact matches without posting", () => {
    const answer = "Thanks!\nhttps://example.com/workshop";
    expect(previewAutoReply(draft, "Can I get the ＬＩＮＫ?")).toBe(answer);
    expect(previewAutoReply({ ...draft, match_type: "starts_with" }, "  LINK please ")).toBe(answer);
    expect(previewAutoReply({ ...draft, match_type: "starts_with" }, "the link please")).toBeNull();
    expect(previewAutoReply({ ...draft, match_type: "exact" }, " LINK ")).toBe(answer);
    expect(previewAutoReply({ ...draft, match_type: "exact" }, "the link")).toBeNull();
    expect(previewAutoReply(draft, "   ")).toBeNull();
  });
});
