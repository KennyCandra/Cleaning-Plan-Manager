import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { ScanConfirmation } from '@/features/scan/ScanConfirmation';
import { ScanDetails } from '@/features/scan/ScanDetails';
import { queue, useQueuedScan } from '@/sync/queue';

/** One scan, from the checklist to the confirmation. It follows the scan's own progress in the queue. */
export default function CleaningScreen() {
  const { scanId } = useLocalSearchParams<{ scanId: string }>();
  const scan = useQueuedScan(scanId);

  // Leaving in any way, including a swipe back, ends the checklist step: the scan already counts.
  useEffect(() => () => queue.release(scanId), [scanId]);

  if (!scan) return <Redirect href="/" />;
  if (scan.step === 'details') return <ScanDetails scan={scan} />;
  return <ScanConfirmation scan={scan} />;
}
