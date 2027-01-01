import type { Theme } from "@/pages/DashboardAppearance";

export function StarterPalettePreview({theme}:{theme:Theme}) {
  const light = theme.buttonStyle.includes("bg-white") || theme.buttonStyle.includes("bg-amber-100") ||
    theme.buttonStyle.includes("bg-lime-") || theme.buttonStyle.includes("bg-amber-200");
  return <div aria-label={theme.name + " sample palette"} className={"rounded-xl border p-4 "+theme.background}>
    <div className={"text-sm font-semibold "+theme.textColor}>Your name</div>
    <div className={"text-xs "+theme.textColor}>Your profile</div>
    <div className={"mt-3 rounded-xl py-2 px-3 text-center text-xs font-medium "+theme.buttonStyle+" "+(light?"text-gray-900":"text-white")}>Example link</div>
    <div className={"mt-2 text-[11px] "+theme.textColor}>Illustrative preview only</div>
  </div>;
}
