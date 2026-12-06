# Business Profile layout

**Dashboard → Appearance → Features → Layout Mode → Business Profile.** The layout is opt-in and independent of subscription tier. The dashboard shows a preview after the layout is saved. Choose Classic List or Bento Grid to switch back; saved links and other appearance settings remain intact. Business Profile has a default palette and editable colours. Visitors can still choose Original, Light, or Dark.

- The badge uses the public profile name, handle, and avatar. With no working avatar it displays initials. It can be tugged with a desktop pointer or swung with a tap or a keyboard activation. It does not move for visitors who prefer reduced motion.
- Use Dashboard → Links to create named groups such as “Work with us” or “Contact.” Mark links as featured or place coverage links in a group named “Featured in” to show the feature rail. The rail is called “Featured in” only if all of its items were explicitly placed in that group. Existing link titles, destinations and optional thumbnails are used. There is no invented press, public email pulled from sign-in, or imported reference-site imagery.
- Normal links open directly, without waiting on the click counter. The public social gallery, music and configured widgets remain available. The layout stores its choice in the existing `appearance_settings.layout_mode` and reads it from the existing public profile RPC. No migration, dependencies, payments, or changes to existing account records are required.

Before release, check Dashboard layout saving and switching back on a staging profile, then open that profile signed out on a phone. Verify that a tagged booking link still opens, the featured rail shows only the expected links, and the existing Classic and Bento profiles are unchanged.

## Suspended badge design

The Business layout’s Original view has a centred portrait badge over a photographic backdrop, a compact social and contact area, and scrollable featured cards. Owners can set Page, Badge and Accent colours under **Appearance → Features** and provide a background image. The visitor’s Light and Dark choices do not change the owner’s saved settings.

Drag the badge with a mouse or touch to stretch the lanyard; release it to settle back. The bottom-corner handle resizes the badge for the current visit only. It also accepts arrow keys, with Home to reset. Reduced-motion visitors can still move and resize directly; release returns the badge without a settling animation.

Default backdrop: [Golden Gate Bridge at Purple sunset](https://commons.wikimedia.org/wiki/File:Golden_Gate_Bridge_at_Purple_sunset.jpg), by Umer Sayyam, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Resized to a local WebP. The reference site’s portrait, badge art, branding, personal email and press imagery are not included.

### Image-only backdrop

In **Dashboard → Appearance → Features → Business Profile appearance**, upload a background image and choose **Background style → Image only** to remove the colour fade. The selection and image save independently. The photo remains decorative and unfiltered; the badge, links and controls keep their own contrast surfaces. Choose **Image with colour fade** to switch back, or remove the upload to return to the default backdrop.

The option uses the existing `background_type` and `background_image` fields, with no database migration. It is opt-in: existing Business profiles keep the colour fade unless explicitly changed. Classic and Bento treat the saved image-only style as their existing Image wallpaper.
