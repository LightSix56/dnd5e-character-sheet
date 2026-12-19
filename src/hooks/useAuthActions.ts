'use client';

import { useState, useCallback } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

interface UseAuthActionsOptions {
  supabase: SupabaseClient;
  setShowAuth: (v: boolean) => void;
  setShowSignOutModal: (v: boolean) => void;
  showToast: (title: string, description: string) => void;
  onSignedOut: () => void;
}

export function useAuthActions({
  supabase,
  setShowAuth,
  setShowSignOutModal,
  showToast,
  onSignedOut,
}: UseAuthActionsOptions) {
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleAuth = useCallback(async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const redirectUrl = `${window.location.origin}/api/auth/callback`;
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: { emailRedirectTo: redirectUrl },
        });
        if (error) throw error;
        setAuthError('Проверьте почту для подтверждения!');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;
        setShowAuth(false);
      }
    } catch (err: any) {
      setAuthError(err.message || 'Ошибка авторизации');
    } finally {
      setAuthLoading(false);
    }
  }, [supabase, authEmail, authPassword, isSignUp, setShowAuth]);

  const handleGoogleAuth = useCallback(async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback`,
          queryParams: { access_type: 'offline', prompt: 'consent' },
        },
      });
      if (error) throw error;
    } catch (err: any) {
      setAuthError(err.message || 'Ошибка авторизации');
      setAuthLoading(false);
    }
  }, [supabase]);

  const handleSignOut = useCallback(async () => {
    try {
      await supabase.auth.signOut({ scope: 'global' });
      await fetch('/api/auth/signout', { method: 'POST' });
    } catch (err) {
      console.error('Sign out error:', err);
    }
    onSignedOut();
  }, [supabase, onSignedOut]);

  const handleConfirmSignOut = useCallback(async () => {
    setShowSignOutModal(false);
    await handleSignOut();
    showToast('Выход', 'Вы успешно вышли из аккаунта');
  }, [handleSignOut, setShowSignOutModal, showToast]);

  const handleSwitchAccount = useCallback(async () => {
    setShowSignOutModal(false);
    await handleSignOut();
    setShowAuth(true);
  }, [handleSignOut, setShowAuth, setShowSignOutModal]);

  return {
    authEmail,
    setAuthEmail,
    authPassword,
    setAuthPassword,
    isSignUp,
    setIsSignUp,
    authLoading,
    authError,
    handleAuth,
    handleGoogleAuth,
    handleSignOut,
    handleConfirmSignOut,
    handleSwitchAccount,
  };
}
