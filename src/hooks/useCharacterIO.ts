'use client';

import { useState, useCallback, type MutableRefObject } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  CharacterData,
  createDefaultCharacter,
  createExampleWarrior,
  createExampleWizard,
  normalizeCharacterData,
  serializeCharacterForExport,
} from '@/lib/dnd-types';
import type { PendingReplaceAction } from './useModalState';

interface UseCharacterIOOptions {
  char: CharacterData;
  portraitUrl: string | null;
  user: User | null;
  latestLocalRef: MutableRefObject<{ char: CharacterData; portraitUrl: string | null }>;
  setChar: React.Dispatch<React.SetStateAction<CharacterData>>;
  setPortraitUrl: React.Dispatch<React.SetStateAction<string | null>>;
  setPendingReplace: React.Dispatch<React.SetStateAction<PendingReplaceAction | null>>;
  setShowTemplates: (v: boolean) => void;
  setShowShareModal: (v: boolean) => void;
  showToast: (title: string, description: string) => void;
  resetCloudForFreshSheet: () => void;
  resetCloudAfterClear: (defaultChar: CharacterData) => void;
}

export function useCharacterIO({
  char,
  portraitUrl,
  user,
  latestLocalRef,
  setChar,
  setPortraitUrl,
  setPendingReplace,
  setShowTemplates,
  setShowShareModal,
  showToast,
  resetCloudForFreshSheet,
  resetCloudAfterClear,
}: UseCharacterIOOptions) {
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleExport = useCallback(async () => {
    try {
      const r = await fetch('/api/export-docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...char, _portraitUrl: portraitUrl }),
      });
      if (!r.ok) throw new Error('Ошибка');
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DnD5e_${char.name || 'Персонаж'}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Экспорт', 'DOCX сохранён');
    } catch (err: any) {
      showToast('Ошибка', err.message);
    }
  }, [char, portraitUrl, showToast]);

  const handleExportPdf = useCallback(async () => {
    setIsExportingPdf(true);
    try {
      showToast('Генерация PDF', 'Заполняем интерактивный бланк D&D 5e…');
      const r = await fetch('/api/export-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(char),
      });
      if (!r.ok) {
        const errJson = await r.json().catch(() => ({}));
        throw new Error(errJson?.error || 'Сбой формирования PDF');
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const cleanName = (char.name || 'Персонаж').replace(/[\\/:*?"<>|]/g, '_');
      const className = char.className || 'Герой';
      const level = char.level || 1;
      a.href = url;
      a.download = `DnD5e_${cleanName}_${className}${level}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Печать PDF', 'Интерактивный бланк (5 стр.) скачан');
    } catch (err: any) {
      console.error('PDF export error:', err);
      showToast('Ошибка PDF', err.message || 'Не удалось сформировать PDF');
    } finally {
      setIsExportingPdf(false);
    }
  }, [char, showToast]);

  const confirmReplace = useCallback(
    (
      cfg: { title: string; message: string; confirmLabel?: string },
      run: () => void
    ) => {
      const current = latestLocalRef.current.char;
      const untouched = JSON.stringify(current) === JSON.stringify(createDefaultCharacter());
      if (untouched) {
        run();
        return;
      }
      setPendingReplace({
        title: cfg.title,
        message: cfg.message,
        confirmLabel: cfg.confirmLabel ?? 'Заменить',
        run,
      });
    },
    [latestLocalRef, setPendingReplace]
  );

  const startFreshSheet = useCallback(
    (next: CharacterData, portrait: string | null) => {
      setChar(next);
      setPortraitUrl(portrait);
      resetCloudForFreshSheet();
    },
    [setChar, setPortraitUrl, resetCloudForFreshSheet]
  );

  const handleLoadExample = useCallback(
    (type: 'warrior' | 'wizard') => {
      confirmReplace(
        {
          title: 'Заменить текущий лист примером?',
          message:
            'Текущий лист будет заменён готовым примером. Облачная копия текущего героя не изменится.',
        },
        () => {
          startFreshSheet(
            type === 'warrior' ? createExampleWarrior() : createExampleWizard(),
            null
          );
          showToast('Загружено', type === 'warrior' ? 'Воин 5 ур.' : 'Волшебник 5 ур.');
        }
      );
    },
    [showToast, confirmReplace, startFreshSheet]
  );

  const performReset = useCallback(() => {
    const defaultChar = createDefaultCharacter();
    setChar(defaultChar);
    setPortraitUrl(null);
    localStorage.removeItem('dnd5e_portrait');
    resetCloudAfterClear(defaultChar);
    showToast('Сброшено', 'Данные очищены');
  }, [setChar, setPortraitUrl, resetCloudAfterClear, showToast]);

  const handleReset = useCallback(() => {
    confirmReplace(
      {
        title: 'Очистить лист персонажа?',
        message: user
          ? 'Лист будет сброшен к чистому 1-му уровню. Сохранённая в облаке копия героя останется в списке «Мои персонажи».'
          : 'Лист будет сброшен к чистому 1-му уровню. Вы не вошли в аккаунт, поэтому вернуть его будет нельзя — сначала скачайте JSON, если он нужен.',
        confirmLabel: 'Сбросить',
      },
      performReset
    );
  }, [confirmReplace, performReset, user]);

  const handleApplyTemplate = useCallback(
    async (templateId: string) => {
      const { CLASS_TEMPLATES, applyClassTemplate } = await import('@/lib/class-templates');
      const template = CLASS_TEMPLATES.find(t => t.id === templateId);
      setShowTemplates(false);
      confirmReplace(
        {
          title: 'Применить шаблон?',
          message:
            'Текущий лист будет заменён шаблоном 1-го уровня. Облачная копия текущего героя не изменится.',
          confirmLabel: 'Применить',
        },
        () => {
          startFreshSheet(applyClassTemplate(templateId), null);
          showToast(
            `${template?.emoji || ''} ${template?.name || ''}`,
            'Шаблон применён — 1 уровень'
          );
        }
      );
    },
    [showToast, confirmReplace, startFreshSheet, setShowTemplates]
  );

  const handleSaveJSON = useCallback(() => {
    const exportData = serializeCharacterForExport(char);
    const data = JSON.stringify(exportData, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DnD5e_${char.name || 'Персонаж'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Сохранено', 'JSON файл скачан');
  }, [char, showToast]);

  const handleLoadJSON = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = e => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        showToast('Ошибка', 'Файл слишком большой (макс. 5 МБ)');
        return;
      }
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const raw = JSON.parse(ev.target?.result as string);
          const merged = normalizeCharacterData(raw);
          confirmReplace(
            {
              title: 'Загрузить лист из файла?',
              message: `«${merged.name || 'Персонаж'}» из файла заменит текущий лист. Облачная копия текущего героя не изменится: загруженный лист сохранится в облаке как отдельный.`,
              confirmLabel: 'Загрузить',
            },
            () => {
              startFreshSheet(merged, null);
              showToast('Загружено', merged.name || 'Персонаж загружен из JSON');
            }
          );
        } catch {
          showToast('Ошибка', 'Не удалось прочитать JSON файл');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, [showToast, confirmReplace, startFreshSheet]);

  const handleShare = useCallback(() => {
    setShowShareModal(true);
  }, [setShowShareModal]);

  return {
    isExportingPdf,
    confirmReplace,
    startFreshSheet,
    performReset,
    handleExport,
    handleExportPdf,
    handleLoadExample,
    handleReset,
    handleApplyTemplate,
    handleSaveJSON,
    handleLoadJSON,
    handleShare,
  };
}
