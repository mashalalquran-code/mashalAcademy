import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
} from '@angular/core';

import {
  ReadingSettingsService,
} from '../../services/reading-settings.service';

import {
  QURAN_FONT_OPTIONS,
} from '../../models/reading-settings.model';

import type {
  QuranFontStyle,
  QuranReadingTheme,
  QuranTextAlignment,
  QuranFontWeight,
} from '../../models/reading-settings.model';


@Component({

  selector: 'app-reading-settings',

  standalone: true,

  imports: [],

  templateUrl: './reading-settings.html',

  styleUrl: './reading-settings.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class ReadingSettings {

  readonly service =
    inject(ReadingSettingsService);


  readonly settings =
    this.service.settings;


  readonly fonts =
    QURAN_FONT_OPTIONS;


  readonly isOpen =
    signal(false);


  readonly isGlyph =
    this.service.isGlyph;


  toggleSettings(): void {

    this.isOpen.update(

      value => !value,

    );

  }


  setFont(event: Event): void {

    const value =

      (event.target as HTMLSelectElement)

        .value as QuranFontStyle;

    this.service.setFontStyle(value);

  }


  setFontSize(event: Event): void {

    const value = Number(

      (event.target as HTMLInputElement).value,

    );

    this.service.updateSettings({

      fontSize: value,

    });

  }


  setFontWeight(event: Event): void {

    const value =

      (event.target as HTMLSelectElement)

        .value as QuranFontWeight;

    this.service.updateSettings({

      fontWeight: value,

    });

  }


  setLineHeight(event: Event): void {

    const value = Number(

      (event.target as HTMLInputElement).value,

    );

    this.service.updateSettings({

      lineHeight: value,

    });

  }


  setWordSpacing(event: Event): void {

    const value = Number(

      (event.target as HTMLInputElement).value,

    );

    this.service.updateSettings({

      wordSpacing: value,

    });

  }


  setTextColor(event: Event): void {

    const value =

      (event.target as HTMLInputElement).value;

    this.service.updateSettings({

      textColor: value,

    });

  }


  setBackgroundColor(event: Event): void {

    const value =

      (event.target as HTMLInputElement).value;

    this.service.updateSettings({

      backgroundColor: value,

    });

  }


  setTheme(
    theme: QuranReadingTheme,
  ): void {

    this.service.setTheme(theme);

  }


  setAlignment(
    alignment: QuranTextAlignment,
  ): void {

    this.service.updateSettings({

      alignment,

    });

  }


  resetSettings(): void {

    this.service.resetSettings();

  }

}