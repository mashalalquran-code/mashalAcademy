import { Injectable } from '@angular/core';

import {
  QuranGlyphChunk,
} from '../models/quran.model';

@Injectable({
  providedIn: 'root',
})
export class QuranFontService {

  private readonly loadedFonts =
    new Set<string>();

  private readonly pendingFonts =
    new Map<string, Promise<boolean>>();

  // Validate font family

  private isValidFamily(
    family: string,
  ): boolean {

    return /^QCF4_Hafs_(0[1-9]|[1-3][0-9]|4[0-7])_W$/
      .test(family);

  }

  // Load font

  async loadFont(
    family: string,
  ): Promise<boolean> {

    if (!this.isValidFamily(family)) {

      console.error(
        'Invalid Quran font family:',
        family,
      );

      return false;

    }

    if (typeof document === 'undefined') {
      return false;
    }

    if (this.loadedFonts.has(family)) {
      return true;
    }

    const pending =
      this.pendingFonts.get(family);

    if (pending) {
      return pending;
    }

    const request =
      this.loadFontInternal(family);

    this.pendingFonts.set(family, request);

    try {

      return await request;

    } finally {

      this.pendingFonts.delete(family);

    }

  }

  // Load font from public directory

  private async loadFontInternal(
    family: string,
  ): Promise<boolean> {

    const fontUrl = new URL(

      `fonts/quran/font/${family}.ttf`,

      document.baseURI,

    ).href;

    try {

      console.log(
        '[Quran Font] Loading:',
        fontUrl,
      );

      const font = new FontFace(

        family,

        `url("${fontUrl}") format("truetype")`,

        {
          weight: 'normal',
          style: 'normal',
          display: 'block',
        },

      );

      const loadedFont =
        await font.load();

      document.fonts.add(loadedFont);

      this.loadedFonts.add(family);

      console.log(
        '[Quran Font] Loaded successfully:',
        family,
      );

      return true;

    } catch (error) {

      console.error(
        '[Quran Font] Loading failed:',
        {
          family,
          fontUrl,
          error,
        },
      );

      return false;

    }

  }

  // Load required ayah fonts

  async loadChunks(
    chunks: QuranGlyphChunk[],
  ): Promise<boolean> {

    if (!Array.isArray(chunks) || !chunks.length) {

      console.warn(
        '[Quran Font] No glyph chunks found.',
      );

      return false;

    }

    const families = [

      ...new Set(
        chunks.map(chunk => chunk.family),
      ),

    ];

    console.log(
      '[Quran Font] Required families:',
      families,
    );

    const results = await Promise.all(

      families.map(family =>
        this.loadFont(family),
      ),

    );

    return results.every(
      result => result,
    );

  }

}