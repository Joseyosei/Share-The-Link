import { ArrowUpRight, BriefcaseBusiness, Image as ImageIcon } from "lucide-react";
import { useRef, useState } from "react";
import { businessDestination, businessSocials, organizeBusinessLinks, type BusinessProfileLink } from "@/lib/business-profile";
import "./business-profile.css";

interface BusinessProfileProps {
  name: string;
  username: string;
  bio?: string;
  avatarUrl?: string;
  socials?: Parameters<typeof businessSocials>[0];
  links: readonly BusinessProfileLink[];
  featuredIds?: readonly string[];
  dark?: boolean;
  preview?: boolean;
  onVisit?: (id: string) => void;
}

export function BusinessProfile({ name, username, bio, avatarUrl, socials, links, featuredIds, dark, preview, onVisit }: BusinessProfileProps) {
  const { featured, groups } = organizeBusinessLinks(links, featuredIds);
  const socialLinks = businessSocials(socials);
  const featuredTitle = featured.every(link => link.link_group?.trim().toLowerCase() === "featured in") ? "Featured in" : "Featured links";
  const initials = Array.from(name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] || "").join("")).join("").toLocaleUpperCase();
  const avatar = businessDestination(avatarUrl);
  const badge = useRef<HTMLSpanElement>(null);
  const [badAvatar, setBadAvatar] = useState<string>();
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const swing = useRef<Animation | null>(null);
  const canMove = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div className="stl-business-profile" data-dark={dark || undefined} data-preview={preview || undefined}>
      <header className="stl-business-hero">
        <div className="stl-business-badge-stage">
          <button type="button" aria-label="Swing profile badge" className="stl-business-badge-trigger"
            onPointerDown={event => {
              if (event.pointerType !== "mouse" || event.button !== 0 || !canMove()) return;
              swing.current?.cancel();
              drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={event => {
              if (drag.current?.id !== event.pointerId || !badge.current) return;
              const dx = Math.max(-35, Math.min(35, event.clientX - drag.current.x));
              const dy = Math.max(-10, Math.min(26, event.clientY - drag.current.y));
              badge.current.style.transform = `translate(${dx * 0.5}px, ${dy}px) rotate(${dx * 0.4 - 5}deg)`;
            }}
            onLostPointerCapture={() => {
              drag.current = null;
              badge.current?.style.removeProperty("transform");
            }}
            onClick={() => {
              if (!canMove() || !badge.current?.animate) return;
              swing.current?.cancel();
              swing.current = badge.current.animate(
                [{ transform: "rotate(-5deg)" }, { transform: "rotate(11deg) translateY(5px)" }, { transform: "rotate(-9deg)" }, { transform: "rotate(-5deg)" }],
                { duration: 610, easing: "ease-out" },
              );
            }}>
            <span className="stl-business-badge" ref={badge} aria-hidden="true">
              <span className="stl-business-lanyard" />
              <span className="stl-business-badge-face">
                <span className="stl-business-badge-label"><BriefcaseBusiness size={13} /> PROFILE PASS</span>
                <span className="stl-business-portrait">
                  {avatar && badAvatar !== avatar.href ? (
                    <img src={avatar.href} alt="" onError={() => setBadAvatar(avatar.href)} draggable={false} />
                  ) : initials}
                </span>
                <span className="stl-business-badge-handle">@{username}</span>
              </span>
            </span>
          </button>
        </div>
        <div className="stl-business-identity">
          <span className="stl-business-eyebrow">BUSINESS PROFILE</span>
          {preview ? <p className="stl-business-name">{name}</p> : <h1 className="stl-business-name">{name}</h1>}
          {bio && <p className="stl-business-bio">{bio}</p>}
          {socialLinks.length > 0 && (
            <ul aria-label="Social and website links" className="stl-business-socials">
              {socialLinks.map(({ label, href }) => (
                <li key={label}>{preview ? <span>{label}</span> : <a href={href} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight size={13} aria-hidden="true" /></a>}</li>
              ))}
            </ul>
          )}
        </div>
      </header>
      {featured.length > 0 && (
        <section className="stl-business-section">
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
              return <li key={link.id}>{preview ? <div className="stl-business-story">{content}</div> : (
                <a className="stl-business-story" href={link.destination.href} target="_blank" rel="noopener noreferrer" onClick={() => onVisit?.(link.id)}>{content}</a>
              )}</li>;
            })}
          </ul>
        </section>
      )}
      {[...groups].map(([label, entries]) => (
        <section className="stl-business-section" key={label}>
          <h2>{label}</h2>
          <ul className="stl-business-links">
            {entries.map(link => {
              const content = <><span>{link.title}</span><ArrowUpRight size={17} aria-hidden="true" /></>;
              return <li key={link.id}>{preview ? <div>{content}</div> : <a href={link.destination.href} target="_blank" rel="noopener noreferrer" onClick={() => onVisit?.(link.id)}>{content}</a>}</li>;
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
