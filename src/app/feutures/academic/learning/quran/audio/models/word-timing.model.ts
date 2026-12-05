export interface WordTimingSegment {

  segmentOrder: number;

  wordStartIndex: number;

  wordEndIndex: number;

  startMs: number;

  endMs: number;

  wordIds: number[];

}


export interface TimingRecording {

  reciterId: string;

  audioFolder: string;

  totalAyahs: number;

  totalSegments: number;

}


export interface TimingRecordingsResponse {

  success: boolean;

  total: number;

  recordings: TimingRecording[];

}


export interface AyahTimingResponse {

  success: boolean;

  available: boolean;

  reciterId: string;

  audioFolder: string;

  surah: number;

  ayah: number;

  totalWords: number;

  totalSegments: number;

  segments: WordTimingSegment[];

  reason: string | null;

}


export interface TimingReference {

  surah: number;

  ayah: number;

  reciterId: string;

  audioFolder: string;

}


export type SynchronizationStatus =

  | 'idle'

  | 'loading'

  | 'ready'

  | 'unavailable'

  | 'error';


export function createTimingKey(
  reference: TimingReference,
): string {

  return [

    reference.reciterId,

    reference.audioFolder,

    reference.surah,

    reference.ayah,

  ].join(':');

}