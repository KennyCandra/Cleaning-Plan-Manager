import type { Scan } from '@shared/api/types';
import { cleaningWindow } from '@shared/cleaning';
import { formatMoment } from '@shared/time';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useIsOnline } from '@/api/queryClient';
import { Button } from '@/components/Button';
import { DashedLine } from '@/components/DashedLine';
import { FloorPlate } from '@/components/FloorPlate';
import type { IconName } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ResultPlate, type ResultTone } from '@/components/ResultPlate';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Section';
import { RejectedTag, StatusTag } from '@/components/Tag';
import { Text } from '@/components/Text';
import type { DetailsScan, PhotoOutcome, QueuedScan, SentScan } from '@/sync/transitions';

import { EXTRA_SCAN_NOTE } from './resolveScan';

type ConfirmableScan = Exclude<QueuedScan, DetailsScan> | SentScan;

const SENT_PHOTO_NOTES: Record<PhotoOutcome, string> = {
  none: 'None',
  attached: 'Attached',
  refused: 'Not accepted',
  lost: 'Not sent',
};

/** The scan itself is fine, so these are only worth a note below the receipt. */
const PHOTO_PROBLEMS: Partial<Record<PhotoOutcome, string>> = {
  refused: 'Your scan was confirmed, but the server did not accept the photo.',
  lost: 'Your scan was confirmed, but the photo was no longer on this phone.',
};

function photoNote(scan: ConfirmableScan): string {
  if (scan.step === 'sent') return SENT_PHOTO_NOTES[scan.photo];
  if (!scan.photo) return 'None';
  return { scan: 'Waiting', photo: 'Uploading', rejected: 'Not sent' }[scan.step];
}

interface Result {
  icon: IconName;
  tone: ResultTone;
  title: string;
  message: string;
}

function resultOf(scan: ConfirmableScan, online: boolean): Result {
  switch (scan.step) {
    case 'rejected':
      return { icon: 'alert', tone: 'danger', title: 'Scan not accepted', message: `${scan.error}.` };
    case 'scan':
      return {
        icon: 'cloud',
        tone: 'pending',
        title: 'Saved on this phone',
        message: online ? 'Sending it to the server now.' : 'Your scan will sync automatically when you’re connected.',
      };
    case 'photo':
    case 'sent': {
      const { state } = scan.confirmed;
      if (state === 'extra') return { icon: 'check', tone: 'success', title: 'Scan recorded', message: EXTRA_SCAN_NOTE };
      return {
        icon: 'check',
        tone: 'success',
        title: 'Cleaning confirmed',
        message: state === 'late' ? 'This cleaning was completed after its window closed.' : 'Your cleaning is recorded.',
      };
    }
  }
}

/** Where the scan was made. The server also knows the room of a scan that this phone could not recognise. */
function placeOf({ room, step }: ConfirmableScan, confirmed: Scan | null) {
  if (room) return { name: room.name, floor: room.floor, time: cleaningWindow(room) };
  if (!confirmed) return { name: 'Room scanned', floor: null, time: step === 'rejected' ? 'Not recognised' : 'Awaiting verification' };
  const { roomName, floor, windowStart, windowEnd } = confirmed;
  return { name: roomName, floor, time: windowStart && windowEnd ? cleaningWindow({ windowStart, windowEnd }) : 'Not planned' };
}

/** Changes by itself from "saved on this phone" to "confirmed" when the scan reaches the server. */
export function ScanConfirmation({ scan }: { scan: ConfirmableScan }) {
  const online = useIsOnline();
  const { scannedAt, checklist, step } = scan;
  const confirmed = step === 'photo' || step === 'sent' ? scan.confirmed : null;
  const place = placeOf(scan, confirmed);
  const ticked = checklist.filter((item) => item.done).length;
  const result = resultOf(scan, online);
  const photoProblem = step === 'sent' && PHOTO_PROBLEMS[scan.photo];

  const goTo = (tab: '/' | '/scan') => () => {
    router.dismissAll();
    router.navigate(tab);
  };

  return (
    <Screen
      footer={
        <>
          <Button icon="scan" label="Scan another room" onPress={goTo('/scan')} />
          <Button variant="text" label="Back to rooms" onPress={goTo('/')} />
        </>
      }
    >
      <View style={styles.result} accessibilityLiveRegion="polite">
        <ResultPlate icon={result.icon} tone={result.tone} />
        <Text variant="title" accessibilityRole="header" style={styles.title}>
          {result.title}
        </Text>
        <Text variant="detail" tone="secondary" style={styles.centered}>
          {result.message}
        </Text>
      </View>

      <Sheet>
        <View>
          <View style={styles.room}>
            {place.floor !== null && <FloorPlate floor={place.floor} />}
            <View style={styles.words}>
              <Text variant="name">{place.name}</Text>
              <Text variant="detail" tone="secondary">
                {place.time}
              </Text>
            </View>
            {/* Only the server decides whether it was on time, late or extra. */}
            {step === 'rejected' ? <RejectedTag /> : <StatusTag state={confirmed?.state ?? 'pending'} />}
          </View>
          <DashedLine />
          <View style={styles.facts}>
            <Fact label="Scanned" value={formatMoment(scannedAt)} />
            <Fact label="Server" value={confirmed ? formatMoment(confirmed.syncedAt) : step === 'rejected' ? 'Rejected' : 'Pending'} />
            <Fact label="Checklist" value={ticked > 0 ? `${ticked} of ${checklist.length}` : 'Skipped'} />
            <Fact label="Photo" value={photoNote(scan)} />
          </View>
        </View>
      </Sheet>
      {photoProblem && <Notice tone="caution" message={photoProblem} />}
    </Screen>
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.fact} accessible>
    <Text variant="detail" tone="secondary">
      {label}
    </Text>
    <Text variant="caption" style={styles.value}>
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  result: { alignItems: 'center', gap: 10, paddingTop: 10, paddingBottom: 10 },
  title: { marginTop: 8, fontSize: 27, lineHeight: 32, textAlign: 'center' },
  centered: { maxWidth: 320, textAlign: 'center' },
  // With large text the tag moves below the words instead of squeezing them.
  room: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: 15 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 90 },
  facts: { gap: 12, padding: 15 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  value: { flexShrink: 1, fontSize: 14, lineHeight: 20, textAlign: 'right' },
});
