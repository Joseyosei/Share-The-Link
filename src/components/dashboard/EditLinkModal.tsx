import { useState, useEffect } from "react";
import { X, Calendar, Clock, FolderOpen, Timer } from "lucide-react";
import { publicHttpsUrl } from "@/lib/social-media";
import { Button } from "@/components/ui/button";

interface EditLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (id: string, updates: { title: string; url: string; type: string; schedule_start?: string | null; schedule_end?: string | null; link_group?: string | null; thumbnail_url?: string | null; countdown_end?: string | null; countdown_label?: string | null }) => void;
  link: {
    id: string;
    title: string;
    url: string;
    type: string;
    schedule_start?: string | null;
    schedule_end?: string | null;
    link_group?: string | null;
    thumbnail_url?: string | null;
    countdown_end?: string | null;
    countdown_label?: string | null;
  } | null;
  existingGroups?: string[];
}

const linkTypes = [
  { value: "standard", label: "Standard Link" },
  { value: "product", label: "Product" },
  { value: "video", label: "Video" },
  { value: "social", label: "Social Profile" },
];

function localDateTime(value?: string | null) {
  if (!value) return "";
  const time = new Date(value);
  if (!Number.isFinite(time.getTime())) return "";
  return new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export const EditLinkModal = ({ isOpen, onClose, onSave, link, existingGroups = [] }: EditLinkModalProps) => {
  const [formData, setFormData] = useState({
    title: "",
    url: "",
    type: "standard",
    schedule_start: "",
    schedule_end: "",
    link_group: "",
    thumbnail_url: "",
    countdown_end: "",
    countdown_label: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showSchedule, setShowSchedule] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  const [showCountdown, setShowCountdown] = useState(false);

  useEffect(() => {
    if (link) {
      setFormData({
        title: link.title,
        url: link.url,
        type: link.type,
        schedule_start: localDateTime(link.schedule_start),
        schedule_end: localDateTime(link.schedule_end),
        link_group: link.link_group || "",
        thumbnail_url: link.thumbnail_url || "",
        countdown_end: localDateTime(link.countdown_end),
        countdown_label: link.countdown_label || "",
      });
      setShowSchedule(!!(link.schedule_start || link.schedule_end));
      setShowGroup(!!link.link_group);
      setShowCountdown(!!(link.countdown_end));
    }
  }, [link]);

  if (!isOpen || !link) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = "Title is required";
    }

    if (!formData.url.trim()) {
      newErrors.url = "URL is required";
    } else if (!/^https?:\/\/.+/.test(formData.url)) {
      newErrors.url = "Please enter a valid URL (starting with http:// or https://)";
    }

    if (showSchedule && formData.schedule_start && formData.schedule_end) {
      if (new Date(formData.schedule_end) <= new Date(formData.schedule_start)) {
        newErrors.schedule_end = "End date must be after start date";
      }
    }

    const coverChanged = formData.thumbnail_url !== (link.thumbnail_url || "");
    const cover = publicHttpsUrl(formData.thumbnail_url);
    if (coverChanged && formData.thumbnail_url.trim() && !cover) {
      newErrors.thumbnail_url = "Use a public HTTPS image URL.";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    onSave(link.id, {
      title: formData.title,
      url: formData.url,
      type: formData.type,
      schedule_start: showSchedule && formData.schedule_start ? new Date(formData.schedule_start).toISOString() : null,
      schedule_end: showSchedule && formData.schedule_end ? new Date(formData.schedule_end).toISOString() : null,
      link_group: showGroup && formData.link_group ? formData.link_group : null,
      ...(coverChanged ? { thumbnail_url: cover?.href ?? null } : {}),
      countdown_end: showCountdown && formData.countdown_end ? new Date(formData.countdown_end).toISOString() : null,
      countdown_label: showCountdown && formData.countdown_label ? formData.countdown_label : null,
    });
    setErrors({});
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-foreground/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md bg-card rounded-2xl shadow-2xl p-8 animate-scale-in max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-2xl font-bold text-foreground mb-6">Edit Link</h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          {link.thumbnail_url !== undefined && <div>
            <label htmlFor="edit-link-cover" className="mb-1 block text-sm font-medium">Cover image URL (optional)</label>
            <input id="edit-link-cover" name="thumbnail_url" value={formData.thumbnail_url} onChange={handleChange}
              maxLength={2048} autoComplete="off" className="w-full rounded-xl border bg-background px-3 py-2" placeholder="https://…" />
            {errors.thumbnail_url && <p role="alert" className="text-sm text-destructive">{errors.thumbnail_url}</p>}
          </div>}

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              Link Title
            </label>
            <input
              type="text"
              name="title"
              placeholder="e.g., My Portfolio"
              value={formData.title}
              onChange={handleChange}
              className={`w-full px-4 py-3 rounded-xl border-2 bg-background focus:outline-none focus:ring-2 focus:ring-primary transition-all ${
                errors.title ? "border-destructive" : "border-border"
              }`}
            />
            {errors.title && (
              <p className="text-destructive text-sm mt-1">{errors.title}</p>
            )}
          </div>

          {/* URL */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              URL
            </label>
            <input
              type="url"
              name="url"
              placeholder="https://example.com"
              value={formData.url}
              onChange={handleChange}
              className={`w-full px-4 py-3 rounded-xl border-2 bg-background focus:outline-none focus:ring-2 focus:ring-primary transition-all ${
                errors.url ? "border-destructive" : "border-border"
              }`}
            />
            {errors.url && (
              <p className="text-destructive text-sm mt-1">{errors.url}</p>
            )}
          </div>

          {/* Type */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              Link Type
            </label>
            <select
              name="type"
              value={formData.type}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-xl border-2 border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary transition-all"
            >
              {linkTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          {/* Schedule Toggle */}
          <div className="border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setShowSchedule(!showSchedule)}
              className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                showSchedule ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Calendar className="w-4 h-4" />
              Schedule Link Visibility
              {showSchedule && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Active</span>}
            </button>

            {showSchedule && (
              <div className="mt-3 space-y-3 p-3 bg-muted rounded-xl">
                <p className="text-xs text-muted-foreground">
                  Set when this link should be visible on your profile. Leave empty for always visible.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1">
                      <Clock className="w-3 h-3 inline mr-1" />
                      Start Date
                    </label>
                    <input
                      type="datetime-local"
                      name="schedule_start"
                      value={formData.schedule_start}
                      onChange={handleChange}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-foreground mb-1">
                      <Clock className="w-3 h-3 inline mr-1" />
                      End Date
                    </label>
                    <input
                      type="datetime-local"
                      name="schedule_end"
                      value={formData.schedule_end}
                      onChange={handleChange}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    {errors.schedule_end && (
                      <p className="text-destructive text-xs mt-1">{errors.schedule_end}</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Group Toggle */}
          <div className="border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setShowGroup(!showGroup)}
              className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                showGroup ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <FolderOpen className="w-4 h-4" />
              Add to Group
              {showGroup && formData.link_group && (
                <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{formData.link_group}</span>
              )}
            </button>

            {showGroup && (
              <div className="mt-3 space-y-3 p-3 bg-muted rounded-xl">
                <p className="text-xs text-muted-foreground">
                  Organize links into collapsible sections on your profile (e.g., "Music", "Social", "Merch").
                </p>
                <input
                  type="text"
                  name="link_group"
                  placeholder="e.g., Music, Social, Merch"
                  value={formData.link_group}
                  onChange={handleChange}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  list="existing-groups"
                />
                {existingGroups.length > 0 && (
                  <datalist id="existing-groups">
                    {existingGroups.map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                )}
                {existingGroups.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {existingGroups.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, link_group: g }))}
                        className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                          formData.link_group === g
                            ? "bg-primary text-white border-primary"
                            : "border-border text-muted-foreground hover:border-primary"
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Countdown Timer Toggle */}
          <div className="border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setShowCountdown(!showCountdown)}
              className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                showCountdown ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Timer className="w-4 h-4" />
              Add Countdown Timer
              {showCountdown && formData.countdown_end && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Active</span>}
            </button>

            {showCountdown && (
              <div className="mt-3 space-y-3 p-3 bg-muted rounded-xl">
                <p className="text-xs text-muted-foreground">
                  Show a countdown timer on this link (e.g., for a product launch or limited offer).
                </p>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1">
                    <Timer className="w-3 h-3 inline mr-1" />
                    Countdown ends at
                  </label>
                  <input
                    type="datetime-local"
                    name="countdown_end"
                    value={formData.countdown_end}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground mb-1">Label (optional)</label>
                  <input
                    type="text"
                    name="countdown_label"
                    placeholder="e.g., Sale ends in"
                    value={formData.countdown_label}
                    onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 py-6"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 py-6 gradient-button text-primary-foreground hover:opacity-90"
            >
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
