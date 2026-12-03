type ReadAdminRole = (userId: string) => Promise<string | null>;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// This check must receive a server-verified auth user ID, never a request-body ID
// or a public profile handle. The role reader must use the server-side database.
export async function hasComplimentaryAdminAccess(
  userId: string,
  configuredUserId: string | undefined,
  readRole: ReadAdminRole,
): Promise<boolean> {
  if (!configuredUserId || !uuid.test(configuredUserId) || userId !== configuredUserId.toLowerCase()) return false;
  try {
    return (await readRole(userId)) === "super_admin";
  } catch {
    return false;
  }
}
