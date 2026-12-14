'use client';

import { CrashScreen } from '@/components/shared/CrashScreen';

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return <CrashScreen error={error} onRetry={unstable_retry} />;
}
