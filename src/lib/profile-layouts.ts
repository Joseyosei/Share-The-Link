// Stable, opt-in values in the existing appearance_settings.layout_mode text column.
// Keep legacy and unknown values on their original rendering paths.
export const PROFILE_LAYOUTS = [
  { id: "list", label: "Classic List", audience: "personal", description: "Original flipbook with stacked links.", legacy: true },
  { id: "bento", label: "Bento Grid", audience: "personal", description: "Original flipbook with magazine-style link tiles.", legacy: true },
  { id: "editorial", label: "Editorial", audience: "personal", description: "A spacious, single-scroll profile with large type and clean link lists.", legacy: false },
  { id: "gallery", label: "Gallery", audience: "personal", description: "A visual, single-scroll portfolio with wide, responsive bento tiles.", legacy: false },
  { id: "business", label: "Business Profile", audience: "business", description: "Original interactive badge, featured rail and grouped links.", legacy: true },
  { id: "business-studio", label: "Studio", audience: "business", description: "Editorial typography with an identity column and featured work alongside.", legacy: false },
  { id: "business-showcase", label: "Showcase", audience: "business", description: "A gallery-first business page with grouped cards and a wide featured grid.", legacy: false },
] as const;
export type ProfileLayoutId = typeof PROFILE_LAYOUTS[number]["id"];
export function profileLayout(id: unknown) { return PROFILE_LAYOUTS.find(layout => layout.id === id) || PROFILE_LAYOUTS[0]; }
export const isBusinessLayout = (id: unknown) => profileLayout(id).audience === "business";
export const isScrollLayout = (id: unknown) => id === "editorial" || id === "gallery";
export const usesBentoLinks = (id: unknown) => id === "bento" || id === "gallery";
export const businessLayoutVariant = (id: unknown) => id === "business-studio" ? "studio" : id === "business-showcase" ? "showcase" : undefined;
export function layoutUpdate(id: unknown) {
  if (!PROFILE_LAYOUTS.some(layout => layout.id === id)) throw new Error("Unknown profile layout");
  // Only change the layout. Preserve all existing colours, backgrounds, content and other settings.
  return { layout_mode: id as ProfileLayoutId };
}
