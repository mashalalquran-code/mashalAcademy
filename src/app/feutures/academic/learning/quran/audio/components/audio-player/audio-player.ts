import {
  Component,
  ChangeDetectionStrategy,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
  ElementRef,
  untracked,
  NgZone,
} from '@angular/core';

import {
  QuranAudioService,
} from '../../services/quran-audio.service';

import {
  WordSynchronizationService,
} from '../../services/word-synchronization.service';

import type {
  TimingReference,
} from '../../models/word-timing.model';
import type {
  AudioAyah,
  AudioRepeatMode,
  AudioLanguageMode,
  AudioPlaybackStage,
} from '../../models/quran-audio.model';

@Component({
  selector: 'app-quran-audio-player',

  standalone: true,

  imports: [],

  templateUrl: './audio-player.html',

  styleUrl: './audio-player.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class QuranAudioPlayer implements OnDestroy {

  readonly service =
    inject(QuranAudioService);

  // =====================================
  // INPUTS AND OUTPUTS
  // =====================================

  readonly ayahs =
    input.required<AudioAyah[]>();

  readonly currentIndex =
    input(0);

  readonly playbackStarting = output<void>();

  readonly ayahChange =
    output<number>();

  readonly audioElement =
    viewChild<ElementRef<HTMLAudioElement>>(
      'audioElement',
    );
readonly timingReference =
  computed<TimingReference | null>(() => {

    const ayah =
      this.currentAyah();

    if (
      !ayah ||
      this.playbackStage() !== 'arabic'
    ) {

      return null;

    }

    return {

      surah: ayah.surah,

      ayah: ayah.ayah,

      reciterId:
        this.service.selectedReciter().id,

      audioFolder:
        this.service.selectedQuality().folder,

    };

  });
  // =====================================
  // PLAYER STATE
  // =====================================

  readonly playing = signal(false);

  readonly loading = signal(false);

  readonly currentTime = signal(0);

  readonly duration = signal(0);

  readonly error = signal('');

  readonly repeatedTimes = signal(0);

  readonly settingsOpen = signal(false);

  private readonly translationStageKey =
    signal<string | null>(null);

  private readonly synchronizationService = inject(WordSynchronizationService, { optional: true });
  private readonly zone = inject(NgZone);
  private synchronizationFrame: number | null = null;
  private resumePlayback = false;

  private playbackVersion = 0;

  private loadedUrl = '';

  private loadedAyahKey = '';

  private loadedElement:
    HTMLAudioElement | null = null;

  // =====================================
  // AUDIO SETTINGS
  // =====================================

  readonly settings =
    this.service.settings;

  readonly reciters =
    this.service.reciters;

  readonly qualities =
    this.service.availableQualities;

  // =====================================
  // CURRENT AYAH
  // =====================================

  readonly currentAyah = computed(() =>

    this.ayahs()[this.currentIndex()] ?? null,

  );

  readonly ayahKey = computed(() => {

    const ayah = this.currentAyah();

    return ayah

      ? `${ayah.surah}:${ayah.ayah}`

      : '';

  });

  // =====================================
  // CURRENT PLAYBACK LANGUAGE
  // =====================================

  readonly playbackStage =
    computed<AudioPlaybackStage>(() => {

      const mode =
        this.settings().languageMode;

      if (mode === 'pashto') {

        return 'pashto';

      }

      if (
        mode === 'arabic-pashto' &&
        this.ayahKey() &&
        this.translationStageKey() === this.ayahKey()
      ) {

        return 'pashto';

      }

      return 'arabic';

    });

  readonly isPashtoPlaying = computed(() =>

    this.playbackStage() === 'pashto',

  );

  readonly playbackLabel = computed(() =>

    this.isPashtoPlaying()

      ? 'Pashto Audio Translation'

      : 'Arabic Recitation',

  );

  // =====================================
  // GENERATE AUDIO URL
  // =====================================

  readonly audioUrl = computed(() => {

    const ayah = this.currentAyah();

    if (!ayah) {
      return null;
    }

    return this.service.getTrackUrl(

      ayah.surah,

      ayah.ayah,

      this.playbackStage(),

    );

  });

  // =====================================
  // NAVIGATION STATE
  // =====================================

  readonly isFirstAyah = computed(() =>

    !this.ayahs().length ||
    this.currentIndex() <= 0,

  );

  readonly isLastAyah = computed(() =>

    !this.ayahs().length ||

    this.currentIndex() >=
      this.ayahs().length - 1,

  );

  readonly progress = computed(() => {

    if (!this.duration()) {
      return 0;
    }

    return Math.min(

      100,

      (this.currentTime() / this.duration()) * 100,

    );

  });

  // =====================================
  // REACTIVE AUDIO ENGINE
  // =====================================

  constructor() {
    // Install the actual media source before starting playback.
    effect(() => {
      const audio = this.audioElement()?.nativeElement;
      const url = this.audioUrl();
      const key = this.ayahKey();
      if (!audio) return;
      untracked(() => {
        if (key !== this.loadedAyahKey) {
          this.loadedAyahKey = key;
          this.repeatedTimes.set(0);
          if (this.translationStageKey() !== key) this.translationStageKey.set(null);
        }
        if (audio === this.loadedElement && (url ?? '') === this.loadedUrl) return;
        const autoplay = this.resumePlayback;
        this.resumePlayback = false;
        this.playbackVersion++;
        this.stopSynchronizationLoop();
        audio.pause();
        this.loadedElement = audio;
        this.loadedUrl = url ?? '';
        this.playing.set(false);
        this.loading.set(false);
        this.currentTime.set(0);
        this.duration.set(0);
        this.error.set('');
        if (!url) {
          audio.removeAttribute('src');
          audio.load();
          return;
        }
        audio.src = url;
        audio.load();
        audio.volume = this.settings().volume;
        audio.playbackRate = this.settings().playbackRate;
        audio.preservesPitch = true;
        if (autoplay) void this.play();
      });
    });

    effect(() => {
      const reference = this.timingReference();
      untracked(() => {
        if (reference) this.synchronizationService?.load(reference);
        else this.synchronizationService?.reset();
      });
    });

    effect(() => {
      const audio = this.audioElement()?.nativeElement;
      const settings = this.settings();
      if (!audio) return;
      audio.volume = settings.volume;
      audio.playbackRate = settings.playbackRate;
      audio.preservesPitch = true;
    });
  }

  // =====================================
  // PLAY
  // =====================================

  async play(): Promise<void> {

    const audio =
      this.audioElement()?.nativeElement;

    const url = this.audioUrl();

    if (!audio || !url) {
      return;
    }

    this.playbackStarting.emit();
    // A user may press play before the source effect has run.
    if (this.loadedUrl !== url || this.loadedElement !== audio) {
      this.resumePlayback = true;
      return;
    }
    const version =
      ++this.playbackVersion;

    try {

      this.error.set('');

      this.loading.set(true);

      await audio.play();

      if (
        version !== this.playbackVersion
      ) {
        return;
      }

      this.playing.set(!audio.paused);

    } catch (error) {

      if (
        version !== this.playbackVersion
      ) {
        return;
      }

      this.playing.set(false);

      if (
        error instanceof DOMException &&
        error.name === 'AbortError'
      ) {
        return;
      }

      this.error.set(

        this.isPashtoPlaying()

          ? 'Unable to play Pashto translation.'

          : 'Unable to play Arabic recitation.',

      );

    } finally {

      if (
        version === this.playbackVersion
      ) {

        this.loading.set(false);

      }

    }

  }

  // =====================================
  // PAUSE AND STOP
  // =====================================

  pause(): void {
    this.stopSynchronizationLoop();

    this.playbackVersion++;

    this.resumePlayback = false;

    this.audioElement()
      ?.nativeElement.pause();

    this.playing.set(false);

    this.loading.set(false);

  }

  togglePlay(): void {

    if (
      this.playing() ||
      this.loading()
    ) {

      this.pause();

    } else {

      void this.play();

    }

  }
private updateWordHighlight(): void {

  const synchronization =
    this.synchronizationService;

  if (!synchronization) {
    return;
  }

  const audio =
    this.audioElement()?.nativeElement;

  const reference =
    this.timingReference();

  const url =
    this.audioUrl();

  if (

    !audio ||

    !reference ||

    !url ||

    audio.paused ||

    audio.ended ||

    audio.seeking ||

    audio.readyState < 3 ||

    this.loadedUrl !== url ||

    audio.currentSrc !== new URL(url, document.baseURI).href

  ) {

    synchronization.clearHighlight();

    return;

  }

  synchronization.updateTime(

    reference,

    audio.currentTime,

  );

}
  stop(): void {

    this.pause();

    const audio =
      this.audioElement()?.nativeElement;

    if (
      audio &&
      Number.isFinite(audio.duration)
    ) {

      audio.currentTime = 0;

    }

    this.translationStageKey.set(null);

    this.currentTime.set(0);

    this.repeatedTimes.set(0);

  }

  // =====================================
  // AUDIO LANGUAGE SELECTION
  // =====================================

  changeLanguageMode(event: Event): void {

    const mode =

      (event.target as HTMLSelectElement)
        .value as AudioLanguageMode;

    if (
      mode !== 'arabic' &&
      mode !== 'pashto' &&
      mode !== 'arabic-pashto'
    ) {
      return;
    }

    if (
      mode === this.settings().languageMode
    ) {
      return;
    }

    this.stop();

    this.service.setLanguageMode(mode);

  }

  // =====================================
  // AYAH NAVIGATION
  // =====================================

  nextAyah(): void {

    if (this.isLastAyah()) {
      return;
    }

    this.navigate(

      this.currentIndex() + 1,

      this.playing() || this.loading(),

    );

  }
private startSynchronizationLoop(): void {

  if (!this.synchronizationService || typeof requestAnimationFrame === 'undefined') {
    return;
  }

  this.stopSynchronizationLoop();

  this.zone.runOutsideAngular(() => {

    const update = () => {

      this.synchronizationFrame = null;

      const audio =
        this.audioElement()?.nativeElement;

      if (

        !audio ||

        audio.paused ||

        audio.ended

      ) {

        this.synchronizationService
          ?.clearHighlight();

        return;

      }

      this.updateWordHighlight();

      this.synchronizationFrame =
        requestAnimationFrame(update);

    };

    this.synchronizationFrame =
      requestAnimationFrame(update);

  });

}

private stopSynchronizationLoop(): void {

  if (
    this.synchronizationFrame !== null
  ) {

    cancelAnimationFrame(
      this.synchronizationFrame,
    );

    this.synchronizationFrame = null;

  }

  this.synchronizationService
    ?.clearHighlight();

}

  previousAyah(): void {

    if (this.isFirstAyah()) {
      return;
    }

    this.navigate(

      this.currentIndex() - 1,

      this.playing() || this.loading(),

    );

  }

  private navigate(
    index: number,
    autoplay: boolean,
  ): void {

    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= this.ayahs().length
    ) {
      return;
    }

    this.pause();

    this.translationStageKey.set(null);

    this.repeatedTimes.set(0);

    this.resumePlayback = autoplay;

    this.ayahChange.emit(index);

  }

  // =====================================
  // RESTART CURRENT AYAH SEQUENCE
  // =====================================

  private restartAyah(): void {

    if (
      this.settings().languageMode === 'arabic-pashto' &&
      this.playbackStage() === 'pashto'
    ) {

      this.resumePlayback = true;

      this.translationStageKey.set(null);

      return;

    }

    const audio =
      this.audioElement()?.nativeElement;

    if (!audio) {
      return;
    }

    audio.currentTime = 0;

    this.currentTime.set(0);

    void this.play();

  }

  // =====================================
  // PLAY COMPLETE SURAH
  // =====================================

  playSurah(): void {

    if (!this.ayahs().length) {
      return;
    }

    this.service.setAutoNext(true);

    if (
      this.settings().repeatMode === 'ayah'
    ) {

      this.service.setRepeatMode('none');

    }

    this.repeatedTimes.set(0);

    if (this.currentIndex() === 0) {

      this.restartAyah();

      return;

    }

    this.navigate(0, true);

  }

  // =====================================
  // AUDIO ENDED - SMART SEQUENCE
  // =====================================

  onEnded(): void {
    this.stopSynchronizationLoop();
    if (!this.audioElement()?.nativeElement.ended) return;

    this.playing.set(false);

    this.loading.set(false);

    const settings = this.settings();

    // Arabic finished.
    // Play Pashto for the same ayah.

    if (
      settings.languageMode === 'arabic-pashto' &&
      this.playbackStage() === 'arabic'
    ) {

      this.resumePlayback = true;

      this.translationStageKey.set(
        this.ayahKey(),
      );

      return;

    }

    // One complete ayah cycle has finished.
    // In combined mode this means both tracks.

    if (settings.repeatMode === 'ayah') {

      const completed =
        this.repeatedTimes() + 1;

      this.repeatedTimes.set(completed);

      if (completed < settings.repeatCount) {

        this.restartAyah();

        return;

      }

    }

    // Automatically play the next ayah.

    if (

      !this.isLastAyah() &&

      (
        settings.autoNext ||
        settings.repeatMode === 'surah'
      )

    ) {

      this.navigate(

        this.currentIndex() + 1,

        true,

      );

      return;

    }

    // Repeat the complete surah.

    if (
      this.isLastAyah() &&
      settings.repeatMode === 'surah'
    ) {

      this.repeatedTimes.set(0);

      if (this.ayahs().length === 1) {

        this.restartAyah();

      } else {

        this.navigate(0, true);

      }

      return;

    }

    // Playback completed.
    // The next Play starts the ayah again.

    this.stop();

  }

  // =====================================
  // AUDIO EVENTS
  // =====================================

  onTimeUpdate(): void {
    this.updateWordHighlight();

    const audio =
      this.audioElement()?.nativeElement;

    if (audio) {

      this.currentTime.set(
        audio.currentTime,
      );

    }

  }

  onLoadedMetadata(): void {

    const audio =
      this.audioElement()?.nativeElement;

    if (!audio) {
      return;
    }

    this.duration.set(

      Number.isFinite(audio.duration)

        ? audio.duration

        : 0,

    );

  }

  onPlaying(): void {
    const audio = this.audioElement()?.nativeElement;
    if (!audio || audio.paused || audio.ended) return;
    this.playing.set(true);
    this.loading.set(false);
    this.startSynchronizationLoop();
  }

  onPause(): void {
    const audio = this.audioElement()?.nativeElement;
    if (audio && !audio.paused) return;
    this.playing.set(false);
    this.loading.set(false);
    this.stopSynchronizationLoop();
  }

  onWaiting(): void {

    const audio =
      this.audioElement()?.nativeElement;

    if (audio && !audio.paused) {
      this.stopSynchronizationLoop();
      this.loading.set(true);

    }

  }

  onSeeking(): void {
    this.stopSynchronizationLoop();
  }

  onSeeked(): void {
    const audio = this.audioElement()?.nativeElement;
    if (audio && !audio.paused && !audio.ended) this.startSynchronizationLoop();
  }

  onCanPlay(): void {

    this.loading.set(false);

  }

  // =====================================
  // ERROR HANDLING
  // =====================================

  onAudioError(): void {
    this.stopSynchronizationLoop();

    if (!this.audioUrl()) {
      return;
    }

    this.playbackVersion++;

    this.playing.set(false);

    this.loading.set(false);

    this.resumePlayback = false;

    this.error.set(

      this.isPashtoPlaying()

        ? 'Pashto audio is unavailable. Please retry.'

        : 'Arabic audio is unavailable. Select another reciter or retry.',

    );

  }

  retryAudio(): void {

    const audio =
      this.audioElement()?.nativeElement;

    const url = this.audioUrl();

    if (!audio || !url) {
      return;
    }

    this.error.set('');

    audio.src = url;

    audio.load();

    void this.play();

  }

  // =====================================
  // SEEK
  // =====================================

  seek(event: Event): void {

    const audio =
      this.audioElement()?.nativeElement;

    const value = Number(

      (event.target as HTMLInputElement).value,

    );

    if (
      !audio ||
      !Number.isFinite(value) ||
      !this.duration()
    ) {
      return;
    }

    audio.currentTime = Math.min(

      this.duration(),

      Math.max(0, value),

    );

    this.currentTime.set(
      audio.currentTime,
    );

  }

  // =====================================
  // RECITER SETTINGS
  // =====================================

  changeReciter(event: Event): void {

    const id =

      (event.target as HTMLSelectElement).value;

    if (
      id === this.settings().reciterId
    ) {
      return;
    }

    if (!this.isPashtoPlaying()) {

      this.resumePlayback =
        this.playing() || this.loading();

    }

    this.repeatedTimes.set(0);
    this.service.setReciter(id);

  }

  changeQuality(event: Event): void {

    const quality = Number(

      (event.target as HTMLSelectElement).value,

    );

    if (
      quality === this.settings().quality
    ) {
      return;
    }

    if (!this.isPashtoPlaying()) {

      this.resumePlayback =
        this.playing() || this.loading();

    }

    this.repeatedTimes.set(0);
    this.service.setQuality(quality);

  }

  // =====================================
  // PLAYBACK PREFERENCES
  // =====================================

  changeSpeed(event: Event): void {

    this.service.setPlaybackRate(

      Number(
        (event.target as HTMLSelectElement).value,
      ),

    );

  }

  changeVolume(event: Event): void {

    this.service.setVolume(

      Number(
        (event.target as HTMLInputElement).value,
      ),

    );

  }

  changeRepeatMode(event: Event): void {

    this.repeatedTimes.set(0);

    this.service.setRepeatMode(

      (event.target as HTMLSelectElement)
        .value as AudioRepeatMode,

    );

  }

  changeRepeatCount(event: Event): void {

    this.repeatedTimes.set(0);

    this.service.setRepeatCount(

      Number(
        (event.target as HTMLSelectElement).value,
      ),

    );

  }

  toggleAutoNext(event: Event): void {

    this.service.setAutoNext(

      (event.target as HTMLInputElement).checked,

    );

  }

  toggleSettings(): void {

    this.settingsOpen.update(
      value => !value,
    );

  }

  resetSettings(): void {

    this.stop();

    this.service.resetSettings();

  }

  // =====================================
  // FORMAT AUDIO TIME
  // =====================================

  formatTime(seconds: number): string {

    if (
      !Number.isFinite(seconds) ||
      seconds < 0
    ) {

      return '00:00';

    }

    const minutes =
      Math.floor(seconds / 60);

    const remaining =
      Math.floor(seconds % 60);

    return (

      String(minutes).padStart(2, '0') +

      ':' +

      String(remaining).padStart(2, '0')

    );

  }

  // =====================================
  // CLEANUP
  // =====================================

  ngOnDestroy(): void {
    this.stopSynchronizationLoop();
    this.synchronizationService?.reset();

    this.playbackVersion++;

    this.resumePlayback = false;

    if (this.loadedElement) {

      this.loadedElement.pause();

      this.loadedElement.removeAttribute('src');

      this.loadedElement.load();

    }

  }

}