'use client';

import { useState, useCallback, useEffect, useRef, type MutableRefObject } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  CharacterData,
  createDefaultCharacter,
  normalizeCharacterData,
  serializeCharacterForExport,
} from '@/lib/dnd-types';
import { isNamelessCharacter } from '@/lib/character-validation';
import { readSyncMeta, writeSyncMeta, resolveLoginSync } from '@/lib/cloud-sync-state';
import { mergeServerGameState } from '@/lib/campaign-merge';
import { copyToClipboard } from '@/lib/utils';

export interface ActiveCampaignInfo {
  campaignId: string;
  campaignName: string | null;
}

interface UseCloudSyncOptions {
  supabase: SupabaseClient;
  char: CharacterData;
  portraitUrl: string | null;
  latestLocalRef: MutableRefObject<{ char: CharacterData; portraitUrl: string | null }>;
  cloudAppliedRef: MutableRefObject<{ char: CharacterData; portraitUrl: string | null } | null>;
  isSharedImportRef: MutableRefObject<boolean>;
  setChar: React.Dispatch<React.SetStateAction<CharacterData>>;
  setPortraitUrl: React.Dispatch<React.SetStateAction<string | null>>;
  setShowCloudSaves: (v: boolean) => void;
  setShowAuth: (v: boolean) => void;
  showToast: (title: string, description: string, durationMs?: number) => void;
}

export function useCloudSync({
  supabase,
  char,
  portraitUrl,
  latestLocalRef,
  cloudAppliedRef,
  isSharedImportRef,
  setChar,
  setPortraitUrl,
  setShowCloudSaves,
  setShowAuth,
  showToast,
}: UseCloudSyncOptions) {
  const [user, setUser] = useState<User | null>(null);
  const [cloudCharacters, setCloudCharacters] = useState<any[]>([]);
  const [cloudSaveStatus, setCloudSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('saved');
  const [cloudSaveError, setCloudSaveError] = useState<string | null>(null);
  const [activeCloudCharId, setActiveCloudCharId] = useState<string | null>(null);
  const [activeCampaign, setActiveCampaign] = useState<ActiveCampaignInfo | null>(null);
  const [cloudSyncEpoch, setCloudSyncEpoch] = useState(0);
  const [retryTick, setRetryTick] = useState(0);

  const cloudSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCloudSaveRef = useRef<string>('');
  const cloudCharIdRef = useRef<string | null>(null);
  const cloudRevisionRef = useRef<number | null>(null);
  const cloudBaseRef = useRef<CharacterData | null>(null);
  const saveConflictRetriesRef = useRef(0);
  const activeCampaignRef = useRef(activeCampaign);
  useEffect(() => {
    activeCampaignRef.current = activeCampaign;
  }, [activeCampaign]);

  const cloudSaveInProgressRef = useRef(false);
  const pendingCloudSaveRef = useRef(false);
  const isCloudSyncingRef = useRef(false);
  const retryAttemptRef = useRef(0);
  const saveToCloudRef = useRef<
    ((forcedNew?: boolean) => Promise<{ ok: boolean; error?: string; id?: string; busy?: boolean }>) | null
  >(null);

  const markCloudApplied = useCallback(
    (
      appliedChar: CharacterData,
      appliedPortrait: string | null,
      cloudChar: {
        id: string;
        updated_at?: string | null;
        revision?: number | null;
        campaign_id?: string | null;
        campaign_name?: string | null;
      },
      ownerId: string | null
    ) => {
      cloudAppliedRef.current = { char: appliedChar, portraitUrl: appliedPortrait };
      cloudBaseRef.current = appliedChar;
      const revision = typeof cloudChar.revision === 'number' ? cloudChar.revision : null;
      cloudRevisionRef.current = revision;
      saveConflictRetriesRef.current = 0;
      setActiveCampaign(
        cloudChar.campaign_id
          ? { campaignId: cloudChar.campaign_id, campaignName: cloudChar.campaign_name ?? null }
          : null
      );
      writeSyncMeta(window.localStorage, {
        dirty: false,
        cloudId: cloudChar.id,
        cloudUpdatedAt: cloudChar.updated_at ?? null,
        userId: ownerId,
        cloudRevision: revision,
      });
    },
    [cloudAppliedRef]
  );

  const unlinkCloudCharacter = useCallback(() => {
    cloudCharIdRef.current = null;
    setActiveCloudCharId(null);
    cloudRevisionRef.current = null;
    cloudBaseRef.current = null;
    saveConflictRetriesRef.current = 0;
    setActiveCampaign(null);
    writeSyncMeta(window.localStorage, {
      cloudId: null,
      cloudUpdatedAt: null,
      cloudRevision: null,
    });
  }, []);

  const resetCloudForFreshSheet = useCallback(() => {
    unlinkCloudCharacter();
    lastCloudSaveRef.current = '';
    setCloudSaveStatus('idle');
    setCloudSaveError(null);
  }, [unlinkCloudCharacter]);

  const resetCloudAfterClear = useCallback(
    (defaultChar: CharacterData) => {
      unlinkCloudCharacter();
      lastCloudSaveRef.current = JSON.stringify({ ...defaultChar, _portraitUrl: null });
      setCloudSaveStatus('idle');
      setCloudSaveError(null);
      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    },
    [unlinkCloudCharacter]
  );

  const clearAuthCloudState = useCallback(() => {
    setUser(null);
    setPortraitUrl(null);
    setCloudCharacters([]);
    cloudCharIdRef.current = null;
    setActiveCloudCharId(null);
    lastCloudSaveRef.current = '';
  }, [setPortraitUrl]);

  const getAuthHeaders = useCallback(async () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }
    } catch {
      /* ignore */
    }
    return headers;
  }, [supabase]);

  const saveToCloud = useCallback(
    async (
      forcedNew = false
    ): Promise<{ ok: boolean; error?: string; id?: string; busy?: boolean }> => {
      if (isNamelessCharacter(char.name)) {
        setCloudSaveStatus('idle');
        return { ok: false, error: 'Персонаж должен иметь имя для сохранения в облаке' };
      }

      if (cloudSaveInProgressRef.current) {
        pendingCloudSaveRef.current = true;
        return { ok: false, error: 'Сохранение уже выполняется', busy: true };
      }
      cloudSaveInProgressRef.current = true;
      try {
        const headers = await getAuthHeaders();
        const targetId = forcedNew ? undefined : cloudCharIdRef.current || undefined;
        const res = await fetch('/api/characters', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            id: targetId,
            name: char.name.trim(),
            data: serializeCharacterForExport(char),
            portrait_url: portraitUrl,
            ...(targetId && cloudRevisionRef.current !== null
              ? { expectedRevision: cloudRevisionRef.current }
              : {}),
          }),
        });
        const result = await res.json().catch(() => ({}));

        if (res.status === 409 && result.conflict && result.character?.data) {
          saveConflictRetriesRef.current += 1;
          if (saveConflictRetriesRef.current <= 3) {
            const serverSheet = normalizeCharacterData(result.character.data);
            const serverRevision =
              typeof result.character.revision === 'number'
                ? result.character.revision
                : null;
            cloudRevisionRef.current = serverRevision;
            writeSyncMeta(window.localStorage, {
              cloudRevision: serverRevision,
              cloudUpdatedAt: result.character.updated_at ?? null,
            });
            const latest = latestLocalRef.current.char;
            const merged = mergeServerGameState(latest, serverSheet, cloudBaseRef.current, {
              serverOwnsExperience: Boolean(result.character.campaign_id),
            });
            cloudBaseRef.current = serverSheet;
            setChar(merged);
            pendingCloudSaveRef.current = true;
            return {
              ok: false,
              error: 'Лист обновлён с сервера, сохраняем заново',
              busy: true,
            };
          }
          saveConflictRetriesRef.current = 0;
        }

        if (res.ok && result.character) {
          saveConflictRetriesRef.current = 0;
          cloudBaseRef.current = char;
          cloudRevisionRef.current =
            typeof result.character.revision === 'number'
              ? result.character.revision
              : null;
          setActiveCampaign(
            result.character.campaign_id
              ? {
                  campaignId: result.character.campaign_id,
                  campaignName: result.character.campaign_name ?? null,
                }
              : null
          );
          cloudCharIdRef.current = result.character.id;
          setActiveCloudCharId(result.character.id);
          const latestLocal = latestLocalRef.current;
          const stillCurrent =
            latestLocal.char === char && latestLocal.portraitUrl === portraitUrl;
          writeSyncMeta(window.localStorage, {
            cloudId: result.character.id,
            cloudUpdatedAt: result.character.updated_at ?? null,
            userId: user?.id ?? null,
            cloudRevision: cloudRevisionRef.current,
            ...(stillCurrent ? { dirty: false } : {}),
          });
          setCloudSaveError(null);
          setCloudSaveStatus('saved');
          setCloudCharacters(prev => {
            const idx = prev.findIndex((c: any) => c.id === result.character.id);
            const updatedEntry = {
              ...result.character,
              data: serializeCharacterForExport(char),
            };
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = updatedEntry;
              return next;
            }
            return [updatedEntry, ...prev];
          });
          return { ok: true, id: result.character.id };
        }

        const errorMsg = result.error || `Ошибка сервера (HTTP ${res.status})`;
        console.error('[Cloud Save Error]', res.status, errorMsg);
        setCloudSaveError(errorMsg);
        setCloudSaveStatus('error');
        return { ok: false, error: errorMsg };
      } catch (err: any) {
        console.error('[Cloud Save Network Exception]', err);
        const msg = err.message || 'Сетевая ошибка при сохранении';
        setCloudSaveError(msg);
        setCloudSaveStatus('error');
        return { ok: false, error: msg };
      } finally {
        cloudSaveInProgressRef.current = false;
        if (pendingCloudSaveRef.current) {
          pendingCloudSaveRef.current = false;
          setTimeout(() => {
            void saveToCloudRef.current?.();
          }, 100);
        }
      }
    },
    [char, portraitUrl, getAuthHeaders, user, latestLocalRef, setChar]
  );

  useEffect(() => {
    saveToCloudRef.current = saveToCloud;
  }, [saveToCloud]);

  // Debounced auto-save to cloud
  useEffect(() => {
    if (!user || isCloudSyncingRef.current) return;

    if (isNamelessCharacter(char.name)) {
      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
      setCloudSaveStatus('idle');
      return;
    }

    const snapshot = JSON.stringify({ ...char, _portraitUrl: portraitUrl });
    if (snapshot === lastCloudSaveRef.current) return;

    setCloudSaveStatus('saving');

    if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    cloudSaveTimerRef.current = setTimeout(async () => {
      if (isCloudSyncingRef.current) return;
      const res = await saveToCloud();
      if (res.ok) {
        lastCloudSaveRef.current = snapshot;
        setCloudSaveStatus('saved');
      } else if (!res.busy) {
        setCloudSaveStatus('error');
      }
    }, 400);
    return () => {
      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    };
  }, [user, char, portraitUrl, saveToCloud, cloudSyncEpoch]);

  // Exponential backoff retry after failed auto-save
  useEffect(() => {
    if (cloudSaveStatus !== 'error') {
      retryAttemptRef.current = 0;
      return;
    }
    if (!user || retryAttemptRef.current >= 5) return;
    const delay = 5000 * 2 ** retryAttemptRef.current;
    const timer = setTimeout(async () => {
      retryAttemptRef.current += 1;
      const res = await saveToCloudRef.current?.();
      if (!res?.ok) setRetryTick(t => t + 1);
    }, delay);
    return () => clearTimeout(timer);
  }, [user, cloudSaveStatus, retryTick]);

  useEffect(() => {
    const onOnline = () => {
      retryAttemptRef.current = 0;
      setRetryTick(t => t + 1);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // Warn before closing tab while edits haven't reached cloud
  useEffect(() => {
    if (!user || (cloudSaveStatus !== 'saving' && cloudSaveStatus !== 'error')) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [user, cloudSaveStatus]);

  // Auth state listener & initial cloud sync
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      const newUser = session?.user ?? null;
      setUser(newUser);
      if (newUser && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
        if (isSharedImportRef.current) {
          isSharedImportRef.current = false;
          return;
        }
        isCloudSyncingRef.current = true;
        try {
          const headers: Record<string, string> = {};
          if (session?.access_token) {
            headers['Authorization'] = `Bearer ${session.access_token}`;
          }
          const res = await fetch('/api/characters', { headers });
          const data = await res.json();
          const validCharacters = (data.characters || []).filter(
            (c: any) => !isNamelessCharacter(c.name)
          );
          const decision = resolveLoginSync<any>({
            meta: readSyncMeta(window.localStorage),
            localName: latestLocalRef.current.char.name,
            userId: newUser.id,
            cloudCharacters: validCharacters,
          });

          if (decision.action === 'keep-local') {
            cloudCharIdRef.current = decision.cloudId;
            setActiveCloudCharId(decision.cloudId);
            const linkedRow = decision.cloudId
              ? validCharacters.find((c: any) => c.id === decision.cloudId) ?? null
              : null;
            cloudRevisionRef.current =
              typeof linkedRow?.revision === 'number' ? linkedRow.revision : null;
            setActiveCampaign(
              linkedRow?.campaign_id
                ? {
                    campaignId: linkedRow.campaign_id,
                    campaignName: linkedRow.campaign_name ?? null,
                  }
                : null
            );
            if (decision.mergeFrom?.data) {
              setChar(prev =>
                mergeServerGameState(prev, normalizeCharacterData(decision.mergeFrom.data))
              );
            }
            if (!decision.cloudId) {
              writeSyncMeta(window.localStorage, {
                cloudId: null,
                cloudUpdatedAt: null,
                userId: newUser.id,
                cloudRevision: null,
              });
            }
            lastCloudSaveRef.current = '';
            setCloudSyncEpoch(epoch => epoch + 1);
            if (decision.conflict) {
              showToast(
                'Сохранено отдельной копией',
                'В облаке есть более новая версия с другого устройства — она не тронута',
                5000
              );
            } else {
              showToast(
                'Локальные правки сохранены',
                'Несинхронизированные изменения отправляются в облако',
                5000
              );
            }
          } else if (validCharacters.length > 0) {
            const latest = validCharacters[0];
            if (latest.data) {
              const normalized = normalizeCharacterData(latest.data);
              markCloudApplied(normalized, latest.portrait_url || null, latest, newUser.id);
              setChar(normalized);
              setPortraitUrl(latest.portrait_url || null);
              cloudCharIdRef.current = latest.id;
              setActiveCloudCharId(latest.id);
              lastCloudSaveRef.current = JSON.stringify({
                ...normalized,
                _portraitUrl: latest.portrait_url || null,
              });
              setCloudSaveStatus('saved');
              setCloudSaveError(null);
            }
          } else {
            lastCloudSaveRef.current = JSON.stringify({
              ...createDefaultCharacter(),
              _portraitUrl: null,
            });
            setCloudSaveStatus('idle');
          }
        } catch {
          /* keep localStorage version */
        } finally {
          isCloudSyncingRef.current = false;
        }
      } else if (!newUser) {
        isCloudSyncingRef.current = false;
      }
    });
    return () => subscription.unsubscribe();
  }, [
    supabase,
    markCloudApplied,
    isSharedImportRef,
    latestLocalRef,
    setChar,
    setPortraitUrl,
    showToast,
  ]);

  // Refresh from cloud on tab focus / visibilitychange (DM combat updates)
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const refreshFromCloud = async () => {
      if (document.visibilityState !== 'visible') return;
      const cloudId = cloudCharIdRef.current;
      if (!cloudId || isCloudSyncingRef.current || cloudSaveInProgressRef.current) return;
      if (readSyncMeta(window.localStorage).dirty) return;
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/characters?id=${encodeURIComponent(cloudId)}`, {
          headers,
        });
        if (!res.ok) return;
        const { character: row } = await res.json();
        if (cancelled || !row?.data || cloudCharIdRef.current !== cloudId) return;
        if (typeof row.revision !== 'number' || row.revision === cloudRevisionRef.current) {
          return;
        }
        if (readSyncMeta(window.localStorage).dirty) return;
        const normalized = normalizeCharacterData(row.data);
        markCloudApplied(normalized, row.portrait_url || null, row, user.id);
        lastCloudSaveRef.current = JSON.stringify({
          ...normalized,
          _portraitUrl: row.portrait_url || null,
        });
        setChar(normalized);
        setPortraitUrl(row.portrait_url || null);
        showToast('Лист обновлён после игры', 'Подтянуты хиты, ячейки заклинаний и опыт');
      } catch {
        /* network unavailable */
      }
    };
    document.addEventListener('visibilitychange', refreshFromCloud);
    window.addEventListener('focus', refreshFromCloud);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', refreshFromCloud);
      window.removeEventListener('focus', refreshFromCloud);
    };
  }, [user, getAuthHeaders, markCloudApplied, showToast, setChar, setPortraitUrl]);

  const handlePortraitUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (!file.type.startsWith('image/')) {
        showToast('Ошибка', 'Выберите файл изображения');
        return;
      }

      if (user) {
        if (file.size > 500 * 1024) {
          showToast('Ошибка', 'Файл слишком большой (макс. 500 КБ)');
          return;
        }
        const formData = new FormData();
        formData.append('file', file);
        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          const headers: Record<string, string> = {};
          if (session?.access_token) {
            headers['Authorization'] = `Bearer ${session.access_token}`;
          }
          const res = await fetch('/api/upload-portrait', {
            method: 'POST',
            headers,
            body: formData,
          });
          const data = await res.json();
          if (data.url) {
            setPortraitUrl(data.url);
            showToast('Портрет', 'Изображение загружено');
          } else {
            showToast('Ошибка', data.error || 'Не удалось загрузить');
          }
        } catch {
          showToast('Ошибка', 'Не удалось загрузить изображение');
        }
      } else {
        if (file.size > 1024 * 1024) {
          showToast('Ошибка', 'Файл слишком большой (макс. 1 МБ)');
          return;
        }
        const reader = new FileReader();
        reader.onload = ev => {
          const dataUrl = ev.target?.result as string;
          if (dataUrl) {
            setPortraitUrl(dataUrl);
            showToast('Портрет', 'Изображение сохранено');
          }
        };
        reader.readAsDataURL(file);
      }
    },
    [user, supabase, showToast, setPortraitUrl]
  );

  const handleCloudSave = useCallback(async () => {
    if (!user) {
      showToast('Ошибка', 'Войдите в аккаунт');
      return;
    }
    setCloudSaveStatus('saving');
    const res = await saveToCloud();
    if (res.ok) {
      showToast(
        'Сохранено в облако',
        `"${char.name || 'Безымянный'}" сохранён в базу данных`
      );
    } else {
      showToast('Ошибка сохранения', res.error || 'Не удалось сохранить в облако');
    }
  }, [user, saveToCloud, char.name, showToast]);

  const handleSaveAsNew = useCallback(async () => {
    if (!user) {
      showToast('Ошибка', 'Войдите в аккаунт');
      return;
    }
    setCloudSaveStatus('saving');
    const res = await saveToCloud(true);
    if (res.ok) {
      showToast(
        'Новая копия создана',
        `"${char.name || 'Безымянный'}" сохранён как отдельный персонаж`
      );
    } else {
      showToast('Ошибка сохранения', res.error || 'Не удалось создать копию');
    }
  }, [user, saveToCloud, char.name, showToast]);

  const handleCloudLoad = useCallback(async () => {
    if (!user) {
      setShowCloudSaves(true);
      return;
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/characters', { headers });
      const data = await res.json();
      if (!res.ok || data.error) {
        console.error('[Supabase Load Error]', res.status, data.error);
        showToast('Ошибка базы данных', data.error || 'Не удалось загрузить персонажей');
      } else if (data.characters) {
        setCloudCharacters(
          data.characters.filter((c: any) => !isNamelessCharacter(c.name))
        );
      }
      setShowCloudSaves(true);
    } catch (err: any) {
      console.error('[Supabase Load Network Error]', err);
      setShowCloudSaves(true);
      showToast('Внимание', 'Не удалось связаться с облаком');
    }
  }, [user, getAuthHeaders, showToast, setShowCloudSaves]);

  const loadCloudCharacter = useCallback(
    async (cloudChar: any) => {
      if (cloudChar.data) {
        const normalized = normalizeCharacterData(cloudChar.data);
        setChar(normalized);
        setPortraitUrl(cloudChar.portrait_url || null);
        if (cloudChar.id && !cloudChar.isLocal && cloudChar.id !== 'local-active') {
          markCloudApplied(
            normalized,
            cloudChar.portrait_url || null,
            cloudChar,
            user?.id ?? null
          );
          cloudCharIdRef.current = cloudChar.id;
          setActiveCloudCharId(cloudChar.id);
          lastCloudSaveRef.current = JSON.stringify({
            ...normalized,
            _portraitUrl: cloudChar.portrait_url || null,
          });
          setCloudSaveStatus('saved');
          setCloudSaveError(null);
        } else {
          resetCloudForFreshSheet();
        }
        setShowCloudSaves(false);
        showToast('Загружено', `"${cloudChar.name || normalized.name}" загружен`);
      }
    },
    [
      showToast,
      markCloudApplied,
      resetCloudForFreshSheet,
      user,
      setChar,
      setPortraitUrl,
      setShowCloudSaves,
    ]
  );

  const deleteCloudCharacter = useCallback(
    async (id: string, onResetLocal: () => void) => {
      if (id === 'local-active') {
        onResetLocal();
        setShowCloudSaves(false);
        showToast('Очищено', 'Локальный лист сброшен');
        return;
      }
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/characters', {
          method: 'DELETE',
          headers,
          body: JSON.stringify({ id }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.error) {
          showToast('Ошибка удаления', data.error || 'Не удалось удалить');
          return;
        }
        setCloudCharacters(prev => prev.filter((c: any) => c.id !== id));
        if (cloudCharIdRef.current === id) {
          unlinkCloudCharacter();
          lastCloudSaveRef.current = '';
        }
        showToast('Удалено', 'Персонаж удалён из облака');
      } catch {
        showToast('Ошибка', 'Не удалось удалить');
      }
    },
    [getAuthHeaders, showToast, unlinkCloudCharacter, setShowCloudSaves]
  );

  const handleShareCharacter = useCallback(
    async (targetChar: any) => {
      try {
        const charData = targetChar.data || targetChar;
        const exportData = serializeCharacterForExport(charData);
        const charName = targetChar.name || charData?.name || 'Безымянный';
        const charId =
          targetChar.id && !targetChar.isLocal && targetChar.id !== 'local-active'
            ? targetChar.id
            : undefined;
        const res = await fetch('/api/share', {
          method: 'POST',
          headers: await getAuthHeaders(),
          body: JSON.stringify({
            id: charId,
            name: charName,
            data: exportData,
            expiresInDays: 30,
          }),
        });
        const payload = await res.json();
        if (res.status === 401) {
          showToast('Нужен вход', 'Чтобы поделиться персонажем, войдите в аккаунт');
          setShowAuth(true);
          return;
        }
        if (!res.ok) {
          showToast('Ошибка', payload?.error || 'Не удалось создать ссылку');
          return;
        }
        const { code } = payload;
        const ok = await copyToClipboard(code);
        if (ok) {
          showToast('Код скопирован', `${code} — вставьте его в AI Dungeon Master`);
        } else {
          showToast('Код для импорта', code);
        }
      } catch (err: any) {
        showToast('Ошибка', err?.message || 'Сеть недоступна');
      }
    },
    [showToast, getAuthHeaders, setShowAuth]
  );

  return {
    user,
    cloudCharacters,
    cloudSaveStatus,
    cloudSaveError,
    activeCloudCharId,
    activeCampaign,
    activeCampaignRef,
    unlinkCloudCharacter,
    resetCloudForFreshSheet,
    resetCloudAfterClear,
    clearAuthCloudState,
    handlePortraitUpload,
    handleCloudSave,
    handleSaveAsNew,
    handleCloudLoad,
    loadCloudCharacter,
    deleteCloudCharacter,
    handleShareCharacter,
  };
}
