import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

// Keep the preview-only table isolated until the shared generated types are
// regenerated against a schema containing the migration.
type ConnectorDb = { public: {
  Tables: { ai_connector_profiles: {
    Row: { user_id: string }
    Insert: { user_id: string }
    Update: never
    Relationships: []
  } }
  Views: Record<never, never>
  Functions: Record<never, never>
} };
const connectorDb = supabase as unknown as SupabaseClient<ConnectorDb>;

export function AiConnectorCard() {
  const { toast } = useToast();
  const [account, setAccount] = useState<{ id: string; shared: boolean } | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [pending, setPending] = useState(false);
  const endpoint = `${window.location.origin}/api/mcp`;

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error();
      const { data, error } = await connectorDb.from("ai_connector_profiles")
        .select("user_id").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      if (active) setAccount({ id: user.id, shared: Boolean(data) });
    }
    void load().catch(() => { if (active) setUnavailable(true); });
    return () => { active = false; };
  }, []);

  async function toggleSharing() {
    if (!account || pending) return;
    setPending(true);
    try {
      const table = connectorDb.from("ai_connector_profiles");
      const { error } = await (account.shared
        ? table.delete().eq("user_id", account.id)
        : table.insert({ user_id: account.id }));
      if (error) throw error;
      setAccount({ ...account, shared: !account.shared });
    } catch {
      toast({ title: "Sharing preference could not be saved", description: "No change was confirmed. Refresh and retry.", variant: "destructive" });
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mb-6">
      <CardContent className="space-y-4 pt-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Bot aria-hidden="true" className="size-5 text-primary" /> ChatGPT and Claude
        </h2>
        <p className="text-sm text-muted-foreground">
          Let people who know your exact handle find your public name, bio and up to 20 public links.
          The connector cannot access private data or edit your profile. Turning sharing off stops future lookups;
          it cannot remove information already returned to a chat.
        </p>
        <p className="text-sm" role="status">
          {unavailable ? "Sharing status is unavailable. Refresh to try again." : !account
            ? "Checking sharing status…" : account.shared ? "Public connector sharing is on." : "Public connector sharing is off."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={account?.shared ? "outline" : "default"} disabled={!account || pending} onClick={toggleSharing}>
            {pending ? "Saving…" : account?.shared ? "Turn off sharing" : "Share my public profile"}
          </Button>
          <Button type="button" variant="secondary" onClick={async () => {
            try {
              await navigator.clipboard.writeText(endpoint);
              toast({ title: "Connector URL copied" });
            } catch {
              toast({ title: "Could not copy the URL", description: "Select and copy the URL in the setup instructions.", variant: "destructive" });
            }
          }}>Copy connector URL</Button>
        </div>
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">Connect ChatGPT or Claude</summary>
          <p className="mt-2 break-all"><code>{endpoint}</code></p>
          <p className="mt-2"><a className="underline" href="https://chatgpt.com/plugins" target="_blank" rel="noreferrer">ChatGPT Plugins</a>: Add custom MCP server.</p>
          <p className="mt-1"><a className="underline" href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">Claude Connectors</a>: Add a custom web connector. No sign-in is required for either connector.</p>
        </details>
      </CardContent>
    </Card>
  );
}
