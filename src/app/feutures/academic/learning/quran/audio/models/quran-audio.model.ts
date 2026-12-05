export interface AudioQuality {
  bitrate: number;
  folder: string;
}

export interface QuranReciter {
  id: string;
  name: string;
  arabicName: string;
  style: 'murattal' | 'mujawwad' | 'muallim';
  qualities: AudioQuality[];
}

export interface AudioAyah {
  surah: number;
  ayah: number;
}

export type AudioRepeatMode =
  'none' | 'ayah' | 'surah';

export type AudioLanguageMode =
  'arabic' | 'pashto' | 'arabic-pashto';

export type AudioPlaybackStage =
  'arabic' | 'pashto';

export interface QuranAudioSettings {

  reciterId: string;

  quality: number;

  playbackRate: number;

  volume: number;

  autoNext: boolean;

  repeatMode: AudioRepeatMode;

  repeatCount: number;

  languageMode: AudioLanguageMode;

}

export const DEFAULT_AUDIO_SETTINGS:
  QuranAudioSettings = {

    reciterId: 'hudhaify',

    quality: 64,

    playbackRate: 1,

    volume: 1,

    autoNext: true,

    repeatMode: 'none',

    repeatCount: 3,

    languageMode: 'arabic',

};