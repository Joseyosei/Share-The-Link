import { mergeMedia, type FeedItem } from "@/lib/social-content";
import { socialApi } from "@/lib/social-content-api";
import { useId, useState, useEffect } from "react";
import { ExternalLink, Film, Pin } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { collectSocialMedia, type SocialMedia, type SocialPlatform } from "@/lib/social-media";

const platformBackground: Record<SocialPlatform, string> = {
  Instagram: "from-fuchsia-700 to-orange-600",
  TikTok: "from-slate-900 to-teal-700",
  YouTube: "from-red-800 to-red-600",
  X: "from-slate-900 to-slate-700",
  Vimeo: "from-sky-800 to-sky-600",
  Spotify: "from-emerald-950 to-emerald-700",
  LinkedIn: "from-blue-950 to-blue-700",
};

function OriginalLink({ item }: { item: SocialMedia }) {
  return <a href={item.url} target="_blank" rel="noopener noreferrer"
    className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
    Open on {item.platform}<ExternalLink className="size-3" aria-hidden />
  </a>;
}

function MediaCard({ item, preview }: { item: SocialMedia | FeedItem; preview: boolean }) {
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const cover = item.cover ?? ("thumbnail" in item ? item.thumbnail : null);
  const poster = (
    <div className={`relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-gradient-to-br text-white ${platformBackground[item.platform]}`}>
      {cover && cover !== failedCover ? <img src={cover} alt="" loading="lazy" decoding="async"
        referrerPolicy="no-referrer" onError={() => setFailedCover(cover)} className="absolute inset-0 size-full object-cover" /> : null}
      <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2 py-1 text-xs font-semibold">{item.platform}</span>
      <span className="relative rounded-full bg-black/60 p-3"><Film className="size-5" aria-hidden /></span>
    </div>
  );
  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-current/20 bg-white/5">
      {preview ? poster : <Dialog onOpenChange={open => { if (!open) setLoaded(false); }}>
        <DialogTrigger asChild>
          <button type="button" className="block w-full focus-visible:outline focus-visible:-outline-offset-2"
            aria-label={`Preview ${item.title} on ${item.platform}`}>{poster}</button>
        </DialogTrigger>
        <DialogContent className="max-w-xl bg-background text-foreground">
          <DialogTitle className="break-words pr-7">{item.title}</DialogTitle>
          <DialogDescription>This content is hosted by {item.platform}. If it isn’t available here, open the original.</DialogDescription>
          {!loaded ? <button type="button" onClick={() => setLoaded(true)}
            className="min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            Load {item.platform} content
          </button> : <iframe
            src={item.embed}
            title={`${item.title} on ${item.platform}`}
            className={`block w-full rounded-xl border-0 bg-white ${item.platform === "YouTube" || item.platform === "Vimeo" ? "aspect-video min-h-[200px]" : item.platform === "Spotify" ? "h-[352px]" : "h-[min(58dvh,540px)]"}`}
            referrerPolicy={item.platform === "X" ? "no-referrer" : "strict-origin-when-cross-origin"}
            sandbox={item.platform === "X" ? "allow-scripts allow-popups allow-popups-to-escape-sandbox" : undefined}
            allow="encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
          />}
          <OriginalLink item={item} />
        </DialogContent>
      </Dialog>}
      <div className="space-y-2 p-3 sm:p-4">
        <h3 className="break-words text-sm font-semibold sm:text-base">
          {"pinned" in item && item.pinned && <Pin className="mr-1 inline size-3" aria-label="Pinned" />}
          {item.title}
        </h3>
        {!preview && <OriginalLink item={item} />}
      </div>
    </article>
  );
}

export function SocialMediaGallery({
  links, username, preview = false, showEmpty = false, heading,
}: {
  links: Parameters<typeof collectSocialMedia>[0];
  username?: string;
  preview?: boolean;
  showEmpty?: boolean;
  heading?: string;
}) {
  const headingId = useId();
  const [filter, setFilter] = useState("All");
  const [synced, setSynced] = useState<FeedItem[]>([]);
  useEffect(() => {
    setSynced([]);
    if (!username) return;
    const controller = new AbortController();
    socialApi({ action: "public", username }, false, controller.signal)
      .then(v => {
        if (!controller.signal.aborted && Array.isArray(v.items)) setSynced(v.items);
      }).catch(() => {}); // Imported feed availability must not block manually published posts.
    return () => controller.abort();
  }, [username]);

  const items = mergeMedia(collectSocialMedia(links), synced);
  if (!items.length) return showEmpty ? <p className="text-sm opacity-70">
    Add a public post URL in Dashboard → Links. Instagram, YouTube, TikTok, X, Vimeo, Spotify and LinkedIn are supported.
  </p> : null;

  const platforms = ["All", ...new Set(items.map(i => i.platform))];
  const active = platforms.includes(filter) ? filter : "All";
  return <section className="space-y-3" aria-labelledby={heading ? headingId : undefined}>
    {heading && <h2 id={headingId} className="text-xl font-bold">{heading}</h2>}
    {platforms.length > 2 && <div className="flex flex-wrap gap-2" role="group" aria-label="Filter social posts">
      {platforms.map(platform => <button type="button" key={platform} aria-pressed={platform === active}
        onClick={() => setFilter(platform)}
        className={`min-h-9 rounded-full border border-current/25 px-3 text-sm ${platform === active ? "bg-white/15 font-bold underline underline-offset-4" : ""}`}>{platform}</button>)}
    </div>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {items.filter(i => active === "All" || i.platform === active).map(item => <MediaCard key={item.key} item={item} preview={preview} />)}
    </div>
  </section>;
}
