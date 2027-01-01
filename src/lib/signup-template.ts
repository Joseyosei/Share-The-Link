// Signup intent is a user preference, never proof of a subscription or role.
export const SIGNUP_TEMPLATE_KEY = "stl_signup_template_v1";

export const SIGNUP_TEMPLATES = {
  creator: { name: "Creator", themeId: "agate", palette: "Agate" },
  musician: { name: "Musician", themeId: "lake", palette: "Lake" },
  photographer: { name: "Photographer", themeId: "midnight", palette: "Midnight" },
  faith: { name: "Faith", themeId: "twilight", palette: "Twilight" },
  fitness: { name: "Fitness", themeId: "grid", palette: "Grid" },
  ecommerce: { name: "Shop", themeId: "mineral", palette: "Mineral" },
  developer: { name: "Developer", themeId: "slate", palette: "Slate" },
  restaurant: { name: "Restaurant", themeId: "sand", palette: "Sand" },
  artist: { name: "Artist", themeId: "breeze", palette: "Breeze" },
  education: { name: "Educator", themeId: "lavender", palette: "Lavender" },
  nonprofit: { name: "Nonprofit", themeId: "mint", palette: "Mint" },
  travel: { name: "Travel", themeId: "serenity", palette: "Serenity" },
} as const;

export type SignupTemplateId = keyof typeof SIGNUP_TEMPLATES;
export type SignupTemplate = (typeof SIGNUP_TEMPLATES)[SignupTemplateId];

/** Do not accept a theme, layout, HTML, user ID, or other properties from a URL or metadata. */
export function signupTemplateId(value: unknown): SignupTemplateId | null {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(SIGNUP_TEMPLATES, value)
    ? value as SignupTemplateId : null;
}

export function signupTemplateMetadata(value: unknown): Record<string, string> {
  const id = signupTemplateId(value);
  return id ? { [SIGNUP_TEMPLATE_KEY]: id } : {};
}

export function pendingSignupTemplate(metadata: unknown): SignupTemplateId | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  return signupTemplateId((metadata as Record<string, unknown>)[SIGNUP_TEMPLATE_KEY]);
}

type Account = { id: string; user_metadata?: unknown };
type Appearance = { user_id: string; theme: string | null };

export interface SignupTemplatePort {
  /** Revalidate the account using Auth, not just cached browser state. */
  currentAccount: () => Promise<Account | null>;
  existingAppearance: (userId: string) => Promise<Appearance | null>;
  /** Must be an INSERT, never UPDATE or UPSERT. RLS + UNIQUE(user_id) are the concurrency guard. */
  insertAppearance: (row: {user_id: string; theme: string}) => Promise<Appearance>;
  clearIntent: (expectedUserId: string, expectedTemplate: SignupTemplateId) => Promise<void>;
}

export type SignupTemplateResult =
  | { status: "applied"; themeId: string; intentCleared: boolean }
  | { status: "existing" }
  | { status: "stale" };

async function matchingAccount(port: SignupTemplatePort, expectedUserId: string, expectedTemplate: SignupTemplateId) {
  const account = await port.currentAccount();
  return !!account && account.id === expectedUserId && pendingSignupTemplate(account.user_metadata) === expectedTemplate;
}

export async function applySignupTemplate(port: SignupTemplatePort, expectedUserId: string, selected: unknown): Promise<SignupTemplateResult> {
  const id = signupTemplateId(selected);
  if (!id || !await matchingAccount(port, expectedUserId, id)) return {status: "stale"};

  // Existing appearance is intentionally never changed, even if its theme is the default.
  if (await port.existingAppearance(expectedUserId)) return {status: "existing"};
  if (!await matchingAccount(port, expectedUserId, id)) return {status: "stale"};

  const themeId = SIGNUP_TEMPLATES[id].themeId;
  let inserted: Appearance;
  try {
    inserted = await port.insertAppearance({ user_id: expectedUserId, theme: themeId });
  } catch (error) {
    // Concurrent setup may have created the row since it was checked. Do not retry as an update.
    if ((error as {code?: string})?.code === "23505" && await port.existingAppearance(expectedUserId)) {
      return {status: "existing"};
    }
    throw error;
  }
  if (inserted.user_id !== expectedUserId || inserted.theme !== themeId) {
    throw Error("Could not confirm the saved starter palette.");
  }

  // The persisted row prevents reapplication even if clearing the intent fails.
  let intentCleared = false;
  try {
    if (await matchingAccount(port, expectedUserId, id)) {
      await port.clearIntent(expectedUserId, id);
      intentCleared = true;
    }
  } catch { /* appearance is already saved; do not claim otherwise or retry the insert */ }
  return {status: "applied", themeId, intentCleared};
}

export async function skipSignupTemplate(port: SignupTemplatePort, expectedUserId: string, selected: unknown): Promise<boolean> {
  const id = signupTemplateId(selected);
  if (!id || !await matchingAccount(port, expectedUserId, id)) return false;
  await port.clearIntent(expectedUserId, id);
  return true;
}
