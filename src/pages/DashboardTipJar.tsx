import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Heart, DollarSign, Settings, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileSidebar } from "@/components/dashboard/MobileSidebar";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { authFetch } from "@/lib/auth-fetch";
import { DEFAULT_TIP_AMOUNTS, formatTipMoney, parseSuggestedTips, tipCurrency } from "@/lib/tip-jar";

interface TipRecord {
  id: string;
  amount_cents: number;
  currency: string;
  tipper_name: string | null;
  message: string | null;
  created_at: string;
}

const DashboardTipJar = () => {
  const { toast } = useToast();
  const [isEnabled, setIsEnabled] = useState(false);
  const [customMessage, setCustomMessage] = useState("Support my work!");
  const [suggestedAmounts, setSuggestedAmounts] = useState("3,5,10,25");
  const [currency, setCurrency] = useState<string>("GBP");
  const [tips, setTips] = useState<TipRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"checking" | "off" | "setup" | "test" | "error">("checking");

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setSettingsError("");
    setHistoryError("");
    setPaymentStatus("checking");
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) throw new Error("Sign in again to manage your tip jar.");

      const [settings, readiness] = await Promise.all([
        supabase.from("tip_settings").select("is_enabled,custom_message,suggested_amounts,currency").eq("user_id", user.id).maybeSingle(),
        authFetch("/api/create-connected-account", {
          method: "POST",
          body: JSON.stringify({ action: "profile-tip-status" }),
        }).then(async (response) => {
          const data = await response.json().catch(() => null);
          if (response.ok && data?.testMode === true) return data.ready === true ? "test" : data.setupRequired === true ? "setup" : "error";
          return data?.code === "TIP_CHECKOUT_OFF" ? "off" : "error";
        }).catch(() => "error" as const),
      ]);

      setPaymentStatus(readiness);
      if (settings.error) {
        setSettingsError("Your settings couldn’t be loaded. Retry before making changes.");
      } else if (settings.data) {
        setIsEnabled(settings.data.is_enabled === true);
        setCustomMessage(settings.data.custom_message ?? "Support my work!");
        setSuggestedAmounts((settings.data.suggested_amounts ?? DEFAULT_TIP_AMOUNTS).join(","));
        setCurrency(tipCurrency(settings.data.currency) ? settings.data.currency : "GBP");
      }

      // Keep test and real history separate even if the account configuration changes.
      const testHistory = readiness === "test" || readiness === "setup";
      const history = await supabase
        .from("tips")
        .select("id,amount_cents,currency,tipper_name,message,created_at")
        .eq("creator_id", user.id)
        .eq("is_test", testHistory)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(50);
      if (history.error) setHistoryError("Tip history couldn’t be loaded.");
      else setTips((history.data || []) as TipRecord[]);
    } catch {
      setSettingsError("Tip Jar could not load. Check your connection and sign-in, then retry.");
      setHistoryError("Tip history couldn’t be loaded.");
      setPaymentStatus("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchSettings(); }, [fetchSettings]);

  const handleSave = async () => {
    const amounts = parseSuggestedTips(suggestedAmounts);
    if (!amounts || !tipCurrency(currency)) {
      toast({ title: "Check your tip settings", description: "Enter one to eight whole-number amounts from 1 to 1,000, separated by commas.", variant: "destructive" });
      return;
    }
    if (loading || settingsError || saving) return;
    setSaving(true);
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("auth");

      const { error } = await supabase.from("tip_settings").upsert({
        user_id: user.id,
        is_enabled: isEnabled,
        custom_message: customMessage.trim(),
        suggested_amounts: amounts,
        currency,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

      if (error) throw error;
      setSuggestedAmounts(amounts.join(","));
      toast({ title: "Settings saved", description: paymentStatus === "test" ? "Your test tip jar settings were updated." : "Your settings were saved. This does not turn on payments." });
    } catch {
      toast({ title: "Couldn’t save Tip Jar settings", description: "Your changes weren’t saved. Check your connection and sign-in, then retry.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const totals = new Map<string, number>();
  for (const tip of tips) {
    const currencyCode = tip.currency || "Unknown currency";
    totals.set(currencyCode, (totals.get(currencyCode) || 0) + tip.amount_cents);
  }
  const historyVerified = !loading && !historyError;

  return (
    <div className="min-h-screen bg-muted liquid-glass-muted overflow-x-hidden">
      <Sidebar />
      <MobileSidebar />

      <main className="lg:ml-64 px-4 sm:px-6 lg:px-8 pb-8 pt-20 lg:pt-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-3">
                <Heart className="w-7 h-7 text-pink-500" />
                Tip Jar
              </h1>
              <p className="text-muted-foreground text-sm mt-1">
                Let your audience support your work directly from your profile.
              </p>
            </div>
            <Button onClick={handleSave} disabled={loading || !!settingsError || saving}>
              {saving ? "Saving..." : "Save Settings"}
            </Button>
          </div>

          {settingsError && (
            <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border p-3 text-sm">
              {settingsError}
              <Button size="sm" variant="outline" onClick={fetchSettings}>Retry</Button>
            </div>
          )}
          <div role="status" className="mb-4 rounded-xl border p-3 text-sm">
            {paymentStatus === "checking" && "Checking Tip Jar payment setup…"}
            {paymentStatus === "off" && "Tip payments are not enabled here. Saving your preferences won’t activate payments."}
            {paymentStatus === "error" && <>Couldn’t verify payment setup. <button className="underline" type="button" onClick={fetchSettings}>Retry</button></>}
            {paymentStatus === "test" && "Stripe test checkout is ready. No live payments can be accepted here."}
            {paymentStatus === "setup" && <>Finish connecting a Stripe test account in <Link className="underline" to="/connect">Payments</Link> to try checkout.</>}
          </div>

          <div className="grid lg:grid-cols-2 gap-8">
            {/* Settings */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Settings className="w-4 h-4" />
                    Configuration
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">Enable Tip Jar</p>
                      <p className="text-xs text-muted-foreground">Show the tip jar when payments are available</p>
                    </div>
                    <Switch checked={isEnabled} onCheckedChange={setIsEnabled} aria-label="Enable Tip Jar" />
                  </div>

                  <div>
                    <label htmlFor="tip-message" className="text-sm font-medium block mb-1">Custom Message</label>
                    <input
                      type="text"
                      id="tip-message"
                      maxLength={160}
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="Support my work!"
                    />
                  </div>

                  <div>
                    <label htmlFor="tip-amounts" className="text-sm font-medium block mb-1">Suggested Amounts (comma-separated)</label>
                    <input
                      type="text"
                      id="tip-amounts"
                      value={suggestedAmounts}
                      onChange={(e) => setSuggestedAmounts(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="3,5,10,25"
                    />
                  </div>

                  <div>
                    <label htmlFor="tip-currency" className="text-sm font-medium block mb-1">Currency</label>
                    <select
                      id="tip-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="GBP">GBP (£)</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Tips & Stats */}
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardContent className="pt-6">
                    <DollarSign className="w-5 h-5 text-green-500 mb-2" />
                    <p className="text-lg font-bold">{historyVerified ? (totals.size ? [...totals].map(([code, total]) => formatTipMoney(total, code)).join(" · ") : formatTipMoney(0, currency)) : "—"}</p>
                    <p className="text-xs text-muted-foreground">Recent confirmed tips, before Stripe fees</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <TrendingUp className="w-5 h-5 text-primary mb-2" />
                    <p className="text-2xl font-bold">{historyVerified ? tips.length : "—"}</p>
                    <p className="text-xs text-muted-foreground">Recent confirmed count (up to 50)</p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{paymentStatus === "test" || paymentStatus === "setup" ? "Recent Test Tips" : "Recent Tips"}</CardTitle>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <p className="text-sm text-muted-foreground" role="status">Loading tip history…</p>
                  ) : historyError ? (
                    <p className="text-sm text-muted-foreground" role="alert">{historyError} <button type="button" onClick={fetchSettings} className="underline">Retry</button></p>
                  ) : tips.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No confirmed tips to show.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {tips.slice(0, 10).map((tip) => (
                        <div key={tip.id} className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                          <div>
                            <p className="text-sm font-medium">{tip.tipper_name || "Anonymous"}</p>
                            {tip.message && (
                              <p className="text-xs text-muted-foreground truncate max-w-[200px]">{tip.message}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-green-600">
                              {formatTipMoney(tip.amount_cents, tip.currency || "Unknown currency")}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {new Date(tip.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default DashboardTipJar;
