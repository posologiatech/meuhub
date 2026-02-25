import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);

  const checkAdmin = useCallback(async (userId: string) => {
    try {
      const rpcPromise = supabase.rpc("has_role", {
        _user_id: userId,
        _role: "admin",
      });

      const timeoutPromise = new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), 4000)
      );

      const result = await Promise.race([rpcPromise, timeoutPromise]);

      if (result === null) {
        const { data, error } = await supabase
          .from("user_roles")
          .select("id")
          .eq("user_id", userId)
          .eq("role", "admin")
          .maybeSingle();

        if (error) return false;
        return !!data;
      }

      return !!result.data;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const globalTimeout = setTimeout(() => {
      if (!mounted) return;
      setLoading(false);
      setAdminChecked(true);
    }, 7000);

    const resolveAuthState = async (s: Session | null) => {
      if (!mounted) return;

      setSession(s);
      setUser(s?.user ?? null);

      if (s?.user) {
        const admin = await checkAdmin(s.user.id);
        if (!mounted) return;
        setIsAdmin(admin);
      } else {
        setIsAdmin(false);
      }

      setAdminChecked(true);
      setLoading(false);
      clearTimeout(globalTimeout);
    };

    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession } }) => resolveAuthState(initialSession))
      .catch(() => {
        if (!mounted) return;
        setLoading(false);
        setAdminChecked(true);
        clearTimeout(globalTimeout);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        await resolveAuthState(newSession);
      }
    );

    return () => {
      mounted = false;
      clearTimeout(globalTimeout);
      subscription.unsubscribe();
    };
  }, [checkAdmin]);

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error };
    } catch (err: any) {
      return { error: err };
    }
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + "/admin",
      },
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setIsAdmin(false);
    setAdminChecked(false);
    setUser(null);
    setSession(null);
  };

  return { user, session, loading, isAdmin, adminChecked, signIn, signInWithGoogle, signOut };
}
