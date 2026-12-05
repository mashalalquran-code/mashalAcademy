import {
  Component,
  OnInit,
  ChangeDetectionStrategy,
  DestroyRef,
  computed,
  inject,
  signal,
  effect,
  viewChild,
  untracked,
  ElementRef,
} from '@angular/core';

import {
  ActivatedRoute,
  Router,
} from '@angular/router';

import {
  takeUntilDestroyed,
} from '@angular/core/rxjs-interop';

import {
  catchError,
  distinctUntilChanged,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';

// Services
import { WordSynchronizationService } from '../audio/services/word-synchronization.service';

import {
  WordAudioService,
} from '../audio/services/word-audio.service';
import {
  WordByWordService,
} from './services/word-by-word.service';

import {
  QuranReadingService,
} from '../reading/services/quran-reading.service';

import {
  ReadingSettingsService,
} from '../reading/services/reading-settings.service';

import {
  QuranTranslationService,
} from '../translation/services/quran-translation.service';

// Components
import {
  QuranAudioPlayer,
} from '../audio/components/audio-player/audio-player';

import {
  ReadingSettings,
} from '../reading/components/reading-settings/reading-settings';

// Models

import type {
  QuranSurah,
} from '../reading/models/quran.model';

import type {
  QuranWord,
  WordByWordAyah,
} from './models/word-by-word.model';

@Component({
  selector: 'app-word-by-word',

  standalone: true,

  imports: [
    ReadingSettings,
    QuranAudioPlayer,
  ],

  providers: [WordAudioService, WordSynchronizationService],

  templateUrl: './word-by-word.html',

  styleUrl: './word-by-word.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,
})
export class WordByWord implements OnInit {
  // =====================================
  // DEPENDENCY INJECTION
  // =====================================
readonly wordAudioService =
  inject(WordAudioService);

readonly fullAyahPlayer =
  viewChild(QuranAudioPlayer);

readonly activeWordAudioId =
  this.wordAudioService.activeWordId;

readonly wordAudioPlaying =
  this.wordAudioService.playing;

readonly wordAudioLoading =
  this.wordAudioService.loading;

readonly wordAudioError =
  this.wordAudioService.error;
  private readonly service =
    inject(WordByWordService);

  private readonly quranService =
    inject(QuranReadingService);

  private readonly translationService =
    inject(QuranTranslationService);

  private readonly route =
    inject(ActivatedRoute);

  private readonly router =
    inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  readonly settingsService =
    inject(ReadingSettingsService);

  readonly synchronizationService = inject(WordSynchronizationService);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  readonly activeRecitingWordIds = this.synchronizationService.activeWordIds;
  readonly synchronizationStatus = this.synchronizationService.status;
  readonly highlightEnabled = this.synchronizationService.enabled;
  readonly autoScrollEnabled = signal(true);
  readonly synchronizationLabel = computed(() => {
    switch (this.synchronizationStatus()) {
      case 'loading': return 'Loading word timings...';
      case 'ready': return 'Word synchronization available';
      case 'unavailable': return 'Word timing unavailable for this recording';
      case 'error': return 'Unable to load word timings';
      default: return '';
    }
  });

  // =====================================
  // QURAN DATA
  // =====================================

  readonly surahs =
    signal<QuranSurah[]>([]);

  readonly ayahs =
    signal<WordByWordAyah[]>([]);

  readonly surahId = signal(1);

  readonly currentIndex = signal(0);

  readonly totalAyahs = signal(0);

  readonly totalWords = signal(0);

  // =====================================
  // UI STATE
  // =====================================

  readonly loading = signal(false);

  readonly loadingSurahs = signal(false);

  readonly error = signal('');

  readonly surahListError = signal('');

  readonly showTranslation = signal(true);

  readonly showFullAyah = signal(true);

  readonly showWordNumbers = signal(false);

  readonly readingMode =
    signal<'single' | 'all'>('single');

  readonly selectedWord =
    signal<QuranWord | null>(null);

  // =====================================
  // PASHTO TRANSLATION STATE
  // =====================================

  readonly showPashtoTranslation =
    signal(true);

readonly pashtoTranslations =
  signal<Partial<Record<number, string>>>({});

  readonly loadingTranslation =
    signal(false);

  readonly translationError =
    signal('');

  readonly translationFontSize =
    signal(22);

  // =====================================
  // READING SETTINGS
  // =====================================

  readonly settings =
    this.settingsService.settings;

  readonly fontSize = computed(() =>
    this.settings().fontSize,
  );

  readonly fontFamily = computed(() => {

    // Word-by-word uses Unicode text.

    if (this.settingsService.isGlyph()) {

      return 'QuranUnicode';

    }

    return this.settingsService.fontFamily();

  });

  readonly effectiveFontWeight =
    this.settingsService.effectiveFontWeight;

  readonly effectiveWordSpacing =
    this.settingsService.effectiveWordSpacing;

  // =====================================
  // COMPUTED DATA
  // =====================================

  readonly currentAyah =
  computed<WordByWordAyah | null>(() =>

    this.ayahs()[this.currentIndex()] ?? null,

  );

  readonly currentWords = computed(() =>

    this.currentAyah()?.words ?? [],

  );

  readonly currentWordCount = computed(() =>

    this.currentWords().length,

  );

  readonly displayedAyahs = computed(() => {

    if (this.readingMode() === 'all') {

      return this.ayahs();

    }

    const ayah = this.currentAyah();

    return ayah ? [ayah] : [];

  });

  readonly isFirstAyah = computed(() =>

    this.ayahs().length === 0 ||

    this.currentIndex() <= 0,

  );

  readonly isLastAyah = computed(() =>

    this.ayahs().length === 0 ||

    this.currentIndex() >=
      this.ayahs().length - 1,

  );

  readonly progress = computed(() => {

    const total = this.ayahs().length;

    if (!total) {

      return 0;

    }

    return Math.min(

      100,

      Math.round(
        ((this.currentIndex() + 1) / total) * 100,
      ),

    );

  });

  // =====================================
  // INITIALIZATION
  // =====================================

  constructor() {
    // Track only the full-ayah player state, not word playback signals.
    effect(() => {
      const player = this.fullAyahPlayer();
      const playing = player?.playing() ?? false;
      const loading = player?.loading() ?? false;
      if (playing || loading) {
        untracked(() => this.wordAudioService.stop());
      }
    });

    effect(onCleanup => {
      const ids = this.activeRecitingWordIds();
      if (!this.autoScrollEnabled() || !ids.length || typeof requestAnimationFrame === 'undefined') return;
      const frame = requestAnimationFrame(() => this.scrollToWord(ids[0]));
      onCleanup(() => cancelAnimationFrame(frame));
    });
    this.destroyRef.onDestroy(() => {
      this.wordAudioService.stop();
      this.synchronizationService.destroy();
    });
  }

  isRecitingWord(wordId: number): boolean {
    return this.highlightEnabled() && this.activeRecitingWordIds().includes(wordId);
  }

  toggleWordHighlight(): void {
    this.synchronizationService.setEnabled(!this.highlightEnabled());
  }

  toggleAutoScroll(): void {
    this.autoScrollEnabled.update(value => !value);
  }

  private scrollToWord(wordId: number): void {
    if (typeof window === 'undefined' ||
        !Number.isSafeInteger(wordId) || wordId <= 0) {
      return;
    }

    const host: HTMLElement = this.host.nativeElement;
    const element = host.querySelector<HTMLElement>(
      `[data-word-id="${wordId}"]`,
    );
    if (!element) return;

    const rect = element.getBoundingClientRect();
    if (rect.top < 80 || rect.bottom > window.innerHeight - 60 ||
        rect.left < 0 || rect.right > window.innerWidth) {
      element.scrollIntoView({
        behavior: 'auto',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }

  ngOnInit(): void {

    this.loadSurahs();

    this.observeRoute();

    this.observeTranslations();

  }

  // =====================================
  // LOAD SURAHS
  // =====================================

  loadSurahs(): void {

    if (this.loadingSurahs()) {

      return;

    }

    this.loadingSurahs.set(true);

    this.surahListError.set('');

    this.quranService
      .getSurahs()

      .pipe(
        takeUntilDestroyed(this.destroyRef),
      )

      .subscribe({

        next: response => {

          this.surahs.set(response.surahs);

          this.loadingSurahs.set(false);

        },

        error: () => {

          this.surahListError.set(
            'Unable to load surahs.',
          );

          this.loadingSurahs.set(false);

        },

      });

  }

  // =====================================
  // OBSERVE ROUTE
  // =====================================

  private observeRoute(): void {

    this.route.paramMap

      .pipe(

        map(params =>
          Number(params.get('surahId')),
        ),

        distinctUntilChanged(),

        tap(id => {

          this.wordAudioService.stop();
          this.fullAyahPlayer()?.pause();

          this.surahId.set(id);

          this.loading.set(true);

          this.error.set('');

          this.ayahs.set([]);

          this.currentIndex.set(0);

          this.totalAyahs.set(0);

          this.totalWords.set(0);

          this.selectedWord.set(null);

        }),

        switchMap(id => {

          if (!this.isValidSurah(id)) {

            this.error.set(
              'Invalid surah number.',
            );

            return of(null);

          }

          return this.service
            .getSurah(id)

            .pipe(

              catchError(error => {

                this.error.set(

                  error.status === 404

                    ? 'Surah not found.'

                    : 'Unable to load word-by-word data.',

                );

                return of(null);

              }),

            );

        }),

        takeUntilDestroyed(this.destroyRef),

      )

      .subscribe(response => {

        if (response) {

          this.ayahs.set(response.ayahs);

          this.totalAyahs.set(
            response.totalAyahs,
          );

          this.totalWords.set(
            response.totalWords,
          );

        }

        this.loading.set(false);

      });

  }

  // =====================================
  // LOAD PASHTO TRANSLATION
  // =====================================

  private observeTranslations(): void {

    this.route.paramMap

      .pipe(

        map(params =>
          Number(params.get('surahId')),
        ),

        distinctUntilChanged(),

        tap(() => {

          this.pashtoTranslations.set({});

          this.translationError.set('');

          this.loadingTranslation.set(true);

        }),

        switchMap(id => {

          if (!this.isValidSurah(id)) {

            return of(null);

          }

          return this.translationService

            .getSurah(id, 'ps')

            .pipe(

              catchError(() => {

                this.translationError.set(
                  'پښتو ژباړه ترلاسه نه شوه.',
                );

                return of(null);

              }),

            );

        }),

        takeUntilDestroyed(this.destroyRef),

      )

      .subscribe(response => {

        if (response) {

          const translations:
            Record<number, string> = {};

          for (const ayah of response.ayahs) {

            if (ayah.translation !== null) {

              translations[ayah.ayah] =
                ayah.translation;

            }

          }

          this.pashtoTranslations.set(
            translations,
          );

        }

        this.loadingTranslation.set(false);

      });

  }

  // =====================================
  // PASHTO TRANSLATION CONTROLS
  // =====================================

  togglePashtoTranslation(): void {

    this.showPashtoTranslation.update(
      value => !value,
    );

  }

  increaseTranslationFont(): void {

    this.translationFontSize.update(
      size => Math.min(size + 2, 40),
    );

  }

  decreaseTranslationFont(): void {

    this.translationFontSize.update(
      size => Math.max(size - 2, 16),
    );

  }

  // =====================================
  // SURAH VALIDATION
  // =====================================

  private isValidSurah(id: number): boolean {

    return (

      Number.isInteger(id) &&

      id >= 1 &&

      id <= 114

    );

  }

  private navigateToSurah(id: number): void {

    if (!this.isValidSurah(id)) {

      return;

    }

    void this.router.navigate([

      '/academic/quran/word-by-word',

      id,

    ]);

  }

  // =====================================
  // SELECT SURAH
  // =====================================

  selectSurah(event: Event): void {

    const id = Number(
      (event.target as HTMLSelectElement).value,
    );

    this.navigateToSurah(id);

  }

  // =====================================
  // SELECT AYAH
  // =====================================

  selectAyah(event: Event): void {

    const index = Number(
      (event.target as HTMLSelectElement).value,
    );

    if (

      !Number.isInteger(index) ||

      index < 0 ||

      index >= this.ayahs().length

    ) {

      return;

    }

    this.fullAyahPlayer()?.pause();
    this.wordAudioService.stop();

    this.currentIndex.set(index);

    this.readingMode.set('single');

    this.selectedWord.set(null);

  }

  // =====================================
  // AYAH NAVIGATION
  // =====================================

  nextAyah(): void {

    if (this.loading() || this.isLastAyah()) {

      return;

    }

    this.fullAyahPlayer()?.pause();
    this.wordAudioService.stop();

    this.currentIndex.update(
      index => index + 1,
    );

    this.selectedWord.set(null);

  }

  previousAyah(): void {

    if (this.loading() || this.isFirstAyah()) {

      return;

    }

    this.fullAyahPlayer()?.pause();
    this.wordAudioService.stop();

    this.currentIndex.update(
      index => index - 1,
    );

    this.selectedWord.set(null);

  }

  // =====================================
  // SURAH NAVIGATION
  // =====================================

  nextSurah(): void {

    if (!this.loading() && this.surahId() < 114) {

      this.navigateToSurah(
        this.surahId() + 1,
      );

    }

  }

  previousSurah(): void {

    if (!this.loading() && this.surahId() > 1) {

      this.navigateToSurah(
        this.surahId() - 1,
      );

    }

  }

  // =====================================
  // SELECT WORD
  // =====================================

  async selectWord(word: QuranWord): Promise<void> {
    this.selectedWord.set(word);
    if (word.audio?.trim()) {
      this.fullAyahPlayer()?.pause();
    }
    await this.wordAudioService.toggleWord(word);
  }

  clearSelectedWord(): void {
    this.wordAudioService.stop();
    this.selectedWord.set(null);
  }

  // =====================================
  // DISPLAY OPTIONS
  // =====================================

  setReadingMode(
    mode: 'single' | 'all',
  ): void {

    this.wordAudioService.stop();

    this.readingMode.set(mode);

    this.selectedWord.set(null);

  }

  toggleTranslation(): void {

    this.showTranslation.update(
      value => !value,
    );

  }

  toggleFullAyah(): void {

    this.showFullAyah.update(
      value => !value,
    );

  }

  toggleWordNumbers(): void {

    this.showWordNumbers.update(
      value => !value,
    );

  }

  onAudioAyahChange(index: number): void {
    if (this.loading() || !Number.isInteger(index) ||
        index < 0 || index >= this.ayahs().length) {
      return;
    }
    this.wordAudioService.stop();
    this.currentIndex.set(index);
    this.selectedWord.set(null);
  }
  // =====================================
  // ARABIC FONT SIZE
  // =====================================

  increaseFont(): void {

    this.settingsService.increaseFont();

  }

  decreaseFont(): void {

    this.settingsService.decreaseFont();

  }
  isWordPlaying(wordId: number): boolean {
    return this.wordAudioService.isPlaying(wordId);
  }

  isWordLoading(wordId: number): boolean {
    return this.wordAudioService.isLoading(wordId);
  }

  stopWordAudio(): void {
    this.wordAudioService.stop();
  }

  async replaySelectedWord(): Promise<void> {
    const word = this.selectedWord();
    if (!word?.audio?.trim()) return;
    this.fullAyahPlayer()?.pause();
    await this.wordAudioService.playWord(word);
  }
}
