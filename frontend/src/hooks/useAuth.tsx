'use client';

import { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types';
import type { User, Session } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, username: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateAvatar: (base64: string) => Promise<boolean>;
  updateUsername: (username: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Track previous user ID to prevent unnecessary setUser calls
  const prevUserIdRef = useRef<string | null>(null);
  // Guard against concurrent refreshProfile calls
  const isRefreshingRef = useRef(false);

  const refreshProfile = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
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
    } catch (err) {
      console.error('Profile refresh error:', err);
      setProfile(null);
    } finally {
      isRefreshingRef.current = false;
    }
  }, []);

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
    // Intercept and suppress Supabase's internal AuthApiError logs for expired refresh tokens
    // which occur during background refresh attempts to keep the sign-out fully silent.
    if (typeof window !== 'undefined') {
      const originalConsoleError = console.error;
      console.error = (...args: unknown[]) => {
        const err = args[0] as Record<string, unknown> | string | undefined | null;
        // Handle both Error objects and plain strings
        const isAuthApiError = err && (
          (typeof err === 'object' && err.name === 'AuthApiError' && typeof err.message === 'string' && err.message.includes('Refresh Token')) ||
          (typeof err === 'string' && err.includes('AuthApiError') && err.includes('Refresh Token')) ||
          (typeof err === 'object' && typeof err.message === 'string' && err.message.includes('Refresh Token Not Found'))
        );
        
        if (isAuthApiError) {
          return; // Suppress silently
        }
        originalConsoleError.apply(console, args);
      };
    }

    // Get initial session — handle stale refresh tokens gracefully
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) {
        // Invalid or expired refresh token — clear session silently
        supabase.auth.signOut().catch(() => {});
        setSession(null);
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      setSession(session);
      const newUserId = session?.user?.id ?? null;
      if (newUserId !== prevUserIdRef.current) {
        prevUserIdRef.current = newUserId;
        setUser(session?.user ?? null);
      }
      if (session?.user) {
        refreshProfile();
      }
      setLoading(false);
    }).catch((err) => {
      console.warn('Failed to get session:', err);
      supabase.auth.signOut().catch(() => {});
      setSession(null);
      setUser(null);
      setProfile(null);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Handle invalid refresh token gracefully
      if (event === 'TOKEN_REFRESHED' && !session) {
        console.warn('Token refresh failed, signing out.');
        supabase.auth.signOut().catch(() => {});
        setSession(null);
        setUser(null);
        setProfile(null);
        return;
      }

      if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        setProfile(null);
        return;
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

    return () => subscription.unsubscribe();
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
      options: { data: { username } },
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
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setSession(null);
  };

  // Memoize context value to prevent unnecessary consumer re-renders
  const contextValue = useMemo(() => ({
    user, profile, session, loading,
    signIn, signUp, signOut, refreshProfile,
    updateAvatar, updateUsername, signInWithGoogle,
  }), [user, profile, session, loading, refreshProfile]);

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
