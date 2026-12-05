import {
  Injectable,
  inject,
} from '@angular/core';

import {
  HttpClient,
} from '@angular/common/http';

import {
  Observable,
} from 'rxjs';

import {
  environment,
} from '../../../../../../../environments/environment';

import {
  GlyphSurahResponse,
  GlyphAyahResponse,
} from '../models/quran.model';

@Injectable({
  providedIn: 'root',
})
export class QuranGlyphService {

  private readonly http =
    inject(HttpClient);

  private readonly apiUrl =
    `${environment.apiUrl}/quran/glyphs`;

  getSurah(
    surahId: number,
  ): Observable<GlyphSurahResponse> {

    return this.http.get<GlyphSurahResponse>(
      `${this.apiUrl}/surahs/${surahId}`,
    );

  }

  getAyah(
    surahId: number,
    ayahId: number,
  ): Observable<GlyphAyahResponse> {

    return this.http.get<GlyphAyahResponse>(
      `${this.apiUrl}/surahs/${surahId}/ayahs/${ayahId}`,
    );

  }

}