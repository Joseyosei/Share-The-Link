import { useState, type FormEvent } from "react";
import { Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseSocialMedia, publicHttpsUrl } from "@/lib/social-media";

type NewPost = { title: string; url: string; thumbnail_url: string | null };
export function AddSocialPost({ onPublish, links }: {
  onPublish: (post: NewPost) => Promise<unknown>;
  links: { url: string; is_active?: boolean | null }[];
}) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [cover, setCover] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const platform = parseSocialMedia(url)?.platform;

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    setSuccess("");
    const post = parseSocialMedia(url, title.trim());
    const coverUrl = publicHttpsUrl(cover);
    if (!post || !title.trim()) {
      setError("Enter a title and a full public post, video or playlist URL from a supported platform.");
      return;
    }
    if (cover.trim() && !coverUrl) {
      setError("Enter a public HTTPS cover image URL, or leave the cover blank.");
      return;
    }
    const duplicate = links.find(link => parseSocialMedia(link.url)?.key === post.key);
    if (duplicate) {
      setError(duplicate.is_active === false ? "This post is already in your links. Turn it on below to show it on your profile." : "This post is already in your links. Use Edit below to change it.");
      return;
    }
    setPending(true);
    try {
      await onPublish({ title: post.title, url: post.url, thumbnail_url: coverUrl?.href ?? null });
      setTitle(""); setUrl(""); setCover("");
      setSuccess("Post published. You can edit it or turn it off in your links below.");
    } catch {
      setError("Couldn’t publish the post. Your details are still here. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <details className="mb-4 rounded-xl border bg-card p-4">
    <summary className="cursor-pointer font-semibold"><Film className="mr-2 inline size-4" aria-hidden />Add a social post</summary>
    <p className="mt-2 text-sm text-muted-foreground">
      Paste a public Instagram, YouTube, TikTok, X, Vimeo, Spotify or LinkedIn URL to add a tile to Featured content on your public profile.
      For LinkedIn, use the full linkedin.com post URL, not a lnkd.in short link. No account connection is needed for manually added posts.
    </p>
    <form onSubmit={publish} className="mt-4 space-y-3">
      <fieldset disabled={pending} className="space-y-3">
        <div>
          <Label htmlFor="social-post-url">Public post URL</Label>
          <Input id="social-post-url" type="url" required maxLength={2048} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://…" />
          {platform && <p className="mt-1 text-xs text-muted-foreground">{platform} detected</p>}
        </div>
        <div>
          <Label htmlFor="social-post-title">Post title</Label>
          <Input id="social-post-title" required maxLength={160} value={title} onChange={e => setTitle(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="social-post-cover">Cover image URL (optional)</Label>
          <Input id="social-post-cover" type="url" maxLength={2048} value={cover} onChange={e => setCover(e.target.value)} placeholder="https://…" />
        </div>
        <Button type="submit">{pending ? "Publishing…" : "Publish to public profile"}</Button>
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {success && <p role="status" className="text-sm">{success}</p>}
    </form>
  </details>;
}
