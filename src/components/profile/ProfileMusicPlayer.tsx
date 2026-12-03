import { ExternalLink, Music2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { parseProfileMusic } from "@/lib/social-media";

export function ProfileMusicPlayer({ musicUrl }: { musicUrl: string }) {
  const media = parseProfileMusic(musicUrl);
  if (!media) return null;
  const isYouTube = media.platform === "YouTube";

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" aria-label="Open profile music player"
          className="fixed bottom-6 left-6 z-30 inline-flex min-h-12 items-center gap-2 rounded-full bg-slate-950 px-4 text-sm font-semibold text-white shadow-xl focus-visible:ring-2 focus-visible:ring-white">
          <Music2 className="size-5" aria-hidden /> Profile music
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-xl bg-background text-foreground">
        <DialogTitle>Profile music</DialogTitle>
        <DialogDescription>
          {isYouTube ? "Press play on the YouTube player. If YouTube restricts playback here, open the original video or playlist." :
            "Listen on Spotify, or open the original in Spotify for full playback."}
        </DialogDescription>
        <iframe
          src={media.embed}
          title={isYouTube ? "YouTube music player" : "Spotify music player"}
          className={`block w-full rounded-xl border-0 ${isYouTube ? "aspect-video min-h-[200px] min-w-[200px]" : "h-[352px]"}`}
          allow="encrypted-media; fullscreen; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
        <a href={media.url} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
          Open on {media.platform}<ExternalLink className="size-4" aria-hidden />
        </a>
      </DialogContent>
    </Dialog>
  );
}
