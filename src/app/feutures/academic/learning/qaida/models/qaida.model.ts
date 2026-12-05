export type QaidaAudioMode = 'simple' | 'pronunciation';
export type QaidaHotspotKind =
  | 'bismillah'
  | 'chapter-number'
  | 'chapter-title'
  | 'item';

export interface QaidaRegion {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface QaidaHotspot {
  id: string;
  label: string;
  kind: QaidaHotspotKind;
  chapter: number | null;
  audioNumber?: number;
  audio: string;
  pronunciationAudio?: string;
  audioAvailable?: boolean;
  pronunciationAvailable?: boolean;
  regions?: QaidaRegion[];
  continuation?: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface QaidaLesson {
  id: number;
  pageNumber: number;
  title: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
  hotspots: QaidaHotspot[];
}

export interface QaidaBook {
  id: string;
  title: string;
  lessons: QaidaLesson[];
}
