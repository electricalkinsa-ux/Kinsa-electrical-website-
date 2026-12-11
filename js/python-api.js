/* KINSA Python API client. Uses the existing signed-in Supabase session. */
(function () {
  "use strict";

  const API_BASE = "https://kinsa-python-api-staging.onrender.com";

  async function request(path) {
    if (!window.KINSA_SUPABASE) {
      throw new Error("KINSA sign-in is not available.");
    }
    const sessionResult = await window.KINSA_SUPABASE.auth.getSession();
    if (sessionResult.error) throw sessionResult.error;
    const accessToken = sessionResult.data && sessionResult.data.session
      ? sessionResult.data.session.access_token
      : null;
    if (!accessToken) throw new Error("Please sign in again to continue.");

    const response = await fetch(API_BASE + path, {
      method: "GET",
      headers: { "Authorization": "Bearer " + accessToken },
      cache: "no-store"
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.detail || "KINSA service request failed (" + response.status + ").");
    }
    return payload;
  }

  window.KINSA_API = {
    getMe: () => request("/api/v1/me"),
    getInventorySummary: () => request("/api/v1/admin/inventory/summary")
  };
})();
