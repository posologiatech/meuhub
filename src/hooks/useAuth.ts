import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);

  const checkAdmin = useCallback(async (userId: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.rpc("has_role", {
        _user_id: userId,
        _role: "admin",
      });
      if (error) {
        console.error("has_role error:", error.message);
        return false;
      }
      return !!data;
    } catch (err) {
      console.error("checkAdmin exception:", err);
      return false;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const timeout = setTimeout(() => {
      if (mounted) { setLoading(false); setAdminChecked(true); }
    }, 5000);

    const resolve = async (s: Session | null) => {
      if (!mounted) return;
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        const admin = await checkAdmin(s.user.id);
        if (mounted) setIsAdmin(admin);
      } else {
        setIsAdmin(false);
      }
      if (mounted) { setAdminChecked(true); setLoading(false); clearTimeout(timeout); }
    };

    supabase.auth.getSession()
      .then(({ data: { session: s } }) => resolve(s))
      .catch(() => { if (mounted) { setLoading(false); setAdminChecked(true); } });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, s) => { resolve(s); }
    );

    return () => { mounted = false; clearTimeout(timeout); subscription.unsubscribe(); };
  }, [checkAdmin]);

  const signIn = async (email: string, password: string) => {
    try {
      // Race between signInWithPassword and a timeout
      const loginPromise = supabase.auth.signInWithPassword({ email, password });
      const timeoutPromise = new Promise<null>((res) => setTimeout(() => res(null), 8000));
      const result = await Promise.race([loginPromise, timeoutPromise]);

      if (result === null) {
        // signIn hung — check if session was actually created
        const { data: { session: s } } = await supabase.auth.getSession();
        if (s?.user) {
          return { error: null };
        }
        return { error: new Error("Timeout ao fazer login. Tente novamente.") };
      }

      return { error: result.error };
    } catch (err: any) {
      return { error: err };
    }
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + "/health",
        scopes: "https://www.googleapis.com/auth/calendar.events",
        queryParams: { access_type: "offline", prompt: "consent" },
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
