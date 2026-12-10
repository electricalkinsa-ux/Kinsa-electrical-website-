(function () {
  "use strict";

  const settings = window.KINSA_SUPABASE_CONFIG || {};
  const sdk = window.supabase;

  if (!settings.url || !settings.publishableKey || !sdk || typeof sdk.createClient !== "function") {
    window.KINSA_SUPABASE = null;
    window.KINSA_SUPABASE_ERROR = "Supabase could not start. Check your internet connection and the Supabase CDN script.";
    console.error(window.KINSA_SUPABASE_ERROR);
    return;
  }

  window.KINSA_SUPABASE = sdk.createClient(settings.url, settings.publishableKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: "pkce"
    }
  });
})();
