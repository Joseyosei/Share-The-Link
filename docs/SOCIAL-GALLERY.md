# Public profile social gallery

In Dashboard → Links → Add a social post, paste a full public post URL, enter a title, optionally add an HTTPS cover image URL, then choose **Publish to public profile**. The post is an ordinary link as well as a tile in **Featured content**. Use its existing visibility control to hide a manually added post. Edit its title, cover, or schedule from Links. Use a cover you own or have permission to use; the link must point to an image visitors can access.

Supported URLs: Instagram posts and Reels; YouTube videos, Shorts, live-video links, playlists and channel ID uploads; full TikTok post URLs; X post URLs; public Vimeo video IDs; full public LinkedIn post URLs (not lnkd.in short links); Spotify tracks, episodes, albums, shows and playlists. Short TikTok URLs, private or restricted posts and arbitrary embed code are not supported. The original post remains accessible through the tile’s fallback link, subject to provider restrictions.

Player requests are opt-in per tile. Cover images can load independently so the gallery can show previews. The X widget is isolated in a sandbox and receives only a validated numeric public post ID. If the inline widget script changes, update its SHA-256 in the wrapper document and the matching Vercel header. Do not add the widget script to the site-wide policy.

Manual publishing needs no provider login or new database migration. Existing account imports are separate: they still require provider setup, credentials, and sharing permission. This release does not add bulk importing, automatic X/Vimeo/Spotify sync, or a separate shopping destination per tile.

## Preview checks before release

- Open the public profile signed out and verify ordinary links and the social gallery on a phone.
- In a test account, publish a public post, reload the profile and test the provider filter and original link. Turn it off and verify it no longer appears unless independently published by an imported feed.
- Open one known embeddable post from each provider. On Vercel check the X wrapper route returns its own HTML and scoped headers, while other routes retain their original framing restrictions.
- Verify private/removed content offers the original link instead of blocking the gallery. Confirm a failed import endpoint does not break manual publishing.
