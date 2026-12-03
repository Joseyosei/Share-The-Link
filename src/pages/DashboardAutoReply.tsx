import { useState, useEffect, useCallback } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MessageSquare, Plus, Trash2, Edit2, Save, ArrowLeft, Search, FlaskConical } from "lucide-react";
import { InstagramIcon } from "@/components/icons/InstagramIcon";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { TikTokIcon } from "@/components/icons/TikTokIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileSidebar } from "@/components/dashboard/MobileSidebar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  AUTO_REPLY_LIMITS, previewAutoReply, validateAutoReplyDraft,
  type AutoReplyDraft, type AutoReplyMatch, type AutoReplyPlatform, type AutoReplyRule,
} from "@/lib/auto-reply";
import { Link } from "react-router-dom";

type DraftRow = AutoReplyRule & { user_id: string; is_active: boolean };
type DraftInsert = AutoReplyDraft & { user_id: string; is_active: false };
type DraftDatabase = {
  public: {
    Tables: {
      auto_reply_rules: { Row: DraftRow; Insert: DraftInsert; Update: Partial<DraftInsert>; Relationships: [] };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};
const db = supabase as unknown as SupabaseClient<DraftDatabase>;
const draftFields = "id,platform,trigger_keyword,reply_message,include_link,link_url,match_type,created_at";

const PLATFORMS = {
  instagram: { label: "Instagram", icon: InstagramIcon, color: "bg-gradient-to-br from-purple-600 to-pink-500" },
  whatsapp: { label: "WhatsApp", icon: WhatsAppIcon, color: "bg-green-600" },
  tiktok: { label: "TikTok", icon: TikTokIcon, color: "bg-gray-900" },
};
const MATCHES: Record<AutoReplyMatch, string> = { contains: "Contains", exact: "Exact match", starts_with: "Starts with" };
const EMPTY_DRAFT: AutoReplyDraft = {
  platform: "instagram", trigger_keyword: "", reply_message: "", include_link: false, link_url: null, match_type: "contains",
};
const examples: AutoReplyDraft[] = [
  { ...EMPTY_DRAFT, trigger_keyword: "link", reply_message: "Thanks for asking! Here's the link." },
  { ...EMPTY_DRAFT, platform: "whatsapp", trigger_keyword: "price", reply_message: "Thanks for getting in touch! Here are our current prices." },
  { ...EMPTY_DRAFT, platform: "tiktok", trigger_keyword: "tutorial", reply_message: "Here's the full tutorial. Hope it helps!" },
];

function Drafts({ userId }: { userId: string }) {
  const { toast } = useToast();
  const [rules, setRules] = useState<AutoReplyRule[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "schema" | "error">("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [platform, setPlatform] = useState<"all" | AutoReplyPlatform>("all");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<{ id: string | null; draft: AutoReplyDraft } | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteRule, setDeleteRule] = useState<AutoReplyRule | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [test, setTest] = useState("");
  const [testRan, setTestRan] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      setLoadState("loading");
      setRules([]);
      try {
        const { data, error } = await db.from("auto_reply_rules").select(draftFields)
          .eq("user_id", userId).order("created_at", { ascending: false }).abortSignal(abort.signal);
        if (abort.signal.aborted) return;
        if (error || !data) {
          setLoadState(["PGRST205", "42P01"].includes(error?.code || "") ? "schema" : "error");
          return;
        }
        setRules(data);
        setLoadState("ready");
      } catch {
        if (!abort.signal.aborted) setLoadState("error");
      }
    }
    void load();
    return () => abort.abort();
  }, [loadAttempt, userId]);

  const openEditor = useCallback((rule?: AutoReplyRule, draft = EMPTY_DRAFT) => {
    setEditor({ id: rule?.id ?? null, draft: rule ?? draft });
    setProblem(null);
    setTest("");
    setTestRan(false);
  }, []);

  function change<K extends keyof AutoReplyDraft>(field: K, value: AutoReplyDraft[K]) {
    setEditor(previous => previous ? { ...previous, draft: { ...previous.draft, [field]: value } } : null);
    setProblem(null);
    setTestRan(false);
  }

  async function save() {
    if (!editor || busy || loadState !== "ready") return;
    const result = validateAutoReplyDraft(editor.draft);
    if ("error" in result) { setProblem(result.error); return; }
    setBusy(true);
    setProblem(null);
    try {
      const query = db.from("auto_reply_rules");
      const values: DraftInsert = { ...result.draft, user_id: userId, is_active: false };
      const { data, error } = await (editor.id
        ? query.update(values).eq("id", editor.id).eq("user_id", userId)
        : query.insert(values))
        .select(draftFields).single();
      if (error || !data) throw new Error();
      setRules(previous => editor.id
        ? previous.map(rule => rule.id === editor.id ? data : rule)
        : [data, ...previous]);
      toast({ title: "Draft saved", description: "No reply was sent." });
      setEditor(null);
    } catch {
      setProblem("Could not save this draft. Your changes are still here. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleteRule || busy || loadState !== "ready") return;
    setBusy(true);
    setProblem(null);
    try {
      const { data, error } = await db.from("auto_reply_rules").delete()
        .eq("id", deleteRule.id).eq("user_id", userId).select("id").single();
      if (error || !data) throw new Error();
      setRules(previous => previous.filter(rule => rule.id !== data.id));
      setDeleteRule(null);
      toast({ title: "Draft deleted" });
    } catch {
      setProblem("Could not delete this draft. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const match = testRan && editor ? previewAutoReply(editor.draft, test) : null;
  const query = search.trim().toLowerCase();
  const visible = rules.filter(rule => (platform === "all" || rule.platform === platform)
    && (!query || rule.trigger_keyword.toLowerCase().includes(query) || rule.reply_message.toLowerCase().includes(query)));

  return (
    <div className="min-h-screen bg-muted liquid-glass-muted">
      <Sidebar />
      <MobileSidebar />
      <main className="lg:ml-64 px-3 sm:px-6 lg:px-8 pb-8 pt-20 lg:pt-8">
        <div className="max-w-5xl mx-auto">
          <header className="flex flex-wrap items-center gap-3 mb-6">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/dashboard" aria-label="Back to dashboard"><ArrowLeft className="w-5 h-5" /></Link>
            </Button>
            <div className="grow">
              <h1 className="text-2xl sm:text-3xl font-bold">Auto-Reply</h1>
              <p className="text-sm text-muted-foreground">Draft and test keyword replies</p>
            </div>
            <Button disabled={loadState !== "ready"} onClick={() => openEditor()}>
              <Plus className="w-4 h-4 mr-2" /> New draft
            </Button>
          </header>

          <Card className="mb-6">
            <CardContent className="p-4 space-y-3">
              <div>
                <h2 className="font-semibold flex items-center gap-2"><FlaskConical className="w-4 h-4" /> Live replies unavailable</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  You can save drafts and test sample text here. Share The Link does not receive comments or messages from these platforms or send replies to them.
                  Connecting an account to import posts does not enable auto-replies.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(PLATFORMS).map(([key, item]) => <Badge key={key} variant="outline">{item.label}: draft only</Badge>)}
              </div>
            </CardContent>
          </Card>

          {loadState === "loading" && <p role="status">Loading drafts…</p>}
          {(loadState === "schema" || loadState === "error") && (
            <div role="alert" className="rounded-lg border p-4 space-y-3">
              <p>{loadState === "schema" ? "Account draft storage is not set up yet." : "Could not load your drafts."}</p>
              <Button variant="outline" onClick={() => setLoadAttempt(value => value + 1)}>Try again</Button>
            </div>
          )}
          {loadState === "ready" && (
            <>
              <div className="flex flex-wrap gap-3 mb-5 items-center">
                {(["all", "instagram", "whatsapp", "tiktok"] as const).map(key => (
                  <Button key={key} size="sm" variant={platform === key ? "default" : "outline"}
                    aria-pressed={platform === key} onClick={() => setPlatform(key)}>
                    {key === "all" ? "All" : PLATFORMS[key].label}
                  </Button>
                ))}
                <div className="relative grow min-w-32">
                  <Search className="absolute left-3 top-3 w-4 h-4" />
                  <Input aria-label="Search drafts" placeholder="Search drafts…" value={search}
                    onChange={e => setSearch(e.target.value)} className="pl-9" />
                </div>
              </div>
              {visible.length === 0 && <p className="text-sm text-muted-foreground py-4">
                {rules.length ? "No drafts match these filters." : "No drafts saved yet."}
              </p>}
              <div className="space-y-3">
                {visible.map(rule => {
                  const info = PLATFORMS[rule.platform];
                  const Icon = info?.icon ?? MessageSquare;
                  return (
                    <Card key={rule.id}>
                      <CardContent className="p-4 flex flex-wrap items-start gap-3">
                        <div className={`flex h-9 w-9 items-center justify-center rounded-lg text-white ${info?.color ?? "bg-gray-500"}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap gap-2 items-center text-xs">
                            <Badge variant="secondary">Draft</Badge> {info?.label} · {MATCHES[rule.match_type]}
                          </div>
                          <p className="font-semibold break-words">{rule.trigger_keyword}</p>
                          <p className="text-sm break-words whitespace-pre-wrap">{rule.reply_message}</p>
                          {rule.include_link && rule.link_url && <p className="text-sm break-all text-muted-foreground">{rule.link_url}</p>}
                        </div>
                        <Button variant="ghost" size="icon" aria-label={`Edit ${rule.trigger_keyword}`} onClick={() => openEditor(rule)}>
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Delete ${rule.trigger_keyword}`}
                          onClick={() => { setProblem(null); setDeleteRule(rule); }}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
              {rules.length === 0 && (
                <div className="mt-5">
                  <h2 className="text-sm font-semibold mb-3">Start with a template</h2>
                  <div className="flex flex-wrap gap-2">
                    {examples.map(draft => <Button key={draft.platform} variant="outline" onClick={() => openEditor(undefined, draft)}>
                      {PLATFORMS[draft.platform].label}: {draft.trigger_keyword}
                    </Button>)}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <Dialog open={Boolean(editor)} onOpenChange={open => { if (!open && !busy) setEditor(null); }}>
        {editor && (
          <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editor.id ? "Edit draft" : "New auto-reply draft"}</DialogTitle>
              <DialogDescription>Drafts are saved to your account. No social messages will be sent.</DialogDescription>
            </DialogHeader>
            <form onSubmit={e => { e.preventDefault(); void save(); }} className="space-y-4">
              <fieldset disabled={busy} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-sm font-medium">Platform
                    <select value={editor.draft.platform} onChange={e => change("platform", e.target.value as AutoReplyPlatform)}
                      className="mt-1 w-full h-10 rounded-md border border-input bg-background px-2">
                      {Object.entries(PLATFORMS).map(([key, info]) => <option key={key} value={key}>{info.label}</option>)}
                    </select>
                  </label>
                  <label className="text-sm font-medium">Match type
                    <select value={editor.draft.match_type} onChange={e => change("match_type", e.target.value as AutoReplyMatch)}
                      className="mt-1 w-full h-10 rounded-md border border-input bg-background px-2">
                      {Object.entries(MATCHES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </select>
                  </label>
                </div>
                <label className="block text-sm font-medium">Trigger keyword
                  <Input value={editor.draft.trigger_keyword} maxLength={AUTO_REPLY_LIMITS.keyword}
                    onChange={e => change("trigger_keyword", e.target.value)} className="mt-1" />
                </label>
                <label className="block text-sm font-medium">Reply message
                  <Textarea value={editor.draft.reply_message} maxLength={AUTO_REPLY_LIMITS.message}
                    onChange={e => change("reply_message", e.target.value)} className="mt-1" rows={3} />
                </label>
                <div className="flex items-center justify-between text-sm font-medium">
                  <label htmlFor="auto-reply-link-toggle">Include a link</label>
                  <Switch id="auto-reply-link-toggle" checked={editor.draft.include_link}
                    onCheckedChange={checked => change("include_link", checked)} />
                </div>
                {editor.draft.include_link && (
                  <label className="block text-sm font-medium">Link URL
                    <Input value={editor.draft.link_url ?? ""} placeholder="https://example.com" maxLength={AUTO_REPLY_LIMITS.url}
                      onChange={e => change("link_url", e.target.value)} className="mt-1" />
                  </label>
                )}
                <div className="rounded-lg border p-3 space-y-2">
                  <label className="block text-sm font-medium">Sample comment or message
                    <Input value={test} maxLength={AUTO_REPLY_LIMITS.example}
                      onChange={e => { setTest(e.target.value); setTestRan(false); }} className="mt-1" />
                  </label>
                  <Button type="button" size="sm" variant="secondary" disabled={!test.trim()} onClick={() => {
                    const result = validateAutoReplyDraft(editor.draft);
                    setProblem("error" in result ? result.error : null);
                    setTestRan(!("error" in result));
                  }}>Test preview</Button>
                  {testRan && <p role="status" className="text-sm break-words whitespace-pre-wrap">{match ? `Would reply:\n${match}` : "The sample does not match."}</p>}
                </div>
              </fieldset>
              {problem && <p className="text-destructive text-sm" role="alert">{problem}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" disabled={busy} variant="outline" onClick={() => setEditor(null)}>Cancel</Button>
                <Button type="submit" disabled={busy}><Save className="w-4 h-4 mr-2" />{busy ? "Saving…" : "Save draft"}</Button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={Boolean(deleteRule)} onOpenChange={open => { if (!open && !busy) setDeleteRule(null); }}>
        {deleteRule && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete draft?</DialogTitle>
              <DialogDescription>The draft for “{deleteRule.trigger_keyword}” will be removed from your account.</DialogDescription>
            </DialogHeader>
            {problem && <p className="text-destructive text-sm" role="alert">{problem}</p>}
            <div className="flex justify-end gap-2">
              <Button disabled={busy} variant="outline" onClick={() => setDeleteRule(null)}>Cancel</Button>
              <Button disabled={busy} variant="destructive" onClick={remove}>{busy ? "Deleting…" : "Delete draft"}</Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

export default function DashboardAutoReply() {
  const { user } = useAuth();
  return user ? <Drafts key={user.id} userId={user.id} /> : null;
}
