'use client';

import React, { useEffect, useState } from 'react';

/**
 * Экран на случай, когда лист упал при отрисовке (например, из-за испорченных данных
 * в localStorage). Без него пользователь видит белую страницу и не может ни скачать
 * свой лист, ни выйти из цикла «открыл — упало». Стили встроенные: экран должен
 * работать и в global-error, где глобальный CSS недоступен.
 */

const LOCAL_KEYS = ['dnd5e_character', 'dnd5e_portrait', 'dnd5e_cloud_sync'];

function readCharacterRaw(): string | null {
  try {
    return window.localStorage.getItem('dnd5e_character');
  } catch {
    return null;
  }
}

const buttonBase: React.CSSProperties = {
  display: 'block',
  width: '100%',
  padding: '10px 14px',
  marginTop: 10,
  borderRadius: 3,
  border: '1px solid #C9A84C',
  fontFamily: 'Georgia, serif',
  fontSize: 14,
  cursor: 'pointer',
};

export function CrashScreen({ error, onRetry }: { error: Error & { digest?: string }; onRetry: () => void }) {
  const [hasLocalSheet, setHasLocalSheet] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);

  useEffect(() => {
    console.error(error);
    setHasLocalSheet(Boolean(readCharacterRaw()));
  }, [error]);

  const downloadBackup = () => {
    const raw = readCharacterRaw();
    if (!raw) {
      setBackupError('На этом устройстве нет сохранённого листа.');
      return;
    }
    try {
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'DnD5e_backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupError(null);
    } catch (e) {
      setBackupError(`Не удалось скачать копию: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const resetLocal = () => {
    const ok = window.confirm(
      'Локальный лист на этом устройстве будет удалён. Если он сохранён в облаке, облачная копия останется. Сначала скачайте резервную копию. Продолжить?'
    );
    if (!ok) return;
    try {
      for (const key of LOCAL_KEYS) window.localStorage.removeItem(key);
    } catch (e) {
      setBackupError(`Не удалось очистить данные: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    window.location.reload();
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        background: '#2b1a0e',
        fontFamily: 'Georgia, serif',
      }}
    >
      <div
        role="alert"
        style={{
          maxWidth: 420,
          width: '100%',
          background: '#F5E6C8',
          border: '3px solid #C9A84C',
          borderRadius: 8,
          padding: 24,
          color: '#3D2012',
        }}
      >
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Что-то пошло не так</h1>
        <p style={{ fontSize: 13, marginTop: 10, lineHeight: 1.5, color: '#5C341F' }}>
          Лист не удалось отобразить. Ваши данные не удалены: они остались в браузере и в облаке (если вы
          входили в аккаунт). Попробуйте открыть лист снова. Если ошибка повторяется, скачайте резервную копию.
        </p>

        <button
          type="button"
          onClick={onRetry}
          style={{ ...buttonBase, background: 'linear-gradient(180deg, #D4B05A, #C9A84C)', color: '#3D2012', fontWeight: 700 }}
        >
          Попробовать снова
        </button>
        {hasLocalSheet && (
          <button type="button" onClick={downloadBackup} style={{ ...buttonBase, background: 'transparent', color: '#3D2012' }}>
            Скачать резервную копию листа
          </button>
        )}
        <button type="button" onClick={resetLocal} style={{ ...buttonBase, background: 'transparent', color: '#8B2500' }}>
          Очистить локальные данные и перезагрузить
        </button>

        {backupError && <p style={{ fontSize: 12, marginTop: 10, color: '#8B2500' }}>{backupError}</p>}
        {error.digest && (
          <p style={{ fontSize: 11, marginTop: 14, color: '#8B6914' }}>Код ошибки: {error.digest}</p>
        )}
      </div>
    </div>
  );
}
