import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { isTeamInviteId } from "@/lib/team-invite";

const AcceptTeamInvite = () => {
  const { inviteId } = useParams();
  const { isLoaded, isSignedIn } = useAuth();
  const [state, setState] = useState<"ready" | "loading" | "accepted" | "wrong-account" | "unverified" | "error">("ready");
  const valid = isTeamInviteId(inviteId);
  const next = `?teamInvite=${valid ? inviteId : ""}`;

  const accept = async () => {
    if (!valid || state === "loading") return;
    setState("loading");
    try {
      const { data, error } = await supabase.rpc("accept_creator_team_invite", { p_invite_id: inviteId });
      if (error) setState("error");
      else if (data === "accepted") setState("accepted");
      else if (data === "email_not_verified") setState("unverified");
      else if (data === "not_available") setState("wrong-account");
      else setState("error");
    } catch {
      setState("error");
    }
  };

  return (
    <main className="min-h-screen bg-muted px-6 py-16">
      <div className="mx-auto max-w-lg space-y-5">
        <Link to="/" className="inline-block"><Logo /></Link>
        <Card>
          <CardHeader><CardTitle>{state === "accepted" ? "Invitation accepted" : "Team invitation"}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {!valid ? (
              <p role="alert">This invitation link is invalid. Ask the sender for a new link.</p>
            ) : !isLoaded ? (
              <p role="status">Checking your sign-in…</p>
            ) : !isSignedIn ? (
              <>
                <p>Sign in or create an account with the email address the invitation was sent to.</p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild><Link to={`/login${next}`}>Sign in</Link></Button>
                  <Button asChild variant="outline"><Link to={`/signup${next}`}>Create an account</Link></Button>
                </div>
              </>
            ) : state === "accepted" ? (
              <>
                <p>The team owner can now see that you accepted. This does not grant access to the owner’s dashboard or content yet.</p>
                <Button asChild><Link to="/dashboard">Open my dashboard</Link></Button>
              </>
            ) : (
              <>
                <p>Accept only if you were expecting this invitation. Use the same email address the sender invited.</p>
                {state === "wrong-account" && <p role="alert">This invitation does not match your account, has expired, or was withdrawn. Check the email address you signed in with or ask the sender for a new link.</p>}
                {state === "unverified" && <p role="alert">Verify your account email first, then reopen this link.</p>}
                {state === "error" && <p role="alert">We couldn’t check this invitation right now. Try again later.</p>}
                <Button onClick={accept} disabled={state === "loading"}>
                  {state === "loading" ? "Accepting…" : "Accept invitation"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
};

export default AcceptTeamInvite;
