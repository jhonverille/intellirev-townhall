import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isAuthSessionMissingError, type User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

/**
 * The signed-in person, or null while that is being checked. Sends everyone else to /login.
 *
 * This only decides which page to show. It runs in the browser, so it protects nothing by itself:
 * the database rules decide what each person can read or change.
 */
export function useSession(): User | null {
  const router = useRouter();
  const [found, setFound] = useState<User | null>(null); // from this browser, not checked yet
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // Fires on load, but also each time the browser tab is reopened. Keeping the same user object
    // then means nothing is reloaded, and nothing being typed is lost.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setFound((prev) => (prev?.id === session.user.id ? prev : session.user));
      else router.replace("/login");
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!found) return;
    let isStale = false;
    (async () => {
      const [{ error }, { data: isActive }] = await Promise.all([supabase.auth.getUser(), supabase.rpc("is_active_user")]);
      if (isStale) return;
      // Ended somewhere else: a changed password, or a deleted account.
      const isEnded = !!error && (isAuthSessionMissingError(error) || error.status === 401 || error.status === 403);
      // Deactivated accounts, and new ones an admin has not activated yet.
      if (isEnded || isActive === false) {
        await supabase.auth.signOut({ scope: "local" });
        router.replace(isEnded ? "/login" : "/login?reason=inactive");
        return;
      }
      // If the check itself failed, let the page load; the database rules still refuse all data.
      setUser(found);
    })();
    return () => { isStale = true; };
  }, [found, router]);

  return user;
}
