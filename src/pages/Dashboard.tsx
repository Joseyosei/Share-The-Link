import { NewYearGreeting } from "@/components/NewYearGreeting";
import { PlanUsage } from "@/components/dashboard/PlanUsage";
import { trackFounderEvent } from "@/lib/track-founder-event";
import { useState, useEffect } from "react";
import { Link2, MousePointerClick, ToggleRight, Plus, Radio, Wand2, Store, Copy, Palette, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CreatorOnboarding } from "@/components/dashboard/CreatorOnboarding";
import { SignupTemplateReview } from "@/components/dashboard/SignupTemplateReview";
import { pendingSignupTemplate } from "@/lib/signup-template";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { MobileSidebar } from "@/components/dashboard/MobileSidebar";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { LinkCard } from "@/components/dashboard/LinkCard";
import { AddLinkModal } from "@/components/dashboard/AddLinkModal";
import { EditLinkModal } from "@/components/dashboard/EditLinkModal";
import { ThemedProfilePreview } from "@/components/dashboard/ThemedProfilePreview";
import { useToast } from "@/hooks/use-toast";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useLinks } from "@/hooks/useLinks";
import { useAppearanceSettings } from "@/hooks/useAppearanceSettings";
import { useSubscription } from "@/hooks/useSubscription";
import { QRCodeWidget } from "@/components/dashboard/QRCodeWidget";
import { themes } from "@/pages/DashboardAppearance";
import { Link } from "react-router-dom";

const Dashboard = () => {
  useEffect(() => { void trackFounderEvent("dashboard_opened"); }, []);
  const { toast } = useToast();
  const { profile, loading: profileLoading } = useUserProfile();
  const { 
    links, 
    loading: linksLoading, 
    stats, 
    addLink, 
    updateLink,
    deleteLink, 
    toggleLink 
  } = useLinks();
  const { settings: appearanceSettings, loading: appearanceLoading, error: appearanceError, refetch: refetchAppearance } = useAppearanceSettings();
  const { user } = useAuth();
  const pendingTemplate = pendingSignupTemplate(user?.user_metadata);
  const { subscription, loading: subscriptionLoading } = useSubscription();
  
  // Look up the user's selected theme
  const userTheme = themes.find((t) => t.id === appearanceSettings?.theme) || themes[0];
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<{ id: string; title: string; url: string; type: string; schedule_start?: string | null; schedule_end?: string | null; link_group?: string | null } | null>(null);

  const handleToggle = async (id: string) => {
    try {
      await toggleLink(id);
    } catch (error) {
      console.error("Error toggling link:", error);
      toast({
        title: "Error",
        description: "Failed to toggle link status.",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (id: string) => {
    const link = links.find(l => l.id === id);
    if (link) {
      setEditingLink({
        id: link.id,
        title: link.title,
        url: link.url,
        type: link.type || "standard",
        schedule_start: (link as any).schedule_start,
        schedule_end: (link as any).schedule_end,
        link_group: (link as any).link_group,
      });
    }
  };

  // Compute existing groups for the modals
  const existingGroups = [...new Set(links.map((l: any) => l.link_group).filter(Boolean))] as string[];

  const handleUpdateLink = async (id: string, updates: { title: string; url: string; type: string; schedule_start?: string | null; schedule_end?: string | null; link_group?: string | null }) => {
    try {
      // Only send fields that exist in the database schema
      const { title, url, type } = updates;
      await updateLink(id, { title, url, type });
      toast({
        title: "Link updated!",
        description: "Your link has been updated successfully.",
      });
      setEditingLink(null);
    } catch (error) {
      console.error("Error updating link:", error);
      toast({
        title: "Error",
        description: "Failed to update link. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteLink(id);
      toast({
        title: "Link deleted",
        description: "The link has been removed from your profile.",
      });
    } catch (error) {
      console.error("Error deleting link:", error);
      toast({
        title: "Error",
        description: "Failed to delete link. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleAddLink = async (newLink: { title: string; url: string; type: string }) => {
    try {
      await addLink({
        title: newLink.title,
        url: newLink.url,
        type: newLink.type,
      });
      toast({
        title: "Link added!",
        description: "Your new link is now live on your profile.",
      });
    } catch (error) {
      console.error("Error adding link:", error);
      toast({
        title: "Error",
        description: "Failed to add link. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Get display name from profile
  const displayName = profile?.full_name || profile?.username || "there";
  const firstName = displayName.split(" ")[0];
  const username = profile?.username || "user";
  const bio = profile?.bio || "Entrepreneur & Creator";
  const avatarUrl = profile?.avatar_url || "";
  const socialLinks = (profile?.social_links as Record<string, string>) || {};

  const loading = profileLoading || linksLoading;

  const profilePath = profile?.username ? `/${encodeURIComponent(profile.username)}` : null;
  const copyProfile = async () => {
    if (!profilePath) return false;
    try {
      await navigator.clipboard.writeText(new URL(profilePath, window.location.origin).href);
      toast({ title: "Profile link copied" });
      return true;
    } catch {
      toast({ title: "Unable to copy", description: "Open your profile and copy the address from your browser.", variant: "destructive" });
      return false;
    }
  };

  // Transform links for ProfilePreview
  const previewLinks = links.map(link => ({
    id: link.id,
    title: link.title,
    url: link.url,
    isActive: link.is_active ?? true,
  }));

  return (
    <div className="min-h-screen bg-muted liquid-glass-muted overflow-x-hidden">
      <Sidebar />
      <MobileSidebar />

      <main className="lg:ml-64 px-4 sm:px-6 lg:px-8 pb-10 pt-24 lg:pt-8">
        <div className="max-w-6xl mx-auto">
          <NewYearGreeting fullMessage />
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div className="min-w-0">
              {loading ? (
                <>
                  <div className="h-8 w-48 sm:w-64 bg-muted-foreground/20 rounded animate-pulse mb-2" />
                  <div className="h-5 w-56 sm:w-80 bg-muted-foreground/10 rounded animate-pulse" />
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-1">
                    <h1 className="text-2xl sm:text-3xl font-bold text-foreground truncate">
                      Welcome back, {firstName}!
                    </h1>
                    {(subscription?.subscribed || subscription?.complimentary) && (
                      <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs border-0 px-2.5 py-1 flex-shrink-0">
                        {subscription.complimentary ? "Pro & Business access" : (subscription.tier.toUpperCase() + " Plan")}
                      </Badge>
                    )}
                  </div>
                  <p className="text-muted-foreground text-sm sm:text-base">
                    Build your page, grow your audience and start selling.
                  </p>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {profilePath && <>
                <Button variant="outline" onClick={() => { void copyProfile(); }}><Copy className="w-4 h-4 mr-2" /> Copy link</Button>
                <Button asChild className="gradient-button text-primary-foreground"><a href={profilePath} target="_blank" rel="noopener noreferrer">View profile</a></Button>
              </>}
              {!subscriptionLoading && !subscription.subscribed && !subscription.complimentary && <Button variant="outline" asChild><Link to="/pricing">Compare plans</Link></Button>}
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-8">
              {/* Stats */}
              <div className="grid sm:grid-cols-3 gap-4">
                <StatsCard
                  icon={Link2}
                  label="Total Links"
                  value={stats.totalLinks}
                />
                <StatsCard
                  icon={MousePointerClick}
                  label="Total Clicks"
                  value={stats.totalClicks}
                />
                <StatsCard
                  icon={ToggleRight}
                  label="Active Links"
                  value={stats.activeLinks}
                />
              </div>

              {!loading && profile && user?.id === profile.user_id && pendingTemplate && !appearanceLoading && !appearanceError && !appearanceSettings && <SignupTemplateReview key={"signup-template:"+profile.user_id+":"+pendingTemplate} userId={profile.user_id} templateId={pendingTemplate} onApplied={palette=>{toast({title:"Starter palette applied",description:palette+" is now saved on your profile."});void refetchAppearance();}} onExisting={()=>{toast({title:"Existing appearance kept",description:"No appearance settings were changed."});void refetchAppearance();}}/>}
              {!loading && profile && <CreatorOnboarding key={"onboarding:"+profile.user_id} userId={profile.user_id} profileReady={Boolean(profile.full_name?.trim() && profile.avatar_url?.trim())} hasPage={Boolean(profilePath)} activeLinks={stats.activeLinks} totalLinks={stats.totalLinks} isFree={!subscriptionLoading && !subscription.subscribed && !subscription.complimentary} onAdd={()=>setIsAddModalOpen(true)} onCopy={copyProfile}/>}
              {!loading && profile && <PlanUsage key={"usage:"+profile.user_id}/>}
              <section aria-label="Creator workspace" className="space-y-3">
                <h2 className="text-xl font-semibold">Grow your business</h2>
                <div className="grid sm:grid-cols-3 gap-3">
                  {[
                    { icon: Store, title: "My shop", description: "Manage your listings", href: "/connect" },
                    { icon: Palette, title: "Design your page", description: "Make your brand stand out", href: "/dashboard/appearance" },
                    { icon: Palette, title: "Build your website", description: "Professional layouts and storefronts", href: "/dashboard/website" },
                    { icon: Wand2, title: "STL AI Assistant", description: "Create content and grow your business", href: "/dashboard/stl-bot" },
                    { icon: BarChart3, title: "Analytics", description: "Understand your audience", href: "/analytics" },
                  ].map(item => <Link key={item.href} to={item.href} className="rounded-xl border bg-card p-4 hover:border-primary transition-colors">
                    <item.icon className="w-5 h-5 text-primary mb-3" /><h3 className="font-semibold text-sm">{item.title}</h3><p className="text-xs text-muted-foreground mt-1">{item.description}</p>
                  </Link>)}
                </div>
              </section>

              {/* Existing creator tools */}
              <div className="grid sm:grid-cols-2 gap-4">
                <Link to="/streaming">
                  <Card className="bg-gradient-to-br from-destructive/10 to-destructive/5 border-destructive/20 hover:shadow-lg transition-all cursor-pointer h-full">
                    <CardContent className="p-5">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-destructive/20 flex items-center justify-center shrink-0">
                          <Radio className="w-6 h-6 text-destructive" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-bold">Live Streaming</h3>
                            <Badge className="bg-destructive text-destructive-foreground text-[10px]">NEW</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Stream live to your audience and earn tips with 90/10 split
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
                <Link to="/ai-builder">
                  <Card className="bg-gradient-to-br from-primary/10 to-accent/5 border-primary/20 hover:shadow-lg transition-all cursor-pointer h-full">
                    <CardContent className="p-5">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                          <Wand2 className="w-6 h-6 text-primary" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-bold">AI Page Builder</h3>
                            <Badge className="bg-primary/20 text-primary text-[10px]">NEW</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Draft a website layout with your AI assistant
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </div>

              {/* Links Section */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-foreground">Your Links</h2>
                  <Button
                    onClick={() => setIsAddModalOpen(true)}
                    className="gradient-button text-primary-foreground hover:opacity-90"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Link
                  </Button>
                </div>

                {loading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="bg-card rounded-2xl p-4 shadow-lg animate-pulse">
                        <div className="h-6 bg-muted-foreground/20 rounded w-1/3 mb-2" />
                        <div className="h-4 bg-muted-foreground/10 rounded w-1/2" />
                      </div>
                    ))}
                  </div>
                ) : links.length > 0 ? (
                  <div className="space-y-3">
                    {links.map((link) => (
                      <LinkCard
                        key={link.id}
                        id={link.id}
                        title={link.title}
                        url={link.url}
                        clicks={link.clicks || 0}
                        isActive={link.is_active ?? true}
                        scheduleStart={(link as any).schedule_start}
                        scheduleEnd={(link as any).schedule_end}
                        linkGroup={(link as any).link_group}
                        onToggle={handleToggle}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="bg-card rounded-2xl p-12 text-center shadow-lg">
                    <div className="w-16 h-16 rounded-full bg-muted mx-auto mb-4 flex items-center justify-center">
                      <Link2 className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      No links yet
                    </h3>
                    <p className="text-muted-foreground mb-6">
                      Create your first link to get started
                    </p>
                    <Button
                      onClick={() => setIsAddModalOpen(true)}
                      className="gradient-button text-primary-foreground hover:opacity-90"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Link
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Preview Sidebar - reflects the user's selected theme */}
            <div className="hidden lg:block">
              {profilePath && <div className="sticky top-8 space-y-6">
              <ThemedProfilePreview
                username={username}
                fullName={displayName}
                bio={bio}
                avatarUrl={avatarUrl}
                theme={userTheme}
                links={previewLinks}
                socialLinks={socialLinks}
              />
              <QRCodeWidget username={username} size="medium" />
              </div>}
            </div>
          </div>
        </div>
      </main>

      {/* Add Link Modal */}
      <AddLinkModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAdd={handleAddLink}
        existingGroups={existingGroups}
      />

      {/* Edit Link Modal */}
      <EditLinkModal
        isOpen={!!editingLink}
        onClose={() => setEditingLink(null)}
        onSave={handleUpdateLink}
        link={editingLink}
        existingGroups={existingGroups}
      />


    </div>
  );
};

export default Dashboard;
