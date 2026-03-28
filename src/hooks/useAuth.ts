import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

type AuthState = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  adminChecked: boolean;
};

const INITIAL_STATE: AuthState = {
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  adminChecked: false,
};

let authState: AuthState = INITIAL_STATE;
let authInitialized = false;
let authTimeout: ReturnType<typeof setTimeout> | null = null;
const authListeners = new Set<(state: AuthState) => void>();
const adminCache = new Map<string, boolean>();

const emitAuthState = () => {
  authListeners.forEach((listener) => listener(authState));
};

const setAuthState = (next: Partial<AuthState>) => {
  authState = { ...authState, ...next };
  emitAuthState();
};

const checkAdmin = async (userId: string): Promise<boolean> => {
  const cached = adminCache.get(userId);
  if (cached !== undefined) return cached;

  try {
    const { data, error } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (error) {
      console.error("has_role error:", error.message);
      adminCache.set(userId, false);
      return false;
    }
    const isAdmin = !!data;
    adminCache.set(userId, isAdmin);
    return isAdmin;
  } catch (err) {
    console.error("checkAdmin exception:", err);
    adminCache.set(userId, false);
    return false;
  }
};

const resolveSession = async (session: Session | null) => {
  setAuthState({ session, user: session?.user ?? null });

  if (!session?.user) {
    setAuthState({ isAdmin: false, adminChecked: true, loading: false });
    if (authTimeout) {
      clearTimeout(authTimeout);
      authTimeout = null;
    }
    return;
  }

  const expectedUserId = session.user.id;
  const isAdmin = await checkAdmin(expectedUserId);

  if (authState.user?.id !== expectedUserId) return;

  setAuthState({ isAdmin, adminChecked: true, loading: false });
  if (authTimeout) {
    clearTimeout(authTimeout);
    authTimeout = null;
  }
};

const isOAuthCallback = () => {
  const hash = window.location.hash;
  const search = window.location.search;
  return hash.includes("access_token") || search.includes("code=");
};

const initializeAuth = () => {
  if (authInitialized) return;
  authInitialized = true;

  const oauthPending = isOAuthCallback();

  authTimeout = setTimeout(() => {
    setAuthState({ loading: false, adminChecked: true });
  }, oauthPending ? 10000 : 5000);

  // Set up the listener BEFORE getSession so we don't miss events
  supabase.auth.onAuthStateChange((_event, session) => {
    void resolveSession(session);
  });

  if (!oauthPending) {
    // Normal flow: restore session from storage
    void supabase.auth
      .getSession()
      .then(({ data: { session } }) => resolveSession(session))
      .catch(() => setAuthState({ loading: false, adminChecked: true, isAdmin: false }));
  }
  // For OAuth callbacks, we rely on onAuthStateChange to deliver the session
  // after Supabase processes the URL tokens
};

export function useAuth() {
  const [localState, setLocalState] = useState<AuthState>(authState);

  useEffect(() => {
    initializeAuth();

    const listener = (state: AuthState) => setLocalState(state);
    authListeners.add(listener);
    setLocalState(authState);

    return () => {
      authListeners.delete(listener);
    };
  }, []);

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
      },
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setAuthState({
      user: null,
      session: null,
      isAdmin: false,
      adminChecked: true,
      loading: false,
    });
  };

  return {
    user: localState.user,
    session: localState.session,
    loading: localState.loading,
    isAdmin: localState.isAdmin,
    adminChecked: localState.adminChecked,
    signIn,
    signInWithGoogle,
    signOut,
  };
}
