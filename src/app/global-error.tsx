'use client';

import { CrashScreen } from '@/components/shared/CrashScreen';

export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <html lang="ru">
      <body style={{ margin: 0 }}>
        <CrashScreen error={error} onRetry={unstable_retry} />
      </body>
    </html>
  );
}
