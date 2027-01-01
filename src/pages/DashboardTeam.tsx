import { useEffect, useState } from "react";
import { Users, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileSidebar } from "@/components/dashboard/MobileSidebar";
import { supabase } from "@/integrations/supabase/client";

interface TeamMember {
  id: string;
  member_email: string;
  role: string;
  status: string;
}

export default function DashboardTeam() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(false);
    setMembers([]);
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw Error("Not signed in");
        const { data, error } = await supabase.from("team_members")
          .select("id,member_email,role,status").eq("owner_id", user.id);
        if (error) throw error;
        if (current) setMembers((data || []) as TeamMember[]);
      } catch {
        if (current) setError(true);
      } finally {
        if (current) setLoading(false);
      }
    })();
    return () => { current = false; };
  }, [retry]);

  return (
    <div className="min-h-screen bg-muted liquid-glass-muted overflow-x-hidden">
      <Sidebar /><MobileSidebar />
      <main className="lg:ml-64 px-4 sm:px-6 lg:px-8 pb-8 pt-20 lg:pt-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <header className="flex flex-wrap justify-between items-center gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-3"><Users className="w-7 h-7 text-primary" /> Team</h1>
              <p className="text-muted-foreground text-sm">Collaboration preview</p>
            </div>
            <Button disabled>Invite member (unavailable)</Button>
          </header>
          <Card><CardContent className="p-5 space-y-2">
            <p role="status" className="font-semibold">Invitations and role permissions are not available at the moment.</p>
            <p className="text-sm text-muted-foreground">Saved invitation records are not proof of dashboard access. Existing records remain unchanged; new invitations and role changes are paused until verified account permissions are available.</p>
          </CardContent></Card>
          <Card>
            <CardHeader><CardTitle>Existing invitation records</CardTitle></CardHeader>
            <CardContent>
              {loading ? <p role="status">Loading records…</p> : error ? <div><p role="alert">Invitation records could not be loaded.</p><Button variant="outline" onClick={() => setRetry(n => n + 1)} className="mt-3">Retry</Button></div> : !members.length ? <p className="text-muted-foreground">No invitation records found.</p> : <ul className="space-y-3">
                {members.map(member => <li key={member.id} className="border rounded-xl p-3 flex flex-wrap items-center gap-3">
                  <Mail className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
                  <span className="font-medium break-all">{member.member_email}</span>
                  <span className="text-xs text-muted-foreground">Requested role: {member.role} · Saved status: {member.status}</span>
                </li>)}
              </ul>}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
