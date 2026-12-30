import { Platform } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authenticatedRequest, authenticatedMultipartRequest, publicRequest } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';
import { registerPushDevice, unregisterPushDevice } from '@/services/pushNotifications';

export type AuthUser = {
  id: string;
  _id?: string;
  name: string;
  nickname: string;
  email: string;
  avatarUrl?: string;
  bio?: string;
  role: 'admin' | 'player';
  createdAt?: string;
};
type AuthTokens = { user: AuthUser; accessToken: string; refreshToken: string };
type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: { name: string; nickname: string; email: string; password: string; invitationToken?: string }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
  updateProfile: (input: { name: string; nickname: string; bio: string }) => Promise<void>;
  uploadAvatar: (asset: { uri: string; fileName?: string | null; mimeType?: string | null; file?: File | null }) => Promise<void>;
};
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: React.PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback(async (session: AuthTokens) => {
    await tokenStorage.save(session.accessToken, session.refreshToken);
    setUser(session.user);
  }, []);

  const refreshSession = useCallback(async () => {
    const refreshToken = await tokenStorage.getRefresh();
    if (!refreshToken) return false;
    try {
      const session = await publicRequest<AuthTokens>('/auth/refresh', { refreshToken });
      await applySession(session);
      return true;
    } catch {
      await tokenStorage.clear();
      setUser(null);
      return false;
    }
  }, [applySession]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const refreshToken = await tokenStorage.getRefresh();
        if (!refreshToken) return;
        const session = await publicRequest<AuthTokens>('/auth/refresh', { refreshToken });
        if (active) await applySession(session);
      } catch {
        await tokenStorage.clear();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [applySession]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const accessToken = await tokenStorage.getAccess();
      if (!accessToken || !active) return;
      try {
        await registerPushDevice(accessToken);
      } catch (error) {
        // O login não deve falhar caso o usuário negue permissões ou o push esteja indisponível.
        console.warn('[push] Não foi possível registrar este dispositivo:', error);
      }
    })();
    return () => { active = false; };
  }, [user?.id]);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await publicRequest<AuthTokens>('/auth/login', { email: email.trim().toLowerCase(), password });
    await applySession(session);
  }, [applySession]);

  const signUp = useCallback(async (input: { name: string; nickname: string; email: string; password: string; invitationToken?: string }) => {
    const session = await publicRequest<AuthTokens>('/auth/register', {
      ...input,
      name: input.name.trim(),
      nickname: input.nickname.trim(),
      email: input.email.trim().toLowerCase(),
      ...(input.invitationToken ? { invitationToken: input.invitationToken.trim() } : {}),
    });
    await applySession(session);
  }, [applySession]);

  const updateProfile = useCallback(async (input: { name: string; nickname: string; bio: string }) => {
    const token = await tokenStorage.getAccess();
    if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
    const updated = await authenticatedRequest<AuthUser>('/users/me', token, {
      method: 'PATCH',
      body: { name: input.name.trim(), nickname: input.nickname.trim(), bio: input.bio.trim() },
    });
    setUser(current => current ? { ...current, ...updated } : updated);
  }, []);

  const uploadAvatar = useCallback(async (asset: { uri: string; fileName?: string | null; mimeType?: string | null; file?: File | null }) => {
    const token = await tokenStorage.getAccess();
    if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
    const form = new FormData();
    if (Platform.OS === 'web') {
      const file = asset.file ?? await (await fetch(asset.uri)).blob();
      form.append('image', file, asset.fileName || 'avatar.jpg');
    } else {
      form.append('image', {
        uri: asset.uri,
        name: asset.fileName || 'avatar.jpg',
        type: asset.mimeType || 'image/jpeg',
      } as any);
    }
    const updated = await authenticatedMultipartRequest<AuthUser>('/users/me/avatar', token, form);
    setUser(current => current ? { ...current, ...updated } : updated);
  }, []);

  const signOut = useCallback(async () => {
    const accessToken = await tokenStorage.getAccess();
    const refreshToken = await tokenStorage.getRefresh();
    if (accessToken) {
      try {
        await unregisterPushDevice(accessToken);
      } catch (error) {
        console.warn('[push] Não foi possível desregistrar o dispositivo:', error);
      }
      try {
        await authenticatedRequest('/auth/logout', accessToken, { method: 'POST', body: { refreshToken } });
      } catch {
        // A sessão expirada também deve ser removida localmente.
      }
    }
    await tokenStorage.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, signIn, signUp, signOut, refreshSession, updateProfile, uploadAvatar }), [user, loading, signIn, signUp, signOut, refreshSession, updateProfile, uploadAvatar]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  return context;
}
