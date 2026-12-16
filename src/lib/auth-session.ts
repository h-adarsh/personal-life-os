import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/auth";

export const getAuthenticatedSession = cache(async () => {
  const reqHeaders = await headers();
  try {
    return await auth.api.getSession({ headers: reqHeaders });
  } catch (firstError) {
    // Retry once on transient Supabase pooler hiccups before falling back cleanly
    try {
      await new Promise((resolve) => setTimeout(resolve, 150));
      return await auth.api.getSession({ headers: reqHeaders });
    } catch (retryError) {
      console.error(
        "[AuthSession] getSession failed after retry:",
        retryError ?? firstError,
      );
      return null;
    }
  }
});
