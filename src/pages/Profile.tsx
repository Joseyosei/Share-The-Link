import { BusinessProfile } from "@/components/profile/BusinessProfile";
import { businessLayoutVariant, isBusinessLayout, isScrollLayout, usesBentoLinks } from "@/lib/profile-layouts";
import { isCardLayoutMode, orderCards, type CardPlacement } from "@/lib/profile-card-layout";
import { publicCardLayout } from "@/lib/profile-card-layout-api";
import "@/components/profile/profile-card-layout.css";
import "@/components/profile/profile-layouts.css";
import { isImageWallpaper, businessAppearance, businessPageIsDark, businessProfileSocials, businessPublicEmail } from "@/lib/business-profile-palette";
import { collectSocialMedia } from "@/lib/social-media";
import { SocialMediaGallery } from "@/components/profile/SocialMediaGallery";
import { useParams, Link } from "react-router-dom";
import { User, Share2, ExternalLink, Loader2, Github, Globe, Linkedin, Music, ChevronLeft, ChevronRight, QrCode, Calendar, Video, ArrowRight, ChevronDown, ShoppingBag, Image as ImageIcon, Eye, MapPin, ClipboardList } from "lucide-react";
import { XIcon } from "@/components/icons/XIcon";
import { InstagramIcon } from "@/components/icons/InstagramIcon";
import { YouTubeIcon } from "@/components/icons/YouTubeIcon";
import { QRCodeSVG } from "qrcode.react";
import { Logo } from "@/components/Logo";
import { useState, useEffect, useCallback, useMemo, type CSSProperties, type ReactNode } from "react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { EmailCollector } from "@/components/profile/EmailCollector";
import { TipJar } from "@/components/profile/TipJar";
import { TestimonialsWidget } from "@/components/profile/TestimonialsWidget";
import { CountdownTimer } from "@/components/profile/CountdownTimer";
import { themes } from "@/pages/DashboardAppearance";
import { BookingWidget } from "@/components/BookingWidget";
import { ProfileVideoAsk } from "@/components/ProfileVideoAsk";
import { ProfileMusicPlayer } from "@/components/profile/ProfileMusicPlayer";
import { LocalTimeDisplay } from "@/components/profile/LocalTimeDisplay";
import { VerifiedBadge } from "@/components/profile/VerifiedBadge";
import { FeaturedCarousel } from "@/components/profile/FeaturedCarousel";
import { BentoGrid } from "@/components/profile/BentoGrid";
import { SectionDivider } from "@/components/profile/SectionDivider";

// In single-scroll layouts, defer secondary widgets until the visitor opens
// them. This avoids eager booking/review requests and preserves explicit actions.
function ProfileScrollDetails({ index, label, surface, children }: { index: number; label: string; surface: string; children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  return <details id={`profile-section-${index}`} tabIndex={-1} onToggle={event => setOpened(event.currentTarget.open)}
    className={`stl-scroll-section rounded-2xl border ${surface} backdrop-blur-xl`}>
    <summary className="cursor-pointer px-6 py-4 font-semibold">{label}</summary>
    {opened && children}
  </details>;
}

// ── Embedded media helpers ───────────────────────────────────────────
const getYouTubeId = (url: string) => {
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
};

const getSpotifyEmbed = (url: string) => {
  // Matches open.spotify.com/track/ID, /album/ID, /playlist/ID
  const match = url.match(/open\.spotify\.com\/(track|album|playlist)\/([a-zA-Z0-9]+)/);
  if (match) return { type: match[1], id: match[2] };
  return null;
};

const YouTubePreview = ({ videoId }: { videoId: string }) => {
  const [playing, setPlaying] = useState(false);

  if (playing) {
    return (
      <div className="w-full aspect-video rounded-lg overflow-hidden mt-1.5 mb-1">
        <iframe
          src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`}
          width="100%"
          height="100%"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          style={{ border: 0 }}
          title="YouTube video"
        />
      </div>
    );
  }

  return (
    <div
      className="w-full aspect-video rounded-lg overflow-hidden mt-1.5 mb-1 relative cursor-pointer group/yt"
      onClick={(e) => { e.stopPropagation(); setPlaying(true); }}
    >
      <img
        src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`}
        alt="YouTube thumbnail"
        className="w-full h-full object-cover"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover/yt:bg-black/40 transition-colors">
        <div className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center shadow-lg group-hover/yt:scale-110 transition-transform">
          <svg viewBox="0 0 24 24" fill="white" className="w-5 h-5 ml-0.5">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
      </div>
    </div>
  );
};

const MediaPreview = ({ url }: { url: string }) => {
  const ytId = getYouTubeId(url);
  if (ytId) {
    return <YouTubePreview videoId={ytId} />;
  }

  const spotify = getSpotifyEmbed(url);
  if (spotify) {
    return (
      <div className="w-full rounded-lg overflow-hidden mt-1.5 mb-1" style={{ height: "80px" }}>
        <iframe
          src={`https://open.spotify.com/embed/${spotify.type}/${spotify.id}?utm_source=generator&theme=0`}
          width="100%"
          height="80"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          style={{ border: 0, borderRadius: "8px" }}
          title="Spotify embed"
        />
      </div>
    );
  }

  return null;
};

const hasMediaPreview = (url: string) => !!(getYouTubeId(url) || getSpotifyEmbed(url));

// ── Animation class map ──────────────────────────────────────────────
const animationClassMap: Record<string, string> = {
  pulse: "stl-link-pulse",
  shake: "stl-link-shake",
  bounce: "stl-link-bounce",
  glow: "stl-link-glow",
  "slide-in": "stl-link-slide-in",
};

// ── Favicon helper ──────────────────────────────────────────────────
const getFaviconUrl = (url: string) => {
  try {
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
  } catch {
    return null;
  }
};

// ── Link Button component ───────────────────────────────────────────
interface LinkButtonProps {
  link: { id: string; title: string; url: string; link_type: string; animation?: string; thumbnail_url?: string | null; countdown_end?: string | null; countdown_label?: string | null };
  onClick: (id: string, url: string) => void;
  btnClass: string;
  btnInlineStyle: React.CSSProperties;
  btnTextColor: string;
  btnTextInlineStyle: React.CSSProperties;
  fontStyle: React.CSSProperties;
  globalAnimation?: string;
}

const LinkButton = ({ link, onClick, btnClass, btnInlineStyle, btnTextColor, btnTextInlineStyle, fontStyle, globalAnimation = "none" }: LinkButtonProps) => {
  const showMedia = hasMediaPreview(link.url);
  const effectiveAnim = link.animation && link.animation !== "none" ? link.animation : globalAnimation;
  const animClass = animationClassMap[effectiveAnim] || "";
  const faviconUrl = getFaviconUrl(link.url);
  const hasThumbnail = !!link.thumbnail_url;

  return (
    <button
      key={link.id}
      onClick={() => onClick(link.id, link.url)}
      className={`w-full text-left p-4 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl ${btnClass} ${animClass}`}
      style={{ ...btnInlineStyle, ...fontStyle }}
    >
      {hasThumbnail && (
        <div className="w-full aspect-[2/1] rounded-lg overflow-hidden mb-3">
          <img
            src={link.thumbnail_url!}
            alt={link.title}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        </div>
      )}
      <div className="flex items-center gap-3">
        {faviconUrl && !hasThumbnail && (
          <img
            src={faviconUrl}
            alt=""
            className="w-8 h-8 rounded-lg flex-shrink-0 bg-white/10"
            loading="lazy"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
        )}
        <div className="flex-1 min-w-0">
          <span className={`font-semibold block truncate ${btnTextColor}`} style={btnTextInlineStyle}>{link.title}</span>
          {link.link_type === "product" && <span className="text-xs text-accent font-medium">Product</span>}
          {link.link_type === "video" && <span className="text-xs text-destructive font-medium">Video</span>}
          {!link.link_type && (
            <span className={`text-xs opacity-50 truncate block ${btnTextColor}`} style={btnTextInlineStyle}>
              {(() => { try { return new URL(link.url).hostname; } catch { return ""; } })()}
            </span>
          )}
        </div>
        <ExternalLink className={`w-5 h-5 opacity-70 flex-shrink-0 ${btnTextColor}`} style={btnTextInlineStyle} />
      </div>
      {showMedia && <MediaPreview url={link.url} />}
      {link.countdown_end && new Date(link.countdown_end) > new Date() && (
        <CountdownTimer
          endDate={link.countdown_end}
          label={link.countdown_label || undefined}
          textColor={btnTextColor}
        />
      )}
    </button>
  );
};

// ── Link Group (collapsible) ────────────────────────────────────────
interface LinkGroupProps {
  groupName: string;
  links: { id: string; title: string; url: string; link_type: string; animation?: string; section_color?: string | null; section_icon?: string | null }[];
  onLinkClick: (id: string, url: string) => void;
  btnClass: string;
  btnInlineStyle: React.CSSProperties;
  btnTextColor: string;
  btnTextInlineStyle: React.CSSProperties;
  fontStyle: React.CSSProperties;
  textColor: string;
  globalAnimation?: string;
  showDivider?: boolean;
  dividerStyle?: "gradient" | "bold" | "dotted";
}

const LinkGroup = ({ groupName, links, onLinkClick, btnClass, btnInlineStyle, btnTextColor, btnTextInlineStyle, fontStyle, textColor, globalAnimation, showDivider, dividerStyle }: LinkGroupProps) => {
  const [isOpen, setIsOpen] = useState(true);
  const firstLink = links[0];
  const sectionColor = firstLink?.section_color || null;
  const sectionIcon = firstLink?.section_icon || null;

  return (
    <div className="space-y-2">
      {showDivider ? (
        <SectionDivider
          label={groupName}
          color={sectionColor}
          icon={sectionIcon}
          style={dividerStyle}
          textColor={textColor}
          fontStyle={fontStyle}
        />
      ) : (
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`flex items-center gap-2 text-sm font-semibold ${textColor} opacity-70 hover:opacity-100 transition-opacity w-full`}
          style={fontStyle}
        >
          <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "" : "-rotate-90"}`} />
          {groupName}
          <span className="text-xs opacity-50">({links.length})</span>
        </button>
      )}
      {isOpen && (
        <div className="space-y-2 pl-1">
          {links.map((link) => (
            <LinkButton
              key={link.id}
              link={link}
              onClick={onLinkClick}
              btnClass={btnClass}
              btnInlineStyle={btnInlineStyle}
              btnTextColor={btnTextColor}
              btnTextInlineStyle={btnTextInlineStyle}
              fontStyle={fontStyle}
              globalAnimation={globalAnimation}
            />
          ))}
        </div>
      )}
    </div>
  );
};

interface ProductData {
  id: string;
  name: string;
  description: string | null;
  price_cents: number;
  image_url: string | null;
  category: string;
  external_url: string | null;
}

interface BookingServicePreview {
  id: string;
  title: string;
  type: string;
  duration: number;
  price: number;
}

interface SocialLinks {
  twitter?: string;
  instagram?: string;
  youtube?: string;
  github?: string;
  linkedin?: string;
  website?: string;
  tiktok?: string;
  business_contact_email?: string;
}

interface ProfileData {
  username: string;
  full_name: string;
  bio: string;
  avatar_url: string;
  social_links?: SocialLinks;
}

interface LinkData {
  id: string;
  title: string;
  url: string;
  link_type: string;
  link_position: number;
  schedule_start?: string | null;
  schedule_end?: string | null;
  link_group?: string | null;
  thumbnail_url?: string | null;
  animation?: string;
  section_color?: string | null;
  section_icon?: string | null;
  bento_size?: string;
  is_featured?: boolean;
  countdown_end?: string | null;
  countdown_label?: string | null;
}

const ProfilePage = ({ username }: { username?: string }) => {
  const { toast } = useToast();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [links, setLinks] = useState<LinkData[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [profileUnavailable, setProfileUnavailable] = useState(false);
  const [linksUnavailable, setLinksUnavailable] = useState(false);
  const [themeId, setThemeId] = useState<string>("air");
  const [customAppearance, setCustomAppearance] = useState<{
    wallpaperType?: string;
    backgroundGradient?: string;
    backgroundColor?: string;
    backgroundAnimation?: string;
    fontFamily?: string;
    titleColor?: string;
    bioColor?: string;
    buttonStyle?: string;
    buttonColor?: string;
    backgroundImage?: string;
  }>({});
  const [creatorId, setCreatorId] = useState<string | null>(null);
  const [hasBookingServices, setHasBookingServices] = useState(false);
  const [bookingServicesPreview, setBookingServicesPreview] = useState<BookingServicePreview[]>([]);
  const [products, setProducts] = useState<ProductData[]>([]);
  const [introVideoUrl, setIntroVideoUrl] = useState<string | null>(null);
  const [spotifyTrackUrl, setSpotifyTrackUrl] = useState<string | null>(null);
  const [viewerTheme, setViewerTheme] = useState<"original" | "light" | "dark">("original");
  const [tipSettings, setTipSettings] = useState<{ is_enabled: boolean; suggested_amounts: number[]; custom_message: string; currency: string } | null>(null);
  const [creatorTimezone, setCreatorTimezone] = useState<string | null>(null);
  const [profileViews, setProfileViews] = useState<number | null>(null);
  const [creatorLocation, setCreatorLocation] = useState<string | null>(null);

  // ── New feature state ──
  const [layoutMode, setLayoutMode] = useState<string>("list");
  const [cardPlacements, setCardPlacements] = useState<CardPlacement[]>([]);
  const [linkAnimation, setLinkAnimation] = useState<string>("none");
  const [verifiedBadge, setVerifiedBadge] = useState(false);
  const [showMemberSince, setShowMemberSince] = useState(false);
  const [showFollowerCount, setShowFollowerCount] = useState(false);
  const [sectionDividersEnabled, setSectionDividersEnabled] = useState(false);
  const [sectionDividerStyle, setSectionDividerStyle] = useState<"gradient" | "bold" | "dotted">("gradient");
  const [featuredLinkIds, setFeaturedLinkIds] = useState<string[]>([]);
  const [profileCreatedAt, setProfileCreatedAt] = useState<string | null>(null);
  const [subscriberCount, setSubscriberCount] = useState<number | null>(null);
  const [publishedForms, setPublishedForms] = useState<{ id: string; title: string; description: string | null; category: string }[]>([]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!username) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      let coreLoaded = false;
      let arrangement: Promise<CardPlacement[]> = Promise.resolve([]);
      try {
        // Fetch all profile page data in one RPC call (bypasses RLS for public access)
        const { data: pageData, error: pageError } = await supabase
          .rpc('get_profile_page_data', { lookup_username: username });

        // Fallback to original RPC if new one doesn't exist yet
        if (pageError && ["PGRST202", "42883"].includes(pageError.code)) {
          const { data: profileData, error: profileError } = await supabase
            .rpc('get_public_profile', { lookup_username: username });
          if (profileError || !profileData || profileData.length === 0) {
            if (profileError) setProfileUnavailable(true);
            else setNotFound(true);
            setLoading(false);
            return;
          }
          setProfile(profileData[0] as ProfileData);
        } else if (pageError) {
          console.error('Profile fetch error:', pageError);
          setProfileUnavailable(true);
          setLoading(false);
          return;
        } else if (!pageData || pageData.length === 0) {
          setNotFound(true);
          setLoading(false);
          return;
        } else {
          const row = pageData[0] as any;
          setProfile({
            username: row.username,
            full_name: row.full_name,
            bio: row.bio,
            avatar_url: row.avatar_url,
            social_links: row.social_links,
          } as ProfileData);

          // Set appearance from the same RPC result
          if (row.theme) setThemeId(row.theme);
          setCustomAppearance({
            wallpaperType: row.background_type || undefined,
            backgroundGradient: row.background_gradient || undefined,
            backgroundColor: row.background_color || undefined,
            backgroundAnimation: row.background_animation || undefined,
            fontFamily: row.font_family || undefined,
            titleColor: row.title_color || undefined,
            bioColor: row.bio_color || undefined,
            buttonStyle: row.button_style || undefined,
            buttonColor: row.button_color || undefined,
            backgroundImage: row.background_image || undefined,
          });

          // Extract new feature settings from RPC result
          setLayoutMode(row.layout_mode || "list");
          if (isCardLayoutMode(row.layout_mode)) arrangement = publicCardLayout(username, row.layout_mode);
          if (row.link_animation) setLinkAnimation(row.link_animation);
          if (row.verified_badge) setVerifiedBadge(row.verified_badge);
          if (row.show_member_since) setShowMemberSince(row.show_member_since);
          if (row.show_follower_count) setShowFollowerCount(row.show_follower_count);
          if (row.section_dividers_enabled) setSectionDividersEnabled(row.section_dividers_enabled);
          if (row.section_divider_style) setSectionDividerStyle(row.section_divider_style);
          if (row.featured_link_ids) setFeaturedLinkIds(row.featured_link_ids || []);
          if (row.profile_created_at) setProfileCreatedAt(row.profile_created_at);

          // Extract intro video URL and timezone from social_links
          const sl = row.social_links as Record<string, string> | null;
          if (sl && typeof sl === "object") {
            if (sl.intro_video_url) setIntroVideoUrl(sl.intro_video_url);
            if (sl.spotify_track_url) setSpotifyTrackUrl(sl.spotify_track_url);
            if (sl.timezone) setCreatorTimezone(sl.timezone);
            if (sl.location) setCreatorLocation(sl.location);
          }

          // Store creator ID for booking widget
          setCreatorId(row.user_id);
        }

        // Fetch links using RPC function
        const { data: linksData, error: linksError } = await supabase
          .rpc('get_public_links', { lookup_username: username });

        if (linksError) {
          console.error('Links fetch error:', linksError);
          setLinksUnavailable(true);
        } else {
          setLinks((linksData || []) as LinkData[]);
        }

        // Only matching, opt-in layouts fetch a layout arrangement. Missing schema falls back to default.
        setCardPlacements(await arrangement);
        // Optional widgets and analytics never block rendering the public profile.
        coreLoaded = true;
        setLoading(false);

        // Fetch booking services via RPC (bypasses RLS)
        const { data: bookingSvcs } = await supabase
          .rpc('get_public_booking_services', { lookup_username: username });
        setHasBookingServices(!!(bookingSvcs && bookingSvcs.length > 0));
        setBookingServicesPreview((bookingSvcs || []) as BookingServicePreview[]);

        // Fetch products via RPC (bypasses RLS)
        const { data: productsData } = await supabase
          .rpc('get_public_products', { lookup_username: username });
        setProducts((productsData || []) as ProductData[]);

        // Fetch tip jar settings
        try {
          const { data: tipData } = await supabase
            .rpc('get_tip_settings', { lookup_username: username });
          if (tipData && tipData.length > 0) {
            setTipSettings(tipData[0] as any);
          }
        } catch {} // RPC may not exist yet

        // Fetch subscriber count for follower display
        try {
          const { count } = await supabase
            .from("subscribers")
            .select("*", { count: "exact", head: true })
            .eq("creator_id", pageData?.[0]?.user_id)
            .eq("is_active", true);
          if (count !== null) setSubscriberCount(count);
        } catch {} // table may not exist

        // Fetch profile view count
        try {
          const { data: viewData } = await supabase
            .rpc('get_profile_views_count' as any, { lookup_username: username });
          if (viewData && typeof viewData === 'number') {
            setProfileViews(viewData);
          } else if (Array.isArray(viewData) && viewData.length > 0) {
            setProfileViews(viewData[0]?.count || viewData[0]?.views || null);
          }
        } catch {} // RPC may not exist

        // Fetch published forms
        const resolvedUserId = pageData?.[0]?.user_id;
        if (resolvedUserId) {
          try {
            const { data: formsData } = await supabase
              .from("forms")
              .select("id, title, description, category")
              .eq("user_id", resolvedUserId)
              .eq("status", "published")
              .eq("is_active", true)
              .order("created_at", { ascending: false });
            if (formsData && formsData.length > 0) {
              setPublishedForms(formsData);
            }
          } catch {} // table may not exist
        }

        // Track profile view using user_id from page data
        if (resolvedUserId) {
          try {
            const visitorId = localStorage.getItem("stl_visitor_id") ||
              `v_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
            if (!localStorage.getItem("stl_visitor_id")) {
              localStorage.setItem("stl_visitor_id", visitorId);
            }
            fetch("/api/track-event", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event_type: "profile_view",
                user_id: resolvedUserId,
                visitor_id: visitorId,
                referrer: document.referrer || null,
              }),
            }).catch(() => {}); // fire and forget
          } catch {}
        }
      } catch (err) {
        console.error('Unexpected error:', err);
        setProfileUnavailable(current => current || !coreLoaded);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [username]);

  // Filter links by schedule (hide links outside their schedule window)
  // NOTE: must be defined before the SEO useEffect which references it
  const visibleLinks = useMemo(() => {
    const now = new Date();
    return links.filter((link) => {
      if (link.schedule_start && new Date(link.schedule_start) > now) return false;
      if (link.schedule_end && new Date(link.schedule_end) < now) return false;
      return true;
    });
  }, [links]);

  const arrangedLinks = useMemo(() => isCardLayoutMode(layoutMode) && cardPlacements.length ? orderCards(visibleLinks, cardPlacements) : visibleLinks, [visibleLinks, layoutMode, cardPlacements]);
  const hasManualGallery = useMemo(() => collectSocialMedia(visibleLinks).length > 0, [visibleLinks]);

  // Featured links for carousel (marked as featured or in featured_link_ids)
  const featuredLinks = useMemo(() => {
    return visibleLinks.filter(
      (l) => l.is_featured || featuredLinkIds.includes(l.id)
    );
  }, [visibleLinks, featuredLinkIds]);

  // SEO meta tags - dynamic per profile
  useEffect(() => {
    if (!profile) return;
    const name = profile.full_name || username || "";
    const desc = profile.bio || `Check out ${name}'s links on Share The Link`;
    const url = `${window.location.origin}/${username}`;

    document.title = `${name} | Share The Link`;

    // Helper to set or create meta tags
    const setMeta = (property: string, content: string, isOG = false) => {
      const attr = isOG ? "property" : "name";
      let el = document.querySelector(`meta[${attr}="${property}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, property);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };

    setMeta("description", desc);
    setMeta("og:title", `${name} | Share The Link`, true);
    setMeta("og:description", desc, true);
    setMeta("og:url", url, true);
    setMeta("og:type", "profile", true);
    if (profile.avatar_url) {
      setMeta("og:image", profile.avatar_url, true);
    }
    setMeta("twitter:card", "summary");
    setMeta("twitter:title", `${name} | Share The Link`);
    setMeta("twitter:description", desc);
    if (profile.avatar_url) {
      setMeta("twitter:image", profile.avatar_url);
    }

    // Structured data (JSON-LD)
    let ldScript = document.querySelector('script[data-stl-ld]');
    if (!ldScript) {
      ldScript = document.createElement("script");
      ldScript.setAttribute("type", "application/ld+json");
      ldScript.setAttribute("data-stl-ld", "true");
      document.head.appendChild(ldScript);
    }
    ldScript.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Person",
      name: name,
      description: desc,
      url: url,
      image: profile.avatar_url || undefined,
      sameAs: visibleLinks.map((l) => l.url),
    });

    return () => {
      document.title = "Share The Link";
    };
  }, [profile, username, visibleLinks]);

  // Get theme data
  const creatorTheme = themes.find((t) => t.id === themeId) || themes[0];

  // Dark/light mode overrides for the viewer
  const darkOverride = { id: "dark-override", name: "Dark", background: "bg-gray-950", buttonStyle: "bg-white", textColor: "text-white" };
  const lightOverride = { id: "light-override", name: "Light", background: "bg-white", buttonStyle: "bg-gray-900", textColor: "text-gray-900" };

  const usesCreatorTheme = viewerTheme === "original";
  const businessDarkWidgets = viewerTheme === "dark" || (usesCreatorTheme && businessPageIsDark(customAppearance.backgroundColor));
  const currentTheme = isBusinessLayout(layoutMode)
    ? businessDarkWidgets ? darkOverride : lightOverride
    : usesCreatorTheme ? creatorTheme : viewerTheme === "dark" ? darkOverride : lightOverride;
  const lightChrome = viewerTheme === "light" || (isBusinessLayout(layoutMode) && viewerTheme === "original");
  const controlSurface = lightChrome ? "bg-slate-200 hover:bg-slate-300 text-slate-900" : "bg-slate-950/90 hover:bg-slate-800 text-white";
  const pageSurface = lightChrome ? "bg-slate-50 border-slate-200" : "bg-white/5 border-white/10";

  // -- ALL HOOKS MUST BE ABOVE CONDITIONAL RETURNS --

  // Flipbook: split links into pages of 4
  const LINKS_PER_PAGE = 4;
  const linkPages = useMemo(() => {
    const pages: LinkData[][] = [];
    for (let i = 0; i < arrangedLinks.length; i += LINKS_PER_PAGE) {
      pages.push(arrangedLinks.slice(i, i + LINKS_PER_PAGE));
    }
    return pages;
  }, [arrangedLinks]);

  const hasProducts = products.length > 0;
  const hasForms = publishedForms.length > 0;
  // Pages: cover + link pages + (shop?) + (booking?) + (forms?) + stay connected + footer
  const totalPages = 1 + Math.max(linkPages.length, 1) + (hasProducts ? 1 : 0) + (hasBookingServices ? 1 : 0) + (hasForms ? 1 : 0) + 1 + 1;
  const [currentPage, setCurrentPage] = useState(0);
  const [flipDirection, setFlipDirection] = useState<"next" | "prev" | null>(null);
  const [isFlipping, setIsFlipping] = useState(false);
  const [touchStart, setTouchStart] = useState(0);

  const goToPage = useCallback((direction: "next" | "prev") => {
    if (isFlipping) return;
    const nextIdx = direction === "next" ? currentPage + 1 : currentPage - 1;
    if (nextIdx < 0 || nextIdx >= totalPages) return;
    setFlipDirection(direction);
    setIsFlipping(true);
    setTimeout(() => {
      setCurrentPage(nextIdx);
      setFlipDirection(null);
      setIsFlipping(false);
    }, 500);
  }, [currentPage, totalPages, isFlipping]);

  // Keyboard support
  useEffect(() => {
    if (isBusinessLayout(layoutMode) || isScrollLayout(layoutMode)) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") goToPage("next");
      if (e.key === "ArrowLeft") goToPage("prev");
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [goToPage, layoutMode]);

  // -- END HOOKS -- conditional returns below are now safe --

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast({
        title: "Link copied!",
        description: "Share this link with your audience.",
      });
    } catch {
      toast({
        title: "Copy failed",
        description: "Please copy the URL manually.",
        variant: "destructive",
      });
    }
  };

  const trackLinkClick = async (linkId: string) => {
    try {
      await supabase.rpc('increment_link_click' as never, { link_id: linkId } as never);
    } catch (err) {
      console.error('Click tracking failed:', err);
    }
    try {
      const { data: profileRecord } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("username", username)
        .single();
      if (profileRecord) {
        const visitorId = localStorage.getItem("stl_visitor_id") || 
          `v_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        fetch("/api/track-event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event_type: "link_click",
            user_id: profileRecord.user_id,
            link_id: linkId,
            visitor_id: visitorId,
            referrer: document.referrer || null,
          }),
        }).catch(() => {});
      }
    } catch {}
  };

  const handleLinkClick = async (linkId: string, url: string) => {
    await trackLinkClick(linkId);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  if (loading) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary-foreground animate-spin" />
      </div>
    );
  }

  if (profileUnavailable) {
    return <main className="grid min-h-screen place-items-center px-4 text-center">
      <div><h1 className="text-2xl font-bold">This profile couldn’t load</h1>
      <p className="mt-2">Please try again in a moment.</p>
      <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-primary px-4 py-2 text-primary-foreground">Try again</button></div>
    </main>;
  }

  if (notFound) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center">
        <div className="text-center text-primary-foreground">
          <h1 className="text-4xl font-bold mb-4">Profile not found</h1>
          <p className="text-primary-foreground/70 mb-6">
            {"This username doesn't exist yet."}
          </p>
          <Link
            to="/signup"
            className="inline-block px-6 py-3 bg-primary-foreground text-foreground font-semibold rounded-xl hover:opacity-90 transition-opacity"
          >
            Claim this username
          </Link>
        </div>
      </div>
    );
  }

  // Auto-detect social links from regular links if social_links isn't populated
  const detectedSocials: SocialLinks = { ...(profile?.social_links || {}) };
  const hasSocialsFromProfile = profile?.social_links && Object.values(profile.social_links).some(Boolean);
  if (!hasSocialsFromProfile && links.length > 0) {
    for (const link of links) {
      const url = link.url?.toLowerCase() || "";
      if (url.includes("twitter.com") || url.includes("x.com")) detectedSocials.twitter = link.url;
      if (url.includes("instagram.com")) detectedSocials.instagram = link.url;
      if (url.includes("youtube.com")) detectedSocials.youtube = link.url;
      if (url.includes("github.com")) detectedSocials.github = link.url;
      if (url.includes("linkedin.com")) detectedSocials.linkedin = link.url;
    }
  }
  const hasAnySocials = (["twitter", "instagram", "youtube", "github", "linkedin", "website"] as const).some(key => Boolean(detectedSocials[key]));

  const handleTouchStart = (e: React.TouchEvent) => setTouchStart(e.touches[0].clientX);
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = touchStart - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      goToPage(diff > 0 ? "next" : "prev");
    }
  };

  // Custom appearance helpers
  const ca = isBusinessLayout(layoutMode) ? {} : usesCreatorTheme ? customAppearance : { fontFamily: customAppearance.fontFamily };
  const hasCustomWallpaper = ca.wallpaperType && ca.wallpaperType !== "none";
  const isAnimated = ca.wallpaperType === "animated";
  const effectiveBackground = hasCustomWallpaper
    ? ca.wallpaperType === "gradient" || isAnimated
      ? `bg-gradient-to-br ${ca.backgroundGradient || "from-purple-500 to-pink-500"}`
      : ca.wallpaperType === "pattern"
        ? `${currentTheme.background} bg-[radial-gradient(circle,_rgba(255,255,255,0.08)_1px,_transparent_1px)] bg-[size:20px_20px]`
        : isImageWallpaper(ca.wallpaperType)
          ? ""
          : currentTheme.background
    : currentTheme.background;
  const animationClass = isAnimated ? `stl-anim-${ca.backgroundAnimation || "aurora"}` : "";
  const bgInlineStyle: React.CSSProperties = ca.wallpaperType === "none" && ca.backgroundColor
    ? { backgroundColor: ca.backgroundColor }
    : {};
  if (isImageWallpaper(ca.wallpaperType) && ca.backgroundImage) {
    bgInlineStyle.backgroundImage = `url(${ca.backgroundImage})`;
    bgInlineStyle.backgroundSize = "cover";
    bgInlineStyle.backgroundPosition = "center";
  }
  const fontStyle: React.CSSProperties = ca.fontFamily ? { fontFamily: ca.fontFamily } : {};
  const titleInlineStyle: React.CSSProperties = ca.titleColor ? { color: ca.titleColor, ...fontStyle } : fontStyle;
  const bioInlineStyle: React.CSSProperties = ca.bioColor ? { color: ca.bioColor, ...fontStyle } : fontStyle;

  // Custom button styling
  const customBtnRadius = ca.buttonStyle === "pill"
    ? "rounded-full"
    : ca.buttonStyle === "sharp"
      ? "rounded-none"
      : ca.buttonStyle === "outline"
        ? "rounded-2xl bg-transparent border-2"
        : "rounded-2xl";
  const hasCustomButton = !!(ca.buttonColor || ca.buttonStyle);
  const effectiveBtnClass = hasCustomButton ? customBtnRadius : currentTheme.buttonStyle;
  const btnInlineStyle: React.CSSProperties = ca.buttonColor
    ? {
        backgroundColor: ca.buttonStyle === "outline" ? "transparent" : ca.buttonColor,
        borderColor: ca.buttonColor,
      }
    : {};

  // Button text color helper
  const btnTextColor = ca.buttonColor
    ? (ca.buttonStyle === "outline" ? "" : "text-white")
    : currentTheme.buttonStyle.includes("bg-white") || currentTheme.buttonStyle.includes("bg-amber-100") || currentTheme.buttonStyle.includes("bg-lime-") || currentTheme.buttonStyle.includes("bg-amber-200") ? "text-gray-900" : "text-white";
  const btnTextInlineStyle: React.CSSProperties = ca.buttonColor && ca.buttonStyle === "outline"
    ? { color: ca.buttonColor }
    : {};

  const scrollToSection = (index: number) => {
    const section = document.getElementById(`profile-section-${index}`);
    if (section instanceof HTMLDetailsElement) section.open = true;
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: "start" });
  };
  const renderPage = (pageIndex: number) => {
    // Page 0: Cover page (avatar + name + bio + socials)
    if (pageIndex === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-full px-6 py-8">
          {/* Avatar with animated ring */}
          <div className="relative mb-5">
            <div className="w-28 h-28 rounded-full backdrop-blur-lg mx-auto flex items-center justify-center border-4 shadow-xl overflow-hidden bg-white/20 border-white/30 animate-[fadeInScale_0.5s_ease-out]">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
              ) : (
                <User className={`w-14 h-14 ${currentTheme.textColor}`} />
              )}
            </div>
            {/* Online status indicator */}
            <div className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-green-500 border-2 border-white shadow-lg" title="Online" />
          </div>

          <h1 className={`text-2xl font-bold ${currentTheme.textColor} mb-1 text-balance text-center animate-[fadeInUp_0.5s_ease-out_0.1s_both]`} style={titleInlineStyle}>
            {profile?.full_name || username}
          </h1>
          <p className={`${currentTheme.textColor} ${usesCreatorTheme ? "opacity-70" : ""} mb-2 animate-[fadeInUp_0.5s_ease-out_0.2s_both]`} style={fontStyle}>@{username}</p>

          {/* Verified Badge & Social Proof */}
          <VerifiedBadge
            isVerified={verifiedBadge}
            showMemberSince={showMemberSince}
            showFollowerCount={showFollowerCount}
            memberSinceDate={profileCreatedAt}
            followerCount={subscriberCount}
            textColor={currentTheme.textColor}
            style={fontStyle}
          />

          {/* Location & Views row */}
          {(creatorLocation || profileViews !== null) && (
            <div className={`flex items-center gap-3 mb-2 text-xs ${currentTheme.textColor} ${usesCreatorTheme ? "opacity-60" : ""} animate-[fadeInUp_0.5s_ease-out_0.25s_both]`}>
              {creatorLocation && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {creatorLocation}
                </span>
              )}
              {profileViews !== null && profileViews > 0 && (
                <span className="flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  {profileViews.toLocaleString()} views
                </span>
              )}
            </div>
          )}

          {profile?.bio && (
            <p className={`${currentTheme.textColor} ${usesCreatorTheme ? "opacity-90" : ""} max-w-xs text-center mb-4 text-pretty leading-relaxed animate-[fadeInUp_0.5s_ease-out_0.3s_both]`} style={bioInlineStyle}>
              {profile.bio}
            </p>
          )}
          {/* Local Time Display */}
          {creatorTimezone && (
            <div className="mb-4">
              <LocalTimeDisplay
                timezone={creatorTimezone}
                textColorClass={currentTheme.textColor}
                style={fontStyle}
              />
            </div>
          )}

          {hasAnySocials && (
            <div className="flex items-center justify-center gap-3">
              {detectedSocials.twitter && (
                <a href={detectedSocials.twitter.startsWith("http") ? detectedSocials.twitter : `https://x.com/${detectedSocials.twitter}`} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110 bg-black text-white shadow-md" aria-label="X">
                  <XIcon className="w-4 h-4" />
                </a>
              )}
              {detectedSocials.instagram && (
                <a href={detectedSocials.instagram.startsWith("http") ? detectedSocials.instagram : `https://instagram.com/${detectedSocials.instagram}`} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110 bg-gradient-to-br from-purple-600 to-pink-500 text-white shadow-md" aria-label="Instagram">
                  <InstagramIcon className="w-4 h-4" />
                </a>
              )}
              {detectedSocials.youtube && (
                <a href={detectedSocials.youtube.startsWith("http") ? detectedSocials.youtube : `https://youtube.com/${detectedSocials.youtube}`} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110 bg-red-600 text-white shadow-md" aria-label="YouTube">
                  <YouTubeIcon className="w-4 h-4" />
                </a>
              )}
              {detectedSocials.github && (
                <a href={detectedSocials.github.startsWith("http") ? detectedSocials.github : `https://github.com/${detectedSocials.github}`} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110 bg-gray-800 text-white shadow-md" aria-label="GitHub">
                  <Github className="w-4 h-4" />
                </a>
              )}
              {detectedSocials.linkedin && (
                <a href={detectedSocials.linkedin.startsWith("http") ? detectedSocials.linkedin : `https://linkedin.com/in/${detectedSocials.linkedin}`} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110 bg-blue-700 text-white shadow-md" aria-label="LinkedIn">
                  <Linkedin className="w-4 h-4" />
                </a>
              )}
              {detectedSocials.website && (
                <a href={detectedSocials.website.startsWith("http") ? detectedSocials.website : `https://${detectedSocials.website}`} target="_blank" rel="noopener noreferrer" className={`w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110 bg-white/20 backdrop-blur-sm shadow-md ${currentTheme.textColor}`} aria-label="Website">
                  <Globe className="w-4 h-4" />
                </a>
              )}
            </div>
          )}
          
          {hasManualGallery && <a href="#featured-content" className={`mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-current/20 px-4 py-2 text-sm font-semibold ${currentTheme.textColor}`}>
            <Video aria-hidden className="size-4" /> Browse featured content
          </a>}

          {/* Featured Content Carousel */}
          {featuredLinks.length > 0 && (
            <div className="w-full max-w-xs mt-4 animate-[fadeInUp_0.5s_ease-out_0.5s_both]">
              <FeaturedCarousel
                links={featuredLinks}
                onLinkClick={handleLinkClick}
                textColor={currentTheme.textColor}
                btnClass={hasCustomButton ? effectiveBtnClass : currentTheme.buttonStyle}
                btnInlineStyle={btnInlineStyle}
                btnTextColor={btnTextColor}
                btnTextInlineStyle={btnTextInlineStyle}
                fontStyle={fontStyle}
              />
            </div>
          )}

          {/* Shop CTA - Show if creator has products */}
          {hasProducts && (
            <button
              onClick={() => {
                const shopIdx = 1 + Math.max(linkPages.length, 1);
                if (isScrollLayout(layoutMode)) { scrollToSection(shopIdx); return; }
                if (shopIdx !== currentPage && !isFlipping) {
                  setFlipDirection(shopIdx > currentPage ? "next" : "prev");
                  setIsFlipping(true);
                  setTimeout(() => {
                    setCurrentPage(shopIdx);
                    setFlipDirection(null);
                    setIsFlipping(false);
                  }, 500);
                }
              }}
              className={`mt-4 w-full max-w-xs px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500/90 to-orange-500 text-white font-semibold flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all hover:scale-[1.02]`}
            >
              <ShoppingBag className="w-4 h-4" />
              Shop Products
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
          )}

          {/* Booking CTA - Show if creator has booking services */}
          {hasBookingServices && bookingServicesPreview.length > 0 && (
            <button
              onClick={() => {
                // Navigate to booking page
                const bookingPageIndex = totalPages - 2 - (hasForms ? 1 : 0) - 1;
                if (isScrollLayout(layoutMode)) { scrollToSection(bookingPageIndex); return; }
                if (bookingPageIndex !== currentPage && !isFlipping) {
                  setFlipDirection(bookingPageIndex > currentPage ? "next" : "prev");
                  setIsFlipping(true);
                  setTimeout(() => {
                    setCurrentPage(bookingPageIndex);
                    setFlipDirection(null);
                    setIsFlipping(false);
                  }, 500);
                }
              }}
              className={`mt-4 w-full max-w-xs px-5 py-3 rounded-xl bg-gradient-to-r from-primary/90 to-primary text-primary-foreground font-semibold flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all hover:scale-[1.02]`}
            >
              <Calendar className="w-4 h-4" />
              Book a Session
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
          )}
          
          {/* Page turn hint */}
          {!isScrollLayout(layoutMode) && <div className={`mt-auto pt-4 ${currentTheme.textColor} ${usesCreatorTheme ? "opacity-40" : ""} text-xs flex items-center gap-1`}>
            Swipe or tap arrow to flip
            <ChevronRight className="w-3 h-3" />
          </div>}
        </div>
      );
    }

    // Last page: Footer with widgets, QR Code
    if (pageIndex === totalPages - 1) {
      return (
        <div className="flex flex-col items-center h-full px-6 py-6 overflow-y-auto">
          {/* Testimonials */}
          <TestimonialsWidget username={username || ""} textColor={currentTheme.textColor} />

          {/* Tip Jar */}
          {tipSettings?.is_enabled && (
            <TipJar
              username={username || ""}
              suggestedAmounts={tipSettings.suggested_amounts}
              customMessage={tipSettings.custom_message}
              currency={tipSettings.currency}
              textColor={currentTheme.textColor}
              creatorId={creatorId || undefined}
            />
          )}

          {/* QR Code for scanning */}
          <div className="bg-white rounded-2xl p-3 shadow-lg mb-4 mt-4">
            <QRCodeSVG
              value={`${window.location.origin}/${username}`}
              size={100}
              level="H"
              includeMargin={false}
              bgColor="#FFFFFF"
              fgColor="#000000"
            />
          </div>
          <p className={`${currentTheme.textColor} ${usesCreatorTheme ? "opacity-50" : ""} text-xs mb-2`}>
            @{username}
          </p>
          <button
            onClick={handleShare}
            className={`px-5 py-2.5 rounded-xl bg-white/10 backdrop-blur-sm hover:bg-white/20 transition-colors ${currentTheme.textColor} font-semibold flex items-center gap-2 text-sm`}
          >
            <Share2 className="w-4 h-4" />
            Share Profile
          </button>
          <Link
            to="/"
            className={`mt-auto pt-4 text-xs ${currentTheme.textColor} ${usesCreatorTheme ? "opacity-30 hover:opacity-50" : ""} transition-colors`}
          >
            Powered by Share The Link
          </Link>
        </div>
      );
    }

    // Shop page: inserted after links, before booking/footer
    const shopPageIndex = 1 + Math.max(linkPages.length, 1);
    if (hasProducts && pageIndex === shopPageIndex) {
      return (
        <div className="flex flex-col h-full px-5 py-6 overflow-y-auto">
          <div className="flex items-center gap-2 mb-4">
            <ShoppingBag className={`w-5 h-5 ${currentTheme.textColor}`} style={titleInlineStyle} />
            <h2 className={`text-lg font-bold ${currentTheme.textColor}`} style={titleInlineStyle}>Shop</h2>
          </div>
          <div className="flex-1 space-y-3">
            {products.map((product) => (
              <button
                key={product.id}
                onClick={() => {
                  if (product.external_url) {
                    window.open(
                      product.external_url.startsWith("http") ? product.external_url : `https://${product.external_url}`,
                      "_blank",
                      "noopener,noreferrer"
                    );
                  }
                }}
                className={`w-full text-left rounded-2xl overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:shadow-xl ${
                  product.external_url ? "cursor-pointer" : "cursor-default"
                }`}
                style={btnInlineStyle}
              >
                <div className={`flex gap-3 p-3 ${hasCustomButton ? effectiveBtnClass : currentTheme.buttonStyle}`} style={btnInlineStyle}>
                  {/* Product image */}
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-white/10 flex items-center justify-center">
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className={`w-6 h-6 ${btnTextColor} opacity-40`} style={btnTextInlineStyle} />
                    )}
                  </div>
                  {/* Product info */}
                  <div className="flex-1 min-w-0">
                    <span className={`font-semibold text-sm block truncate ${btnTextColor}`} style={btnTextInlineStyle}>
                      {product.name}
                    </span>
                    {product.description && (
                      <span className={`text-xs block truncate mt-0.5 ${btnTextColor} opacity-70`} style={btnTextInlineStyle}>
                        {product.description}
                      </span>
                    )}
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-sm font-bold ${btnTextColor}`} style={btnTextInlineStyle}>
                        ${(product.price_cents / 100).toFixed(2)}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 ${btnTextColor}`} style={btnTextInlineStyle}>
                        {product.category === "digital" ? "Digital" : product.category === "physical" ? "Physical" : product.category === "service" ? "Service" : product.category === "course" ? "Course" : product.category}
                      </span>
                    </div>
                  </div>
                  {product.external_url && (
                    <ExternalLink className={`w-4 h-4 shrink-0 mt-1 opacity-60 ${btnTextColor}`} style={btnTextInlineStyle} />
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      );
    }

    // Stay Connected page (second to last)
    if (pageIndex === totalPages - 2) {
      return (
        <div className="flex flex-col items-center justify-center h-full px-6 py-8">
          <EmailCollector username={username || ""} creatorId={creatorId || undefined} textColor={currentTheme.textColor} isDark={isBusinessLayout(layoutMode) ? businessDarkWidgets : viewerTheme === "dark" || (usesCreatorTheme && !/text-(?:black|(?:gray|slate|zinc|neutral|stone)-[789])/.test(creatorTheme.textColor))} />
        </div>
      );
    }

    // Compute special page indices (counting from end):
    // footer = last, stayConnected = second-to-last, then forms, then booking
    const footerIdx = totalPages - 1;
    const stayConnectedIdx = footerIdx - 1;
    const formsIdx = hasForms ? stayConnectedIdx - 1 : -1;
    const bookingIdx = hasBookingServices ? (hasForms ? formsIdx - 1 : stayConnectedIdx - 1) : -1;

    // Forms page
    if (hasForms && pageIndex === formsIdx) {
      return (
        <div className="flex flex-col h-full px-5 py-6 overflow-y-auto">
          <div className="flex items-center gap-2 mb-4">
            <ClipboardList className="w-5 h-5" style={titleInlineStyle || undefined} />
            <h2 className={`text-lg font-bold ${currentTheme.textColor}`} style={titleInlineStyle}>Forms</h2>
          </div>
          <div className="space-y-3 flex-1">
            {publishedForms.map((form) => (
              <a
                key={form.id}
                href={`/form/${form.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-4 rounded-xl bg-white/10 backdrop-blur-sm hover:bg-white/20 transition-all group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className={`font-semibold text-sm ${currentTheme.textColor} truncate`}>{form.title}</h3>
                    {form.description && (
                      <p className={`text-xs ${currentTheme.textColor} ${usesCreatorTheme ? "opacity-60" : ""} mt-1 line-clamp-2`}>{form.description}</p>
                    )}
                    <span className={`text-[10px] ${currentTheme.textColor} ${usesCreatorTheme ? "opacity-50" : ""} mt-1 inline-block`}>{form.category}</span>
                  </div>
                  <ArrowRight className={`w-4 h-4 ${currentTheme.textColor} ${usesCreatorTheme ? "opacity-40" : ""} group-hover:opacity-80 transition-opacity shrink-0 ml-2`} />
                </div>
              </a>
            ))}
          </div>
        </div>
      );
    }

    // Booking page
    if (hasBookingServices && creatorId && pageIndex === bookingIdx) {
      return (
        <div className="flex flex-col h-full px-4 py-6 overflow-y-auto">
          <BookingWidget
            creatorId={creatorId}
            creatorName={profile?.full_name || username || ""}
            themeTextColor={currentTheme.textColor}
          />
        </div>
      );
    }

    // Middle pages: Links
    const linkPageIdx = pageIndex - 1;
    const pageLinks = linkPages[linkPageIdx] || [];

    // Group links by link_group (null group = ungrouped)
    const groupedLinks: Record<string, LinkData[]> = {};
    const ungroupedLinks: LinkData[] = [];
    for (const link of pageLinks) {
      if (link.link_group) {
        if (!groupedLinks[link.link_group]) groupedLinks[link.link_group] = [];
        groupedLinks[link.link_group].push(link);
      } else {
        ungroupedLinks.push(link);
      }
    }
    const groupNames = Object.keys(groupedLinks);

    const resolvedBtnClass = hasCustomButton ? effectiveBtnClass : currentTheme.buttonStyle;

    return (
      <div className="flex flex-col h-full px-6 py-8">
        <p className={`text-xs ${currentTheme.textColor} ${usesCreatorTheme ? "opacity-40" : ""} mb-4 text-center`}>
          Links {linkPageIdx * LINKS_PER_PAGE + 1}-{Math.min((linkPageIdx + 1) * LINKS_PER_PAGE, visibleLinks.length)} of {visibleLinks.length}
        </p>
        <div className="flex-1 flex flex-col gap-3 justify-center">
          {pageLinks.length > 0 ? (
            usesBentoLinks(layoutMode) ? (
              /* ── Bento Grid Layout ── */
              <BentoGrid
                links={pageLinks}
                placements={layoutMode === "gallery" ? cardPlacements : undefined}
                onLinkClick={handleLinkClick}
                btnClass={resolvedBtnClass}
                btnInlineStyle={btnInlineStyle}
                btnTextColor={btnTextColor}
                btnTextInlineStyle={btnTextInlineStyle}
                fontStyle={fontStyle}
                globalAnimation={linkAnimation}
              />
            ) : (
              /* ── Classic List Layout ── */
              <>
                {/* Grouped links with section dividers */}
                {groupNames.map((groupName) => (
                  <LinkGroup
                    key={groupName}
                    groupName={groupName}
                    links={groupedLinks[groupName]}
                    onLinkClick={handleLinkClick}
                    btnClass={resolvedBtnClass}
                    btnInlineStyle={btnInlineStyle}
                    btnTextColor={btnTextColor}
                    btnTextInlineStyle={btnTextInlineStyle}
                    fontStyle={fontStyle}
                    textColor={currentTheme.textColor}
                    globalAnimation={linkAnimation}
                    showDivider={sectionDividersEnabled}
                    dividerStyle={sectionDividerStyle}
                  />
                ))}
                {/* Ungrouped links */}
                {ungroupedLinks.map((link) => (
                  <LinkButton
                    key={link.id}
                    link={link}
                    onClick={handleLinkClick}
                    btnClass={resolvedBtnClass}
                    btnInlineStyle={btnInlineStyle}
                    btnTextColor={btnTextColor}
                    btnTextInlineStyle={btnTextInlineStyle}
                    fontStyle={fontStyle}
                    globalAnimation={linkAnimation}
                  />
                ))}
              </>
            )
          ) : (
            <div className={`text-center ${currentTheme.textColor} ${usesCreatorTheme ? "opacity-50" : ""} py-8`}>No links yet</div>
          )}
        </div>
      </div>
    );
  };

  if (isBusinessLayout(layoutMode)) {
    const appearance = businessAppearance({
      background_color: customAppearance.backgroundColor,
      button_color: customAppearance.buttonColor,
      title_color: customAppearance.titleColor,
      background_image: customAppearance.backgroundImage,
      background_type: customAppearance.wallpaperType,
    });
    const shopIndex = 1 + Math.max(linkPages.length, 1);
    const formsIndex = totalPages - 3;
    const bookingIndex = formsIndex - Number(hasForms);
    const extras = [
      ...(hasBookingServices && creatorId ? [{ label: "Booking", index: bookingIndex }] : []),
      ...(hasProducts ? [{ label: "Shop", index: shopIndex }] : []),
      ...(hasForms ? [{ label: "Forms", index: formsIndex }] : []),
      { label: "Stay connected", index: totalPages - 2 },
      { label: "More about this profile", index: totalPages - 1 },
    ];
    return (
      <div className="stl-business-shell min-h-screen px-4 py-5 sm:px-7"
        data-dark={viewerTheme === "dark" || undefined} data-light={viewerTheme === "light" || undefined}
        data-image-only={appearance.imageOnly || undefined}
        style={usesCreatorTheme && appearance.pageColor ? {
          "--bp-shell-page": appearance.pageColor,
          "--bp-shell-ink": businessDarkWidgets ? "#ffffff" : "#000000",
        } as CSSProperties : undefined}>
        <header className="mx-auto mb-6 flex max-w-4xl flex-wrap items-center justify-between gap-2">
          <Link to="/" aria-label="Share The Link home"><Logo textClassName="text-sm" /></Link>
          <div className="flex items-center gap-2">
            <label htmlFor="business-view-theme" className="sr-only">Profile appearance</label>
            <select id="business-view-theme" value={viewerTheme} className="min-h-11 rounded-full border border-current/30 bg-transparent px-2 text-sm"
              onChange={event => {
                const value = event.target.value;
                if (value === "original" || value === "light" || value === "dark") setViewerTheme(value);
              }}>
              <option value="original">Original</option><option value="light">Light</option><option value="dark">Dark</option>
            </select>
            <button type="button" onClick={handleShare} aria-label="Share profile" className="grid size-11 place-items-center rounded-full border border-current/30"><Share2 size={17} aria-hidden="true" /></button>
          </div>
        </header>
        <main className={`mx-auto pb-24 ${businessLayoutVariant(layoutMode) ? "max-w-6xl" : "max-w-4xl"}`}>
          <BusinessProfile name={profile?.full_name || username || "Business profile"} username={username || ""}
            bio={profile?.bio} avatarUrl={profile?.avatar_url} socials={businessProfileSocials(profile?.social_links, visibleLinks)} links={arrangedLinks}
             placements={isCardLayoutMode(layoutMode) ? cardPlacements : undefined}
            featuredIds={featuredLinkIds} dark={viewerTheme === "dark"} light={viewerTheme === "light"} variant={businessLayoutVariant(layoutMode)}
            {...appearance} publicEmail={businessPublicEmail(profile?.social_links?.business_contact_email)}
            onVisit={id => { void trackLinkClick(id); }} />
          {linksUnavailable && <p role="status" className="mt-4 text-sm">Links couldn’t load. <button type="button" className="underline" onClick={() => window.location.reload()}>Try again</button></p>}
          {hasManualGallery && <div id="featured-content" className="mt-8"><SocialMediaGallery username={username} links={visibleLinks} heading="Featured content" /></div>}
          <div className="mt-9 space-y-2">
            {extras.map(({ label, index }) => (
              <details key={label} className="rounded-xl border border-current/20">
                <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">{label}</summary>
                {renderPage(index)}
              </details>
            ))}
          </div>
          <footer className="mt-7 text-sm"><Link to="/" className="underline underline-offset-4">Powered by Share The Link</Link></footer>
        </main>
        {introVideoUrl && <ProfileVideoAsk videoUrl={introVideoUrl} avatarUrl={profile?.avatar_url} name={profile?.full_name || username} />}
        {spotifyTrackUrl && <ProfileMusicPlayer key={spotifyTrackUrl} musicUrl={spotifyTrackUrl} />}
      </div>
    );
  }

  // Flipbook page-turn animation class (simple fade to avoid 3D transform issues)
  const getFlipClass = () => {
    if (!flipDirection) return "";
    return "animate-[pageTurn_0.5s_ease-in-out]";
  };

  return (
    <div className={`min-h-screen ${effectiveBackground} ${animationClass} flex flex-col items-center ${isScrollLayout(layoutMode) ? "justify-start" : "justify-center"} py-8 px-4 ${spotifyTrackUrl ? "pb-24" : ""}`} style={bgInlineStyle}>
      {/* Top-left logo */}
      <Link to="/" className="fixed top-4 left-4 z-10 opacity-60 hover:opacity-100 transition-opacity">
        <Logo textClassName={`${currentTheme.textColor} text-sm`} />
      </Link>

      {/* Top-right controls */}
      <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
        <label className="sr-only" htmlFor="profile-view-theme">Profile appearance</label>
        <select id="profile-view-theme" value={viewerTheme}
          onChange={event => {
            const value = event.target.value;
            if (value === "original" || value === "dark" || value === "light") setViewerTheme(value);
          }}
          className={`min-h-11 rounded-full px-2.5 text-sm font-medium focus-visible:outline focus-visible:outline-2 ${controlSurface}`}>
          <option value="original">Original</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
        {/* Share Button */}
        <button
          onClick={handleShare}
          className={`p-3 rounded-full transition-colors ${controlSurface}`}
          aria-label="Share profile"
        >
          <Share2 className="w-5 h-5" />
        </button>
      </div>

      {/* Scroll layouts expose the same sections without requiring page turns. */}
      {isScrollLayout(layoutMode) ? <main className="stl-scroll-profile" data-layout={layoutMode}>
        {Array.from({ length: totalPages }, (_, index) => {
          const finalLinkIndex = Math.max(linkPages.length, 1);
          if (index > finalLinkIndex) {
            const label = index === totalPages - 1 ? "More about this profile" :
              index === totalPages - 2 ? "Stay connected" :
              hasProducts && index === finalLinkIndex + 1 ? "Shop products" :
              hasForms && index === totalPages - 3 ? "Forms" : "Booking";
            return <ProfileScrollDetails key={index} index={index} label={label} surface={`${pageSurface} ${currentTheme.textColor}`}>{renderPage(index)}</ProfileScrollDetails>;
          }
          return <section key={index} id={`profile-section-${index}`} tabIndex={-1}
            aria-label={index === 0 ? "Profile introduction" : `Profile section ${index + 1}`}
            data-cover={index === 0 || undefined} className={`stl-scroll-section rounded-2xl border ${pageSurface} backdrop-blur-xl`}>
            {renderPage(index)}
          </section>;
        })}
      </main> : <div
        className="relative w-full max-w-md"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* The "book" page */}
        <div
          className={`relative w-full ${pageSurface} backdrop-blur-xl rounded-3xl border shadow-2xl overflow-hidden min-h-[520px] flex flex-col ${getFlipClass()}`}
        >
          {renderPage(currentPage)}
        </div>

        {/* Navigation arrows */}
        <div className="flex items-center justify-between mt-6 px-2">
          <button
            onClick={() => goToPage("prev")}
            disabled={currentPage === 0 || isFlipping}
            className={`p-3 rounded-full backdrop-blur-sm transition-all ${
              currentPage === 0
                ? "opacity-0 cursor-default"
                : `${controlSurface}`
            }`}
            aria-label="Previous page"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Page dots */}
          <div className="flex items-center gap-2">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => {
                  if (i !== currentPage && !isFlipping) {
                    setFlipDirection(i > currentPage ? "next" : "prev");
                    setIsFlipping(true);
                    setTimeout(() => {
                      setCurrentPage(i);
                      setFlipDirection(null);
                      setIsFlipping(false);
                    }, 500);
                  }
                }}
                className={`rounded-full transition-all duration-300 ${
                  i === currentPage
                    ? `w-6 h-2.5 ${lightChrome ? "bg-slate-800" : "bg-white/80"}`
                    : `w-2.5 h-2.5 ${lightChrome ? "bg-slate-500 hover:bg-slate-700" : "bg-white/50 hover:bg-white/75"}`
                }`}
                aria-label={`Go to page ${i + 1}`}
                aria-current={i === currentPage ? "page" : undefined}
              />
            ))}
          </div>

          <button
            onClick={() => goToPage("next")}
            disabled={currentPage === totalPages - 1 || isFlipping}
            className={`p-3 rounded-full backdrop-blur-sm transition-all ${
              currentPage === totalPages - 1
                ? "opacity-0 cursor-default"
                : `${controlSurface}`
            }`}
            aria-label="Next page"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>}

      {linksUnavailable && <p role="status" className={`mt-4 text-sm ${currentTheme.textColor}`}>
        Links couldn’t load. <button type="button" className="underline" onClick={() => window.location.reload()}>Try again</button>
      </p>}
      <div id="featured-content" className={`mt-5 w-full max-w-3xl scroll-mt-16 ${currentTheme.textColor}`}>
        <SocialMediaGallery username={username} links={visibleLinks} heading="Featured content"/>
      </div>
      {/* VideoAsk-style intro video bubble */}
      {introVideoUrl && (
        <ProfileVideoAsk
          videoUrl={introVideoUrl}
          avatarUrl={profile?.avatar_url}
          name={profile?.full_name || username}
        />
      )}

      {/* Spotify music player */}
      {spotifyTrackUrl && (
        <ProfileMusicPlayer key={spotifyTrackUrl} musicUrl={spotifyTrackUrl} />
      )}

      {/* Flipbook CSS animations */}
      <style>{`
        @keyframes pageTurn {
          0% { opacity: 1; transform: scale(1); }
          40% { opacity: 0; transform: scale(0.96); }
          60% { opacity: 0; transform: scale(0.96); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes fadeInScale {
          from { opacity: 0; transform: scale(0.8); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

// Route changes remount profile-local state so an opted-in layout (or widget)
// from one username cannot remain selected on a different public profile.
export default function Profile() {
  const { username } = useParams();
  return <ProfileContent key={username || ""} />;
}

function ProfileContent() {
  const { username } = useParams<{ username: string }>();
  return <ProfilePage key={username} username={username} />;
}
