import {
  Injectable,
  signal,
  computed,
} from '@angular/core';

import {
  DEFAULT_READING_SETTINGS,
  QURAN_FONT_OPTIONS,
  QURAN_READING_THEMES,
} from '../models/reading-settings.model';

import type {
  ReadingSettings,
  QuranReadingTheme,
  QuranFontStyle,
} from '../models/reading-settings.model';


@Injectable({
  providedIn: 'root',
})
export class ReadingSettingsService {

  private readonly storageKey =
    'mashalify-quran-reading-settings-v1';


  private readonly state =
    signal<ReadingSettings>(
      this.loadSettings(),
    );


  readonly settings =
    this.state.asReadonly();


  readonly isGlyph = computed(() =>

    this.settings().fontStyle === 'glyph',

  );


  readonly fontFamily = computed(() => {

    const selected = QURAN_FONT_OPTIONS.find(

      font =>
        font.value === this.settings().fontStyle,

    );

    return selected?.family ?? 'QuranUnicode';

  });


  readonly effectiveFontWeight = computed(() => {

    if (this.isGlyph()) {
      return 'normal';
    }

    if (
      this.settings().fontStyle ===
      'uthman-taha-bold'
    ) {
      return 'bold';
    }

    return this.settings().fontWeight;

  });


  readonly effectiveWordSpacing = computed(() =>

    this.isGlyph()

      ? 0

      : this.settings().wordSpacing,

  );


  // =====================================
  // UPDATE SETTINGS
  // =====================================

  updateSettings(
    changes: Partial<ReadingSettings>,
  ): void {

    const next = this.validateSettings({

      ...this.state(),

      ...changes,

    });

    this.state.set(next);

    this.saveSettings();

  }


  // =====================================
  // FONT STYLE
  // =====================================

  setFontStyle(
    fontStyle: QuranFontStyle,
  ): void {

    this.updateSettings({

      fontStyle,

    });

  }


  // =====================================
  // READING THEME
  // =====================================

  setTheme(
    theme: QuranReadingTheme,
  ): void {

    const colors =
      QURAN_READING_THEMES[theme];

    if (!colors) {
      return;
    }

    this.updateSettings({

      theme,

      textColor: colors.textColor,

      backgroundColor: colors.backgroundColor,

    });

  }


  // =====================================
  // FONT SIZE
  // =====================================

  increaseFont(): void {

    this.updateSettings({

      fontSize:
        this.settings().fontSize + 4,

    });

  }


  decreaseFont(): void {

    this.updateSettings({

      fontSize:
        this.settings().fontSize - 4,

    });

  }


  // =====================================
  // RESET SETTINGS
  // =====================================

  resetSettings(): void {

    this.state.set({

      ...DEFAULT_READING_SETTINGS,

    });

    this.saveSettings();

  }


  // =====================================
  // LOCAL STORAGE
  // =====================================

  private saveSettings(): void {

    try {

      if (
        typeof localStorage === 'undefined'
      ) {
        return;
      }

      localStorage.setItem(

        this.storageKey,

        JSON.stringify(this.state()),

      );

    } catch {

      // Reading remains available
      // even if storage is disabled.

    }

  }


  private loadSettings(): ReadingSettings {

    try {

      if (
        typeof localStorage === 'undefined'
      ) {

        return {
          ...DEFAULT_READING_SETTINGS,
        };

      }

      const stored = localStorage.getItem(
        this.storageKey,
      );

      if (!stored) {

        return {
          ...DEFAULT_READING_SETTINGS,
        };

      }

      return this.validateSettings(
        JSON.parse(stored),
      );

    } catch {

      return {
        ...DEFAULT_READING_SETTINGS,
      };

    }

  }


  // =====================================
  // VALIDATE SETTINGS
  // =====================================

  private validateSettings(
    value: unknown,
  ): ReadingSettings {

    const defaults =
      DEFAULT_READING_SETTINGS;

    const data =

      value && typeof value === 'object'

        ? value as Partial<ReadingSettings>

        : {};


    const validFont =
      QURAN_FONT_OPTIONS.some(

        font => font.value === data.fontStyle,

      );


    return {

      fontStyle: validFont

        ? data.fontStyle!

        : defaults.fontStyle,


      fontSize: this.clampNumber(

        data.fontSize,

        20,

        100,

        defaults.fontSize,

      ),


      fontWeight:

        data.fontWeight === 'bold'

          ? 'bold'

          : 'normal',


      lineHeight: this.clampNumber(

        data.lineHeight,

        1.5,

        3.5,

        defaults.lineHeight,

      ),


      wordSpacing: this.clampNumber(

        data.wordSpacing,

        0,

        12,

        defaults.wordSpacing,

      ),


      textColor: this.validColor(

        data.textColor,

        defaults.textColor,

      ),


      backgroundColor: this.validColor(

        data.backgroundColor,

        defaults.backgroundColor,

      ),


      theme:

        data.theme === 'dark' ||
        data.theme === 'sepia'

          ? data.theme

          : 'light',


      alignment:

        data.alignment === 'right' ||
        data.alignment === 'left'

          ? data.alignment

          : 'center',

    };

  }


  private clampNumber(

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


  private validColor(

    value: unknown,

    fallback: string,

  ): string {

    return (

      typeof value === 'string' &&

      /^#[0-9a-fA-F]{6}$/.test(value)

    )

      ? value

      : fallback;

  }

}