import { getClient, isConfigured } from "../supabase.js";
export const authConfigured = isConfigured;
export async function getAdminContext({ redirect = true } = {}) {
  if (!isConfigured) {
    if (redirect) location.replace("/admin/login.html?error=configuration");
    return null;
  }
  const client = await getClient();
  const {
    data: { session },
    error,
  } = await client.auth.getSession();
  if (error || !session) {
    if (redirect)
      location.replace(
        `/admin/login.html?next=${encodeURIComponent(location.pathname)}`,
      );
    return null;
  }
  const admin = session.admin;
  return { client, session, admin };
}
