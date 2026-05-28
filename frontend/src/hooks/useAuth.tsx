'use client';

import { createContext, useContext, useEffect, useState, useRef, useCallback, ReactNode } from 'react';
import { supabase, supabaseUrl } from '@/lib/supabase';
import {
  clearSupabaseAuthStorage,
  isInvalidRefreshTokenError,
  isJwtLikeToken,
} from '@/lib/supabase-auth';
import { admin2FALogout } from '@/lib/api';
import type { Profile } from '@/types';
import type { User, Session } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, username: string) => Promise<{ error?: string }>;
  resendConfirmationEmail: (email: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateAvatar: (base64: string) => Promise<boolean>;
  updateUsername: (username: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getEmailRedirectTo(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}/auth/callback`;
}

function startSupabaseAutoRefresh(): void {
  if (typeof window === 'undefined') return;
  supabase.auth.startAutoRefresh();
}

function stopSupabaseAutoRefresh(): void {
  if (typeof window === 'undefined') return;
  supabase.auth.stopAutoRefresh();
}

function isSessionNearExpiry(session: Session): boolean {
  return typeof session.expires_at === 'number'
    && session.expires_at <= Math.floor(Date.now() / 1000) + 30;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Track previous user ID to prevent unnecessary setUser calls
  const prevUserIdRef = useRef<string | null>(null);
  // Guard against concurrent refreshProfile calls
  const isRefreshingRef = useRef(false);

  const clearAuthState = useCallback(() => {
    stopSupabaseAutoRefresh();
    clearSupabaseAuthStorage(supabaseUrl);
    prevUserIdRef.current = null;
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    try {
      const { data: { user: currentUser }, error } = await supabase.auth.getUser();
      if (error) {
        if (isInvalidRefreshTokenError(error)) {
          clearAuthState();
        } else {
          console.error('Profile auth lookup error:', error);
          setProfile(null);
        }
        return;
      }
      if (!currentUser) { setProfile(null); return; }

      // Fetch profile using the backend API
      const { fetchProfile } = await import('@/lib/api');
      const profileData = await fetchProfile();

      if (!profileData) {
        console.error('Profile fetch error from API');
        setProfile(null);
      } else {
        setProfile(profileData);
      }
    } catch (err: unknown) {
      if (isInvalidRefreshTokenError(err)) {
        clearAuthState();
        return;
      }
      console.error('Profile refresh error:', err);
      setProfile(null);
    } finally {
      isRefreshingRef.current = false;
    }
  }, [clearAuthState]);

  const updateAvatar = async (base64: string): Promise<boolean> => {
    if (!user) return false;
    const { updateProfile } = await import('@/lib/api');
    const profile = await updateProfile({ avatar: base64 });
    if (!profile) {
      console.error('Avatar update error');
      return false;
    }
    await refreshProfile();
    return true;
  };

  const updateUsername = async (username: string): Promise<boolean> => {
    if (!user) return false;
    const { updateProfile } = await import('@/lib/api');
    const profile = await updateProfile({ username });
    if (!profile) {
      console.error('Username update error');
      return false;
    }
    await refreshProfile();
    return true;
  };

  useEffect(() => {
    async function initializeSession() {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          clearAuthState();
          return;
        }

        let activeSession = session;
        if (activeSession?.access_token && !isJwtLikeToken(activeSession.access_token)) {
          clearAuthState();
          return;
        }

        if (activeSession && isSessionNearExpiry(activeSession)) {
          const { data, error: refreshError } = await supabase.auth.refreshSession(activeSession);
          if (refreshError) {
            clearAuthState();
            return;
          }
          activeSession = data.session;
        }

        if (activeSession?.access_token && !isJwtLikeToken(activeSession.access_token)) {
          clearAuthState();
          return;
        }

        if (activeSession) {
          startSupabaseAutoRefresh();
        }
        setSession(activeSession);
        const newUserId = activeSession?.user?.id ?? null;
        if (newUserId !== prevUserIdRef.current) {
          prevUserIdRef.current = newUserId;
          setUser(activeSession?.user ?? null);
        }
        if (activeSession?.user) {
          refreshProfile();
        }
      } catch (err: unknown) {
        if (!isInvalidRefreshTokenError(err)) {
          console.warn('Failed to get session:', err);
        }
        clearAuthState();
      } finally {
        setLoading(false);
      }
    }

    void initializeSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Handle invalid refresh token gracefully
      if (event === 'TOKEN_REFRESHED' && !session) {
        clearAuthState();
        return;
      }

      if (event === 'SIGNED_OUT') {
        clearAuthState();
        return;
      }

      if (session?.access_token && !isJwtLikeToken(session.access_token)) {
        clearAuthState();
        return;
      }

      if (session) {
        startSupabaseAutoRefresh();
      }

      setSession(session);
      const newUserId = session?.user?.id ?? null;
      // Only update user state when the actual user identity changes
      if (newUserId !== prevUserIdRef.current) {
        prevUserIdRef.current = newUserId;
        setUser(session?.user ?? null);
        if (session?.user) {
          refreshProfile();
        } else {
          setProfile(null);
        }
      }
    });

    return () => {
      subscription.unsubscribe();
      stopSupabaseAutoRefresh();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  };

  const signUp = async (email: string, password: string, username: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
        emailRedirectTo: getEmailRedirectTo(),
      },
    });
    if (error) return { error: error.message };
    return {};
  };

  const resendConfirmationEmail = async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: getEmailRedirectTo(),
      },
    });
    if (error) return { error: error.message };
    return {};
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`
      }
    });
    if (error) console.error('Error signing in with Google:', error.message);
  };

  const signOut = async () => {
    if (profile?.role === 'admin') {
      try {
        await admin2FALogout();
      } catch (e) {
        console.error('Failed to logout 2FA session', e);
      }
    }
    try {
      const { error } = await supabase.auth.signOut();
      if (error && !isInvalidRefreshTokenError(error)) {
        console.error('Failed to sign out', error);
      }
    } catch (error: unknown) {
      if (!isInvalidRefreshTokenError(error)) {
        console.error('Failed to sign out', error);
      }
    }
    clearAuthState();
  };

  const contextValue = {
    user, profile, session, loading,
    signIn, signUp, signOut, refreshProfile,
    updateAvatar, updateUsername, signInWithGoogle,
    resendConfirmationEmail,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
