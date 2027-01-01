import { useState, useEffect } from "react";
import { TipJarTestPanel,showTipTestPanel } from "@/components/dashboard/TipJarTestPanel";
import { Heart, DollarSign, Settings, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileSidebar } from "@/components/dashboard/MobileSidebar";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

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
  const [currency, setCurrency] = useState("GBP");
  const [tips, setTips] = useState<TipRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [configError, setConfigError] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: settings, error: settingsError } = await supabase
        .from("tip_settings")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (settingsError) setConfigError(true);
      if (settings) {
        setIsEnabled(settings.is_enabled || false);
        setCustomMessage(settings.custom_message || "Support my work!");
        setSuggestedAmounts((settings.suggested_amounts || [3, 5, 10, 25]).join(","));
        setCurrency(settings.currency || "GBP");
      }

      const { data: tipsData, error: tipsError } = await supabase
        .from("tips")
        .select("*")
        .eq("creator_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (tipsError) throw tipsError;
      setTips((tipsData || []) as TipRecord[]);
    } catch (err) {
      setLoadError(true);
      setConfigError(true);
      console.error("Tip records unavailable", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (configError || loading || saving) return;
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const inputs = suggestedAmounts.split(",").map(a => a.trim());
      if (inputs.length < 1 || inputs.length > 4 || inputs.some(a => !/^\d{1,4}$/.test(a) || Number(a) < 1)) throw Error("Enter 1–4 positive whole-number amounts.");
      const amounts = inputs.map(Number);
      if (!["GBP","USD","EUR"].includes(currency)) throw Error("Unsupported currency.");

      const payload = {
        user_id: user.id,
        is_enabled: isEnabled,
        custom_message: customMessage,
        suggested_amounts: amounts,
        currency,
        updated_at: new Date().toISOString(),
      };

      // Try update first (existing row)
      const { data: existing, error: lookupError } = await supabase
        .from("tip_settings")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (lookupError) throw lookupError;

      let result;
      if (existing) {
        result = await supabase.from("tip_settings").update(payload).eq("user_id", user.id).select("id").maybeSingle();
      } else {
        result = await supabase.from("tip_settings").insert(payload).select("id").single();
      }

      if (result.error || !result.data?.id) throw result.error || Error("No saved configuration was returned.");
      toast({ title: "Configuration saved", description: "Tip collection remains unavailable." });
    } catch (err: any) {
      console.error("Tip jar save error:", err);
      const msg = err?.message?.includes("does not exist")
        ? "Tip settings are not configured. Contact support."
        : err?.message || "Failed to save settings";
      toast({ title: "Error", description: msg, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const totals = new Map<string, number>();
  for (const tip of tips) totals.set(tip.currency, (totals.get(tip.currency) || 0) + tip.amount_cents);
  const formatRecordedTip = (amount: number, code: string) => `${code} ${(amount / 100).toFixed(2)}`;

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
                Prepare your tip jar settings while payment collection is unavailable.
              </p>
            </div>
            <Button onClick={handleSave} disabled={saving || configError || loading}>
              {saving ? "Saving..." : "Save configuration"}
            </Button>
          </div>

          {showTipTestPanel() && <TipJarTestPanel />}
          {configError && <p role="alert" className="text-sm text-destructive mb-4">Tip configuration could not be loaded. Saving is disabled until it can be loaded.</p>}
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
                      <p className="text-sm font-medium">Show Tip Jar notice</p>
                      <p className="text-xs text-muted-foreground">Show your message and payment unavailable notice on your public profile</p>
                    </div>
                    <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
                  </div>

                  <div>
                    <label className="text-sm font-medium block mb-1">Custom Message</label>
                    <input
                      type="text"
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="Support my work!"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium block mb-1">Suggested Amounts (comma-separated)</label>
                    <input
                      type="text"
                      value={suggestedAmounts}
                      onChange={(e) => setSuggestedAmounts(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border-2 border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="3,5,10,25"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium block mb-1">Currency</label>
                    <select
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
                    <p className="text-2xl font-bold">{loading || loadError ? "Unavailable" : totals.size ? [...totals].map(([code, amount]) => formatRecordedTip(amount, code)).join(" · ") : "No records"}</p>
                    <p className="text-xs text-muted-foreground">Recent recorded amounts (not confirmed payouts)</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <TrendingUp className="w-5 h-5 text-primary mb-2" />
                    <p className="text-2xl font-bold">{loading || loadError ? "—" : tips.length}</p>
                    <p className="text-xs text-muted-foreground">Records loaded (up to 50)</p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Recent Tips</CardTitle>
                </CardHeader>
                <CardContent>
                  {loadError ? <p role="alert" className="text-sm text-destructive">Unable to load tip records.</p> : tips.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No recent records loaded. Tip payments are currently unavailable.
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
                              {formatRecordedTip(tip.amount_cents, tip.currency)}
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
