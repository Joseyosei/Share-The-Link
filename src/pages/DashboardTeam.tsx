import { useCallback, useEffect, useState } from "react";
import { Copy, Mail, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileSidebar } from "@/components/dashboard/MobileSidebar";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/auth-fetch";
import { teamInvitePath } from "@/lib/team-invite";

const ROLES = ["admin", "editor", "viewer"] as const;
type TeamRole = (typeof ROLES)[number];

interface TeamMember {
  id: string;
  member_email: string;
  role: TeamRole;
  status: string;
  invited_at: string;
  email_queued_at: string | null;
}

const TEAM_COLUMNS = "id, member_email, role, status, invited_at, email_queued_at";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isExpired = (member: TeamMember) => Date.now() - new Date(member.invited_at).getTime() > 30 * 24 * 60 * 60 * 1000;
const labelRole = (role: TeamRole) => role.charAt(0).toUpperCase() + role.slice(1);

const DashboardTeam = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<TeamRole>("editor");
  const [saving, setSaving] = useState(false);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [copyUrl, setCopyUrl] = useState("");

  const ownerId = user?.id;
  const fetchMembers = useCallback(async () => {
    if (!ownerId) return;
    setLoading(true);
    setLoadError("");
    try {
      const { data, error } = await supabase.from("creator_team_members")
        .select(TEAM_COLUMNS).eq("owner_id", ownerId).order("invited_at", { ascending: false });
      if (error) {
        setLoadError(error.code === "PGRST205" || error.code === "42P01"
          ? "Team invitations aren’t set up on this deployment yet."
          : "Couldn’t load your team. Try again.");
      } else if (!Array.isArray(data)) {
        setLoadError("Couldn’t verify your team. Try again.");
      } else {
        setMembers(data as TeamMember[]);
      }
    } catch {
      setLoadError("Couldn’t load your team. Try again.");
    } finally {
      setLoading(false);
    }
  }, [ownerId]);

  useEffect(() => { void fetchMembers(); }, [fetchMembers]);

  const sendEmail = async (member: TeamMember) => {
    setBusyIds((prev) => [...prev, member.id]);
    try {
      const response = await authFetch("/api/send-team-invite", {
        method: "POST", body: JSON.stringify({ inviteId: member.id }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.emailQueued !== true) {
        toast({
          title: "Email not confirmed",
          description: result?.code === "EMAIL_UNAVAILABLE"
            ? "Email is unavailable. Copy the invitation link to share it directly."
            : "The invitation is saved. Copy its link or wait a minute and retry.",
          variant: "destructive",
        });
        return;
      }
      setMembers((prev) => prev.map((row) => row.id === member.id
        ? { ...row, email_queued_at: new Date().toISOString() } : row));
      toast({ title: "Invitation email queued", description: "The email service accepted it. Inbox delivery isn’t confirmed." });
    } catch {
      toast({ title: "Email not confirmed", description: "The invitation is saved. Copy its link or retry.", variant: "destructive" });
    } finally {
      setBusyIds((prev) => prev.filter((id) => id !== member.id));
    }
  };

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ownerId || saving) return;
    const email = inviteEmail.trim().toLowerCase();
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      toast({ title: "Enter a valid email address", variant: "destructive" });
      return;
    }
    if (email === user.email?.toLowerCase()) {
      toast({ title: "You already own this team", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const { data, error } = await supabase.from("creator_team_members")
        .insert({ owner_id: ownerId, member_email: email, role: inviteRole }).select(TEAM_COLUMNS).single();
      if (error || !data) {
        toast({
          title: error?.code === "23505" ? "Already invited" : "Invitation couldn’t be saved",
          description: error?.code === "23505" ? "Find the existing invitation below to copy its link or retry the email." : "Refresh the team list before trying again.",
          variant: "destructive",
        });
        return;
      }
      const member = data as TeamMember;
      setMembers((prev) => [member, ...prev]);
      setInviteEmail("");
      setShowInvite(false);
      await sendEmail(member);
    } catch {
      toast({ title: "Invitation couldn’t be confirmed", description: "Refresh the team list before trying again.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const changeMember = async (id: string, role?: TeamRole) => {
    if (!ownerId || busyIds.includes(id)) return;
    setBusyIds((prev) => [...prev, id]);
    try {
      const table = supabase.from("creator_team_members");
      const query = role === undefined ? table.delete() : table.update({ role });
      const { data, error } = await query.eq("id", id).eq("owner_id", ownerId).select("id").maybeSingle();
      if (error || !data) throw Error("No member changed");
      setMembers((prev) => role === undefined ? prev.filter((row) => row.id !== id)
        : prev.map((row) => row.id === id ? { ...row, role } : row));
      setCopyUrl("");
      toast({ title: role === undefined ? "Team entry removed" : "Role label updated" });
    } catch {
      toast({ title: role === undefined ? "Couldn’t remove this team entry" : "Couldn’t update the role", variant: "destructive" });
    } finally {
      setBusyIds((prev) => prev.filter((busyId) => busyId !== id));
    }
  };

  const copyInvite = async (id: string) => {
    const url = new URL(teamInvitePath(id), window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Invitation link copied" });
    } catch {
      setCopyUrl(url);
    }
  };

  return (
    <div className="min-h-screen bg-muted liquid-glass-muted overflow-x-hidden">
      <Sidebar />
      <MobileSidebar />
      <main className="lg:ml-64 px-4 sm:px-6 lg:px-8 pb-8 pt-20 lg:pt-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-3"><Users className="w-7 h-7 text-primary" /> Team</h1>
              <p className="text-muted-foreground text-sm mt-1">Invite people and track who accepts. Role labels don’t grant shared dashboard access yet.</p>
            </div>
            <Button onClick={() => setShowInvite(!showInvite)} disabled={loading || !!loadError || !ownerId} className="gap-2">
              <Plus className="w-4 h-4" /> Invite Member
            </Button>
          </div>

          {showInvite && !loadError && (
            <Card className="mb-8">
              <CardHeader><CardTitle className="text-base">Invite a Team Member</CardTitle></CardHeader>
              <CardContent>
                <form className="space-y-4" onSubmit={handleInvite}>
                  <div>
                    <label htmlFor="invite-email" className="text-sm font-medium block mb-1">Email address</label>
                    <input id="invite-email" type="email" required maxLength={254} value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="teammate@example.com" className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm" />
                  </div>
                  <div>
                    <label htmlFor="invite-role" className="text-sm font-medium block mb-1">Role label</label>
                    <select id="invite-role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as TeamRole)}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                      {ROLES.map((role) => <option key={role} value={role}>{labelRole(role)}</option>)}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Send Invite"}</Button>
                    <Button type="button" variant="outline" onClick={() => setShowInvite(false)}>Cancel</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {copyUrl && <Card className="mb-4"><CardContent className="pt-4">
            <label htmlFor="team-copy-url" className="text-sm font-medium">Copy this invitation link to share with the recipient</label>
            <input id="team-copy-url" readOnly value={copyUrl} onFocus={(e) => e.target.select()} className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          </CardContent></Card>}

          {loading ? <p role="status">Loading team…</p> : loadError ? (
            <Card><CardContent className="space-y-3 pt-6">
              <p role="alert">{loadError}</p>
              <Button variant="outline" onClick={fetchMembers}>Retry</Button>
            </CardContent></Card>
          ) : members.length === 0 ? (
            <Card><CardContent className="py-12 text-center">
              <p className="text-muted-foreground text-sm">No team members or invitations yet.</p>
            </CardContent></Card>
          ) : (
            <div className="space-y-3">
              {members.map((member) => {
                const busy = busyIds.includes(member.id);
                const expired = member.status === "pending" && isExpired(member);
                const canContact = member.status === "pending" && !expired;
                return (
                  <Card key={member.id}>
                    <CardContent className="py-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{member.member_email}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground">
                            <Badge variant="secondary">{expired ? "Expired" : member.status === "accepted" ? "Accepted" : member.status === "declined" ? "Declined" : "Pending"}</Badge>
                            {canContact && <span>{member.email_queued_at ? "Email queued" : "Email not confirmed"}</span>}
                          </div>
                          {expired && <p className="mt-1 text-xs text-muted-foreground">Remove this entry to create a fresh invitation.</p>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select aria-label={`Role label for ${member.member_email}`} disabled={busy} value={member.role}
                            onChange={(e) => changeMember(member.id, e.target.value as TeamRole)} className="rounded-lg border border-border bg-background px-2 py-1 text-xs">
                            {ROLES.map((role) => <option key={role} value={role}>{labelRole(role)}</option>)}
                          </select>
                          {canContact && <>
                            <Button size="sm" variant="outline" onClick={() => copyInvite(member.id)}><Copy className="mr-1 h-3 w-3" /> Copy link</Button>
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => sendEmail(member)}><Mail className="mr-1 h-3 w-3" />{member.email_queued_at ? "Resend email" : "Retry email"}</Button>
                          </>}
                          <Button size="icon" variant="ghost" disabled={busy} aria-label={`Remove ${member.member_email}`}
                            onClick={() => changeMember(member.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default DashboardTeam;
