/**
 * Agent runtime for Share The Link.
 *
 * Runtime contracts retained for later audited execution. No live model loop
 * is enabled; safe read-only admin previews use preview.ts.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const supabaseAdmin: SupabaseClient = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  { auth: { persistSession: false, autoRefreshToken: false } }
);

export const AGENT_MODEL = process.env.AGENT_MODEL || "claude-sonnet-5-5";


export type Audience = "creator" | "admin";
export type Trigger = "manual" | "event" | "cron";

export interface RunContext {
  runId: string;
  workflow: string;
  audience: Audience;
  userId: string | null;       // creator the run is for, or admin who triggered it
  subjectId: string | null;    // e.g. stream id
  input: Record<string, unknown>;
  output: Record<string, unknown>; // tools may write structured results here
}

export interface AgentTool {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
  /** If true the call is queued in agent_actions for a human to approve. */
  needsApproval?: boolean;
  run: (args: any, ctx: RunContext) => Promise<unknown>;
}

export interface Workflow {
  id: string;
  title: string;
  audience: Audience;
  description: string;
  /** Runs without the LLM (e.g. janitor). If present, `tools/system` are ignored. */
  deterministic?: (ctx: RunContext) => Promise<{ summary: string }>;
  system?: (ctx: RunContext) => string;
  kickoff?: (ctx: RunContext) => string;
  tools?: AgentTool[];
  /** Called when the LLM is unavailable (no API key), so the product still works. */
  fallback?: (ctx: RunContext) => Promise<{ summary: string }>;
  /** Included in the daily cron. */
  scheduled?: boolean;
}

/** Direct execution is deliberately unavailable until provider, schema,
 * approval-bound tools and creator ownership checks are independently tested.
 * Keep the exported entry point for existing internal call sites. */
export async function runWorkflow(_wf: Workflow,
  _opts: { userId:string|null; subjectId?:string|null; trigger:Trigger; input?:Record<string,unknown> }):Promise<never>{
  throw Error("Live agent execution is paused; no workflow was run.");
}

export async function isAdmin(userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin.from("admin_users").select("role").eq("user_id", userId).maybeSingle();
  return data?.role === "super_admin";
}
