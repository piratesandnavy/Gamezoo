// Google / Apple sign-in. Previously provided by Lovable Cloud; now handled by PocketBase
// OAuth2 through the Supabase-compatible client (full-page redirect, same as before).
import { supabase } from "../supabase/client";

type SignInOptions = {
  redirect_uri?: string;
  extraParams?: Record<string, string>;
};

export const lovable = {
  auth: {
    signInWithOAuth: async (provider: "google" | "apple" | "microsoft", opts?: SignInOptions) => {
      return (await supabase.auth.signInWithOAuth(provider, { redirect_uri: opts?.redirect_uri })) as {
        redirected?: boolean;
        error?: Error;
      };
    },
  },
};
