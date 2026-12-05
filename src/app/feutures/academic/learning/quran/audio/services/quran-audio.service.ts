import {
  Injectable,
  signal,
  computed,
} from '@angular/core';

import {
  QURAN_RECITERS,
} from '../data/reciters.data';

import {
  DEFAULT_AUDIO_SETTINGS,
} from '../models/quran-audio.model';

import type {
  QuranAudioSettings,
  AudioRepeatMode,
  AudioLanguageMode,
  AudioPlaybackStage,
} from '../models/quran-audio.model';

@Injectable({
  providedIn: 'root',
})
export class QuranAudioService {

  // =====================================
  // AUDIO SOURCES
  // =====================================

  private readonly baseUrl =
    'https://everyayah.com/data';

  private readonly pashtoBaseUrl =
    'https://audio.holyquranpashto.com/ayahs/pashto/pashto%201';

  private readonly storageKey =
    'mashalify-quran-audio-v1';

  readonly reciters = QURAN_RECITERS;

  private readonly state =
    signal<QuranAudioSettings>(
      this.loadSettings(),
    );

  readonly settings =
    this.state.asReadonly();

  // =====================================
  // RECITER SELECTION
  // =====================================

  readonly selectedReciter = computed(() =>

    this.reciters.find(
      item =>
        item.id === this.settings().reciterId,
    ) ?? this.reciters[0],

  );

  readonly availableQualities = computed(() =>

    this.selectedReciter().qualities,

  );

  readonly selectedQuality = computed(() =>

    this.availableQualities().find(
      item =>
        item.bitrate === this.settings().quality,
    ) ?? this.availableQualities()[0],

  );

  // =====================================
  // VALIDATE AYAH REFERENCE
  // =====================================

  private validateReference(
    surah: number,
    ayah: number,
  ): void {

    if (
      !Number.isInteger(surah) ||
      surah < 1 ||
      surah > 114 ||
      !Number.isInteger(ayah) ||
      ayah < 1 ||
      ayah > 286
    ) {

      throw new Error(
        'Invalid Quran audio reference.',
      );

    }

  }

  // =====================================
  // ARABIC AUDIO
  // =====================================

  getAudioUrl(
    surah: number,
    ayah: number,
  ): string {

    this.validateReference(surah, ayah);

    const surahCode =
      String(surah).padStart(3, '0');

    const ayahCode =
      String(ayah).padStart(3, '0');

    const folder =
      encodeURIComponent(
        this.selectedQuality().folder,
      );

    return (
      `${this.baseUrl}/${folder}/` +
      `${surahCode}${ayahCode}.mp3`
    );

  }

  // =====================================
  // PASHTO AUDIO TRANSLATION
  // =====================================

  getPashtoAudioUrl(
    surah: number,
    ayah: number,
  ): string {

    this.validateReference(surah, ayah);

    const surahCode =
      String(surah).padStart(3, '0');

    const ayahCode =
      String(ayah).padStart(3, '0');

    return (
      `${this.pashtoBaseUrl}/` +
      `${surahCode}/` +
      `${surahCode}${ayahCode}.mp3`
    );

  }

  // =====================================
  // SMART AUDIO SOURCE
  // =====================================

  getTrackUrl(
    surah: number,
    ayah: number,
    stage: AudioPlaybackStage,
  ): string {

    if (stage === 'pashto') {

      return this.getPashtoAudioUrl(
        surah,
        ayah,
      );

    }

    return this.getAudioUrl(
      surah,
      ayah,
    );

  }

  // =====================================
  // AUDIO LANGUAGE
  // =====================================

  setLanguageMode(
    languageMode: AudioLanguageMode,
  ): void {

    this.updateSettings({
      languageMode,
    });

  }

  // =====================================
  // SELECT RECITER
  // =====================================

  setReciter(reciterId: string): void {

    const reciter = this.reciters.find(
      item => item.id === reciterId,
    );

    if (!reciter) {
      return;
    }

    const quality =

      reciter.qualities.find(
        item =>
          item.bitrate === this.settings().quality,
      )

      ?? reciter.qualities.find(
        item => item.bitrate === 64,
      )

      ?? reciter.qualities[0];

    this.updateSettings({

      reciterId,

      quality: quality.bitrate,

    });

  }

  setQuality(quality: number): void {

    if (
      !this.availableQualities().some(
        item => item.bitrate === quality,
      )
    ) {
      return;
    }

    this.updateSettings({ quality });

  }

  // =====================================
  // PLAYBACK SETTINGS
  // =====================================

  setPlaybackRate(playbackRate: number): void {

    this.updateSettings({ playbackRate });

  }

  setVolume(volume: number): void {

    this.updateSettings({ volume });

  }

  setAutoNext(autoNext: boolean): void {

    this.updateSettings({ autoNext });

  }

  setRepeatMode(repeatMode: AudioRepeatMode): void {

    this.updateSettings({ repeatMode });

  }

  setRepeatCount(repeatCount: number): void {

    this.updateSettings({ repeatCount });

  }

  resetSettings(): void {

    this.state.set({
      ...DEFAULT_AUDIO_SETTINGS,
    });

    this.saveSettings();

  }

  // =====================================
  // SETTINGS MANAGEMENT
  // =====================================

  private updateSettings(
    changes: Partial<QuranAudioSettings>,
  ): void {

    this.state.set(

      this.validateSettings({

        ...this.settings(),

        ...changes,

      }),

    );

    this.saveSettings();

  }

  // =====================================
  // LOCAL STORAGE
  // =====================================

  private saveSettings(): void {

    try {

      if (typeof localStorage === 'undefined') {
        return;
      }

      localStorage.setItem(

        this.storageKey,

        JSON.stringify(this.settings()),

      );

    } catch {

      // Continue without persistent storage.

    }

  }

  private loadSettings(): QuranAudioSettings {

    try {

      if (typeof localStorage === 'undefined') {

        return {
          ...DEFAULT_AUDIO_SETTINGS,
        };

      }

      const value =
        localStorage.getItem(this.storageKey);

      return value

        ? this.validateSettings(JSON.parse(value))

        : { ...DEFAULT_AUDIO_SETTINGS };

    } catch {

      return {
        ...DEFAULT_AUDIO_SETTINGS,
      };

    }

  }

  // =====================================
  // SETTINGS VALIDATION
  // =====================================

  private validateSettings(
    value: unknown,
  ): QuranAudioSettings {

    const data =
      value && typeof value === 'object'

        ? value as Partial<QuranAudioSettings>

        : {};

    const reciter =

      this.reciters.find(
        item => item.id === data.reciterId,
      )

      ?? this.reciters.find(
        item =>
          item.id === DEFAULT_AUDIO_SETTINGS.reciterId,
      )

      ?? this.reciters[0];

    const quality =

      reciter.qualities.find(
        item => item.bitrate === data.quality,
      )

      ?? reciter.qualities.find(
        item => item.bitrate === 64,
      )

      ?? reciter.qualities[0];

    return {

      reciterId: reciter.id,

      quality: quality.bitrate,

      playbackRate: this.clamp(
        data.playbackRate,
        0.5,
        2,
        1,
      ),

      volume: this.clamp(
        data.volume,
        0,
        1,
        1,
      ),

      autoNext:
        typeof data.autoNext === 'boolean'
          ? data.autoNext
          : true,

      repeatMode:

        data.repeatMode === 'ayah' ||
        data.repeatMode === 'surah'

          ? data.repeatMode

          : 'none',

      repeatCount: Math.round(

        this.clamp(
          data.repeatCount,
          1,
          20,
          3,
        ),

      ),

      languageMode:

        data.languageMode === 'pashto' ||
        data.languageMode === 'arabic-pashto'

          ? data.languageMode

          : 'arabic',

    };

  }

  private clamp(
    value: unknown,
    min: number,
    max: number,
    fallback: number,
  ): number {

    if (
      typeof value !== 'number' ||
      !Number.isFinite(value)
    ) {
      return fallback;
    }

    return Math.min(
      max,
      Math.max(min, value),
    );

  }
  private readonly wordAudioBaseUrl =
  'https://audio.qurancdn.com/wbw';

getWordAudioUrl(
  audio: string | null,
): string | null {

  if (!audio) {
    return null;
  }

  const file = audio
    .trim()
    .replace(/^\/+/, '')
    .replace(/^wbw\//, '');

  if (!/^\d{3}_\d{3}_\d{3}\.mp3$/.test(file)) {

    return null;

  }

  return `${this.wordAudioBaseUrl}/${file}`;

}

}