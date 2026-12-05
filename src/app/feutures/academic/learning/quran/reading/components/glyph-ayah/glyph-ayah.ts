import {
  Component,
  ChangeDetectionStrategy,
  inject,
  input,
  signal,
  effect,
} from '@angular/core';

import {
  QuranGlyphAyah,
} from '../../models/quran.model';

import {
  QuranFontService,
} from '../../services/quran-font.service';

@Component({

  selector: 'app-glyph-ayah',

  standalone: true,

  imports: [],

  templateUrl: './glyph-ayah.html',

  styleUrl: './glyph-ayah.scss',

  changeDetection:
    ChangeDetectionStrategy.OnPush,

})
export class GlyphAyah {

  private readonly fontService =
    inject(QuranFontService);

  // Component inputs

  readonly ayah =
    input.required<QuranGlyphAyah>();

  readonly fontSize =
    input(48);

  // Font state

  readonly glyphReady =
    signal(false);

  readonly loading =
    signal(true);

  constructor() {

    effect(onCleanup => {

      const ayah = this.ayah();

      let active = true;

      this.glyphReady.set(false);

      this.loading.set(true);

      onCleanup(() => {

        active = false;

      });

      void this.fontService

        .loadChunks(ayah.chunks)

        .then(ready => {

          if (!active) {
            return;
          }

          this.glyphReady.set(ready);

        })

        .catch(error => {

          if (!active) {
            return;
          }

          this.glyphReady.set(false);

          console.error(
            '[Quran Reader] Font rendering failed:',
            error,
          );

        })

        .finally(() => {

          if (active) {

            this.loading.set(false);

          }

        });

    });

  }

}