import { ArrowUpRight, Copy, Github, Globe, Image as ImageIcon, Instagram, Linkedin, Mail, Music2, MoveDiagonal2, X, Youtube } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { businessDestination, businessSocials, organizeBusinessLinks, type BusinessProfileLink } from "@/lib/business-profile";
import "./business-profile.css";
import "./profile-card-layout.css";
import { orderCards, type CardPlacement } from "@/lib/profile-card-layout";

interface BusinessProfileProps {
  name: string;
  username: string;
  bio?: string;
  avatarUrl?: string;
  socials?: Parameters<typeof businessSocials>[0];
  links: readonly BusinessProfileLink[];
  placements?: readonly CardPlacement[];
  featuredIds?: readonly string[];
  dark?: boolean;
  light?: boolean;
  preview?: boolean;
  previewWide?: boolean;
  variant?: "studio" | "showcase";
  pageColor?: string;
  badgeColor?: string;
  accentColor?: string;
  backgroundImage?: string;
  imageOnly?: boolean;
  publicEmail?: string;
  onVisit?: (id: string) => void;
}

const iconBySocial = { Instagram, TikTok: Music2, YouTube: Youtube, LinkedIn: Linkedin, X, GitHub: Github, Website: Globe };
const color = (value: string | undefined, fallback: string) => /^#[0-9a-f]{6}$/i.test(value || "") ? value! : fallback;
function foreground(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const n = parseInt(hex.slice(i, i + 2), 16) / 255;
    return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b > .179 ? "#000000" : "#ffffff";
}
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
type Offset = { x: number; y: number };
type Drag = { id: number; x: number; y: number; startScale: number; type: "move" | "resize" };
const defaultWall = "/images/business-bridge-dusk.webp";

export function BusinessProfile({
  name, username, bio, avatarUrl, socials, links, placements, featuredIds, dark, light, preview, previewWide, variant,
  pageColor, badgeColor, accentColor, backgroundImage, imageOnly, publicEmail, onVisit,
}: BusinessProfileProps) {
  const arranged = !!variant && !!placements?.length;
  const cardSizes = new Map(arranged ? placements!.map(card=>[card.id,card.size]) : []);
  const { featured, groups } = organizeBusinessLinks(arranged ? orderCards(links,placements!) : links, featuredIds);
  const socialLinks = businessSocials(socials);
  const featuredTitle = featured.every(link => link.link_group?.trim().toLowerCase() === "featured in") ? "Featured in" : "Featured links";
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] || "").join("").toLocaleUpperCase();
  const avatar = businessDestination(avatarUrl);
  const email = typeof publicEmail === "string" && /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(publicEmail) && publicEmail.length <= 160 ? publicEmail : "";
  const contact = [...groups.values()].flat().find(link => /^contact(?:\b|$)|^email(?:\b|$)/i.test(link.title.trim()));
  const wallpaper = businessDestination(backgroundImage)?.href || defaultWall;
  const page = light ? "#edf2f7" : dark ? "#091017" : color(pageColor, "#101823");
  const badge = light ? "#242d38" : dark ? "#10141a" : color(badgeColor, "#111316");
  const accent = light ? "#314968" : dark ? "#a7c1df" : color(accentColor, "#aebfd6");
  const style = {
    "--bp-page": page, "--bp-ink": foreground(page), "--bp-badge": badge, "--bp-badge-ink": foreground(badge),
    "--bp-accent": accent, "--bp-wall": 'url(' + JSON.stringify(wallpaper) + ')',
  } as CSSProperties;
  const rig = useRef<HTMLDivElement>(null);
  const snow = useRef(0);
  const drag = useRef<Drag | null>(null);
  const at = useRef<Offset>({ x: 0, y: 0 });
  const [offset, setOffset] = useState(at.current);
  const [scale, setScale] = useState(1);
  const [badAvatar, setBadAvatar] = useState<string>();
  const [copied, setCopied] = useState("");
  const moveTo = (next: Offset) => { at.current = next; setOffset(next); };
  const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => () => cancelAnimationFrame(snow.current), []);

  function release(from = at.current) {
    cancelAnimationFrame(snow.current);
    if (reduce() || (!from.x && !from.y)) { moveTo({ x: 0, y: 0 }); return; }
    const start = performance.now();
    function tick(time: number) {
      const t = (time - start) / 1000;
      const spring = Math.exp(-7 * t) * Math.cos(14 * t);
      if (t > .68) { moveTo({ x: 0, y: 0 }); return; }
      moveTo({ x: from.x * spring, y: from.y * spring });
      snow.current = requestAnimationFrame(tick);
    }
    snow.current = requestAnimationFrame(tick);
  }
  function pointerDown(event: ReactPointerEvent<HTMLButtonElement>, type: Drag["type"]) {
    if (!event.isPrimary || event.button !== 0) return;
    cancelAnimationFrame(snow.current);
    if (type === "move") moveTo({ x: 0, y: 0 });
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, startScale: scale, type };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (active?.id !== event.pointerId) return;
    const x = event.clientX - active.x;
    const y = event.clientY - active.y;
    if (active.type === "resize") {
      setScale(clamp(active.startScale + (x + y) / 350, .78, 1.18));
      return;
    }
    const width = rig.current?.clientWidth ?? 300;
    const side = Math.max(24, Math.min(145, (width - 146) / 2));
    moveTo({ x: clamp(x * .88, -side, side), y: clamp(y * .78, -40, 110) });
  }
  function pointerEnd(event: ReactPointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== event.pointerId) return;
    const moving = drag.current.type === "move";
    drag.current = null;
    if (moving) release();
  }

  const cord = `M 0 0 Q ${offset.x * .12} 67 ${offset.x} ${Math.max(108, 148 + offset.y)}`;
  const transform = `translate(${offset.x}px,${offset.y}px) rotate(${clamp(offset.x / 8, -15, 15)}deg) scale(${scale})`;
  return (
    <div className="stl-business-profile" data-variant={variant} data-preview-wide={previewWide || undefined} style={style} data-dark={dark || undefined} data-light={light || undefined} data-preview={preview || undefined} data-image-only={imageOnly || undefined}>
      <div className="stl-business-wallpaper" aria-hidden="true" />
      <header className="stl-business-hero">
        {!preview && <h1 className="sr-only">{name}</h1>}
        <div ref={rig} className="stl-business-rig">
          <svg className="stl-business-cord" width="4" height="2" aria-hidden="true" overflow="visible">
            <path d={cord} className="stl-business-cord-shadow" />
            <path d={cord} className="stl-business-cord-band" />
            <path d={cord} className="stl-business-cord-seam" />
          </svg>
          <div className="stl-business-badge-object" style={{ transform }} data-scale={scale.toFixed(2)}>
            <span className="stl-business-metal" aria-hidden="true" />
            <button type="button" className="stl-business-badge-face" aria-label="Drag or swing profile badge"
              onPointerDown={e => pointerDown(e, "move")} onPointerMove={pointerMove} onPointerUp={pointerEnd}
              onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd}
              onClick={e => { if (e.detail === 0 && !reduce()) release({ x: 26, y: 12 }); }}>
              <span className="stl-business-badge-top" aria-hidden="true"><span>SHARE THE LINK</span><span>BUSINESS</span></span>
              <span className="stl-business-portrait" aria-hidden="true">
                {avatar && badAvatar !== avatar.href
                  ? <img src={avatar.href} alt="" onError={() => setBadAvatar(avatar.href)} draggable={false} />
                  : <span>{initials || "STL"}</span>}
              </span>
              <span className="stl-business-signature"><span>{name}</span><small>@{username}</small></span>
            </button>
            <button type="button" className="stl-business-grip" title="Drag to resize the badge" aria-label="Resize profile badge"
              onPointerDown={e => pointerDown(e, "resize")} onPointerMove={pointerMove} onPointerUp={pointerEnd}
              onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd}
              onKeyDown={e => {
                if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home"].includes(e.key)) return;
                e.preventDefault();
                e.stopPropagation();
                setScale(current => e.key === "Home" ? 1 : clamp(current + (e.key === "ArrowLeft" || e.key === "ArrowDown" ? -.06 : .06), .78, 1.18));
              }}
              onClick={e => { if (e.detail === 0) setScale(current => current >= 1.17 ? 1 : clamp(current + .06, .78, 1.18)); }}>
              <MoveDiagonal2 size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
        {socialLinks.length > 0 && <ul aria-label="Social and website links" className="stl-business-socials">
          {socialLinks.map(({ label, href }) => {
            const Icon = iconBySocial[label as keyof typeof iconBySocial] || Globe;
            return <li key={label}>{preview ? <span title={label}><Icon aria-hidden="true" size={22} /></span> :
              <a href={href} title={label} aria-label={label} target="_blank" rel="noopener noreferrer"><Icon aria-hidden="true" size={22} /></a>}</li>;
          })}
        </ul>}
        {email ? <div className="stl-business-contact">
          {preview ? <span>{email}</span> : <>
            <a href={`mailto:${encodeURIComponent(email).replace(/%40/g, "@")}`}>{email}</a>
            <button type="button" aria-label="Copy email address" onClick={async () => {
              try { await navigator.clipboard.writeText(email); setCopied("Email copied"); }
              catch { setCopied("Couldn’t copy. Use the email link instead."); }
            }}><Copy size={18} aria-hidden="true" /></button><Mail size={18} aria-hidden="true" />
          </>}
        </div> : contact && <div className="stl-business-contact">
          {preview ? <span>{contact.title}</span> : <a href={contact.destination.href} target="_blank" rel="noopener noreferrer" onClick={() => onVisit?.(contact.id)}>{contact.title}<ArrowUpRight size={17} aria-hidden="true" /></a>}
        </div>}
        <span className="sr-only" role="status">{copied}</span>
        {bio && <p className="stl-business-bio">{bio}</p>}
      </header>
      {featured.length > 0 && (
        <section className="stl-business-section stl-business-press">
          <h2>{featuredTitle}</h2>
          <ul className="stl-business-rail">
            {featured.map(link => {
              const thumbnail = businessDestination(link.thumbnail_url);
              const content = <>
                <span className="stl-business-story-art">{thumbnail ? <img src={thumbnail.href} alt="" loading="lazy" /> : <ImageIcon size={23} aria-hidden="true" />}</span>
                <span className="stl-business-story-copy">
                  <span className="stl-business-domain">{link.destination.hostname.replace(/^www\./i, "")}</span>
                  <span className="stl-business-story-title">{link.title}<ArrowUpRight size={17} aria-hidden="true" /></span>
                </span>
              </>;
              return <li key={link.id} data-card-size={cardSizes.get(link.id)}>{preview ? <div className="stl-business-story">{content}</div> : (
                <a className="stl-business-story" href={link.destination.href} target="_blank" rel="noopener noreferrer" onClick={() => onVisit?.(link.id)}>{content}</a>
              )}</li>;
            })}
          </ul>
        </section>
      )}
      {[...groups].map(([label, entries]) => (
        <section className="stl-business-section" key={label}>
          <h2>{label}</h2>
          <ul className="stl-business-links" data-card-arranged={arranged || undefined}>
            {entries.map(link => {
              const content = <><span>{link.title}</span><ArrowUpRight size={17} aria-hidden="true" /></>;
              return <li key={link.id} data-card-size={cardSizes.get(link.id)}>{preview ? <div>{content}</div> : <a href={link.destination.href} target="_blank" rel="noopener noreferrer" onClick={() => onVisit?.(link.id)}>{content}</a>}</li>;
            })}
          </ul>
        </section>
      ))}
      {preview && featured.length === 0 && (
        <p className="stl-business-preview-hint">Mark a link as featured, or place it in a “Featured in” group, to add press cards.</p>
      )}
    </div>
  );
}
