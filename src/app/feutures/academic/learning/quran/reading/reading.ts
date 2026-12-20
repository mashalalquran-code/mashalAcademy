import {
  Component,
  OnInit,
  ChangeDetectionStrategy,
  DestroyRef,
  computed,
  inject,
  signal,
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

// Components

import {
  GlyphAyah,
} from './components/glyph-ayah/glyph-ayah';
import {
  QuranAudioPlayer,
} from '../audio/components/audio-player/audio-player';
import {
  ReadingSettings,
} from './components/reading-settings/reading-settings';

// Services

import {
  QuranGlyphService,
} from './services/quran-glyph.service';

import {
  QuranReadingService,
} from './services/quran-reading.service';

import {
  ReadingSettingsService,
} from './services/reading-settings.service';

// Models

import type {
  QuranGlyphAyah,
  QuranSurah,
} from './models/quran.model';
import {
  QuranTranslationService,
} from '../translation/services/quran-translation.service';

@Component({

  selector: 'app-reading',

  standalone: true,

  imports: [

    GlyphAyah,

    ReadingSettings,
    QuranAudioPlayer,

  ],

  templateUrl: './reading.html',

  styleUrl: './reading.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class Reading implements OnInit {

  // =====================================
  // DEPENDENCY INJECTION
  // =====================================

  private readonly quranService =
    inject(QuranReadingService);

  private readonly glyphService =
    inject(QuranGlyphService);

  private readonly route =
    inject(ActivatedRoute);

  private readonly router =
    inject(Router);

  private readonly destroyRef =
    inject(DestroyRef);

  readonly settingsService =
    inject(ReadingSettingsService);

  // =====================================
  // QURAN DATA
  // =====================================

  readonly surahs =
    signal<QuranSurah[]>([]);

  readonly ayahs =
    signal<QuranGlyphAyah[]>([]);

  readonly surahId = signal(1);

  readonly currentIndex = signal(0);

  readonly totalAyahs = signal(0);

  // =====================================
  // READING SETTINGS
  // =====================================

  readonly settings =
    this.settingsService.settings;

  readonly fontFamily =
    this.settingsService.fontFamily;

  readonly effectiveFontWeight =
    this.settingsService.effectiveFontWeight;

  readonly effectiveWordSpacing =
    this.settingsService.effectiveWordSpacing;

  readonly fontSize = computed(() =>

    this.settings().fontSize,

  );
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

  readonly fontMode = computed<
    'unicode' | 'glyph'
  >(() =>

    this.settingsService.isGlyph()

      ? 'glyph'

      : 'unicode',

  );

private readonly translationService =
  inject(QuranTranslationService);
  // =====================================
  // UI STATE
  // =====================================

  readonly loading = signal(false);

  readonly loadingSurahs = signal(false);

  readonly error = signal('');

  readonly surahListError = signal('');

  readonly readingMode =
    signal<'single' | 'all'>('single');

  // =====================================
  // CURRENT AYAH
  // =====================================

  readonly currentAyah =
  computed<QuranGlyphAyah | null>(() =>

    this.ayahs()[this.currentIndex()] ?? null,

  );

  // =====================================
  // AYAH NAVIGATION STATE
  // =====================================

  readonly isFirstAyah = computed(() =>

    this.ayahs().length === 0 ||

    this.currentIndex() <= 0,

  );

  readonly isLastAyah = computed(() =>

    this.ayahs().length === 0 ||

    this.currentIndex() >=
      this.ayahs().length - 1,

  );

  // =====================================
  // READING POSITION
  // =====================================

  readonly progress = computed(() => {

    const total = this.ayahs().length;

    if (total === 0) {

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

 ngOnInit(): void {

  this.loadSurahs();

  this.observeRoute();

  this.observeTranslations();

}

  // =====================================
  // LOAD ALL SURAHS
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

        error: error => {

          console.error(
            '[Quran Reader] Failed to load surahs:',
            error,
          );

          this.surahListError.set(
            'Unable to load surahs.',
          );

          this.loadingSurahs.set(false);

        },

      });

  }

  // =====================================
  // OBSERVE ROUTE CHANGES
  // =====================================

  private observeRoute(): void {

    this.route.paramMap

      .pipe(

        map(params =>
          Number(params.get('surahId')),
        ),

        distinctUntilChanged(),

        tap(id => {

          this.surahId.set(id);

          this.error.set('');

          this.loading.set(true);

          this.ayahs.set([]);

          this.totalAyahs.set(0);

          this.currentIndex.set(0);

        }),

        switchMap(id => {

          if (!this.isValidSurah(id)) {

            this.error.set(
              'Invalid surah number.',
            );

            return of(null);

          }

          // Load Unicode text and glyph chunks

          return this.glyphService

            .getSurah(id)

            .pipe(

              catchError(error => {

                console.error(
                  '[Quran Reader] Failed to load surah:',
                  id,
                  error,
                );

                this.error.set(

                  error.status === 404

                    ? 'Surah not found.'

                    : 'Unable to load Quran data.',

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

        }

        this.loading.set(false);

      });

  }

  // =====================================
  // VALIDATE SURAH NUMBER
  // =====================================

  private isValidSurah(
    id: number,
  ): boolean {

    return (

      Number.isInteger(id) &&

      id >= 1 &&

      id <= 114

    );

  }

  // =====================================
  // NAVIGATE TO SURAH
  // =====================================

  private navigateToSurah(
    id: number,
  ): void {

    if (!this.isValidSurah(id)) {

      return;

    }

    void this.router.navigate([

      '/academic/quran/reading',

      id,

    ]);

  }

  // =====================================
  // SELECT SURAH
  // =====================================

  selectSurah(event: Event): void {

    const select =
      event.target as HTMLSelectElement;

    const id = Number(select.value);

    this.navigateToSurah(id);

  }

  // =====================================
  // SELECT AYAH
  // =====================================

  selectAyah(event: Event): void {

    const select =
      event.target as HTMLSelectElement;

    const index = Number(select.value);

    if (

      !Number.isInteger(index) ||

      index < 0 ||

      index >= this.ayahs().length

    ) {

      return;

    }

    this.currentIndex.set(index);

    this.readingMode.set('single');

  }

  // =====================================
  // NEXT AYAH
  // =====================================

  nextAyah(): void {

    if (

      this.loading() ||

      this.isLastAyah()

    ) {

      return;

    }

    this.currentIndex.update(

      index => index + 1,

    );

  }

  // =====================================
  // PREVIOUS AYAH
  // =====================================

  previousAyah(): void {

    if (

      this.loading() ||

      this.isFirstAyah()

    ) {

      return;

    }

    this.currentIndex.update(

      index => index - 1,

    );

  }

  // =====================================
  // NEXT SURAH
  // =====================================

  nextSurah(): void {

    if (this.loading()) {

      return;

    }

    const id = this.surahId();

    if (

      this.isValidSurah(id) &&

      id < 114

    ) {

      this.navigateToSurah(id + 1);

    }

  }

  // =====================================
  // PREVIOUS SURAH
  // =====================================

  previousSurah(): void {

    if (this.loading()) {

      return;

    }

    const id = this.surahId();

    if (

      this.isValidSurah(id) &&

      id > 1

    ) {

      this.navigateToSurah(id - 1);

    }

  }

  // =====================================
  // READING MODE
  // =====================================

  setReadingMode(
    mode: 'single' | 'all',
  ): void {

    this.readingMode.set(mode);

  }

  // =====================================
  // FONT MODE
  // =====================================

  setFontMode(
    mode: 'unicode' | 'glyph',
  ): void {

    this.settingsService.setFontStyle(mode);

  }

  // =====================================
  // INCREASE FONT SIZE
  // =====================================

  increaseFont(): void {

    this.settingsService.increaseFont();

  }

  // =====================================
  // DECREASE FONT SIZE
  // =====================================

  decreaseFont(): void {

    this.settingsService.decreaseFont();

  }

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

        if (

          !Number.isInteger(id) ||

          id < 1 ||

          id > 114

        ) {

          return of(null);

        }

        return this.translationService

          .getSurah(id, 'ps')

          .pipe(

            catchError(() => {

              this.translationError.set(

                'Unable to load Pashto translation.',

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
          Partial<Record<number, string>> = {};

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

  onAudioAyahChange(index: number): void {
    if (this.loading() || !Number.isInteger(index) ||
        index < 0 || index >= this.ayahs().length) {
      return;
    }
    this.currentIndex.set(index);
  }

}
