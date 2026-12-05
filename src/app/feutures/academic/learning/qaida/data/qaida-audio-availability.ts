import type { QaidaAudioMode, QaidaHotspot } from '../models/qaida.model';
import { QAIDA_BOOKS } from './qaida-books';

// The data flags are the single source of truth for known missing recordings.
const missingFiles = new Set<string>();
for (const book of QAIDA_BOOKS) {
  for (const page of book.lessons) {
    for (const item of page.hotspots) {
      if (item.audioAvailable === false) missingFiles.add(item.audio);
      if (item.pronunciationAudio && item.pronunciationAvailable === false) {
        missingFiles.add(item.pronunciationAudio);
      }
    }
  }
}

export const QAIDA_MISSING_AUDIO_COUNT = missingFiles.size;

export function getQaidaAudioSource(
  item: QaidaHotspot,
  mode: QaidaAudioMode,
): string {
  return mode === 'pronunciation' && item.pronunciationAudio
    ? item.pronunciationAudio
    : item.audio;
}

export function isQaidaSourceAvailable(source: string | undefined): boolean {
  return !!source && !missingFiles.has(source);
}

export function isQaidaAudioAvailable(
  item: QaidaHotspot,
  mode: QaidaAudioMode,
): boolean {
  const source = getQaidaAudioSource(item, mode);
  const flagged =
    mode === 'pronunciation' && item.pronunciationAudio
      ? item.pronunciationAvailable === false
      : item.audioAvailable === false;
  return !flagged && isQaidaSourceAvailable(source);
}

export function hasQaidaSimpleAudio(item: QaidaHotspot): boolean {
  return isQaidaAudioAvailable(item, 'simple');
}
