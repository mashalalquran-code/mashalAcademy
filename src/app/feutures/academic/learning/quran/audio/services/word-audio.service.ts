import {
  Injectable,
  inject,
  signal,
} from '@angular/core';

import {
  QuranAudioService,
} from './quran-audio.service';

export interface QuranWordAudio {

  id: number;

  audio: string | null;

}

@Injectable({
  providedIn: 'root',
})
export class WordAudioService {

  private readonly quranAudioService =
    inject(QuranAudioService);

  private audio:
    HTMLAudioElement | null = null;

  private playbackVersion = 0;

  // =====================================
  // AUDIO STATE
  // =====================================

  private readonly activeWordState =
    signal<number | null>(null);

  private readonly playingState =
    signal(false);

  private readonly loadingState =
    signal(false);

  private readonly errorState =
    signal('');

  readonly activeWordId =
    this.activeWordState.asReadonly();

  readonly playing =
    this.playingState.asReadonly();

  readonly loading =
    this.loadingState.asReadonly();

  readonly error =
    this.errorState.asReadonly();

  // =====================================
  // TOGGLE WORD AUDIO
  // =====================================

  async toggleWord(
    word: QuranWordAudio,
  ): Promise<void> {

    if (
      this.activeWordId() === word.id &&
      (
        this.playing() ||
        this.loading()
      )
    ) {

      this.stop();

      return;

    }

    await this.playWord(word);

  }

  // =====================================
  // PLAY WORD AUDIO
  // =====================================

  async playWord(
    word: QuranWordAudio,
  ): Promise<void> {

    this.stop();

    if (typeof Audio === 'undefined') {

      this.errorState.set(
        'Audio is not supported.',
      );

      return;

    }

    const url =
      this.quranAudioService.getWordAudioUrl(
        word.audio,
      );

    if (!url) {

      this.errorState.set(
        'Audio is unavailable for this word.',
      );

      return;

    }

    const version =
      ++this.playbackVersion;

    const audio = new Audio();

    this.audio = audio;

    this.activeWordState.set(word.id);

    this.loadingState.set(true);

    this.errorState.set('');

    audio.preload = 'auto';

    audio.volume =
      this.quranAudioService.settings().volume;

    audio.playbackRate =
      this.quranAudioService.settings().playbackRate;

    audio.preservesPitch = true;

    // =====================================
    // PLAYING EVENT
    // =====================================

    audio.onplaying = () => {

      if (
        version !== this.playbackVersion
      ) {
        return;
      }

      this.playingState.set(true);

      this.loadingState.set(false);

    };

    // =====================================
    // BUFFERING EVENT
    // =====================================

    audio.onwaiting = () => {

      if (
        version !== this.playbackVersion
      ) {
        return;
      }

      this.loadingState.set(true);

    };

    // =====================================
    // AUDIO FINISHED
    // =====================================

    audio.onended = () => {

      if (
        version !== this.playbackVersion
      ) {
        return;
      }

      this.stop();

    };

    // =====================================
    // AUDIO ERROR
    // =====================================

    audio.onerror = () => {

      if (
        version !== this.playbackVersion
      ) {
        return;
      }

      this.stop();

      this.errorState.set(
        'Unable to load word audio.',
      );

    };

    // =====================================
    // START PLAYBACK
    // =====================================

    try {

      audio.src = url;

      await audio.play();

      if (
        version !== this.playbackVersion
      ) {
        return;
      }

      this.playingState.set(!audio.paused);

      this.loadingState.set(false);

    } catch (error) {

      if (
        version !== this.playbackVersion
      ) {
        return;
      }

      this.stop();

      if (
        error instanceof DOMException &&
        error.name === 'AbortError'
      ) {
        return;
      }

      this.errorState.set(
        'Unable to play word audio. Please try again.',
      );

    }

  }

  // =====================================
  // STOP AUDIO
  // =====================================

  stop(): void {

    this.playbackVersion++;

    const audio = this.audio;

    this.audio = null;

    if (audio) {

      audio.onplaying = null;

      audio.onwaiting = null;

      audio.onended = null;

      audio.onerror = null;

      audio.pause();

      audio.removeAttribute('src');

      audio.load();

    }

    this.activeWordState.set(null);

    this.playingState.set(false);

    this.loadingState.set(false);

    this.errorState.set('');

  }

  // =====================================
  // CHECK ACTIVE WORD
  // =====================================

  isPlaying(wordId: number): boolean {

    return (

      this.activeWordId() === wordId &&

      this.playing()

    );

  }

  isLoading(wordId: number): boolean {

    return (

      this.activeWordId() === wordId &&

      this.loading()

    );

  }

}