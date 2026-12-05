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

import type {

  TranslationSurahResponse,

  TranslationAyahResponse,

  TranslationLanguagesResponse,

} from '../models/translation.model';


@Injectable({
  providedIn: 'root',
})
export class QuranTranslationService {

  private readonly http =
    inject(HttpClient);

  private readonly apiUrl =
    `${environment.apiUrl}/quran/translation`;


  // Available Languages

  getLanguages():
    Observable<TranslationLanguagesResponse> {

    return this.http.get<TranslationLanguagesResponse>(

      `${this.apiUrl}/languages`,

    );

  }


  // Complete Surah

  getSurah(
    surahId: number,
    language = 'ps',
  ): Observable<TranslationSurahResponse> {

    return this.http.get<TranslationSurahResponse>(

      `${this.apiUrl}/${language}/surahs/${surahId}`,

    );

  }


  // Single Ayah

  getAyah(
    surahId: number,
    ayahId: number,
    language = 'ps',
  ): Observable<TranslationAyahResponse> {

    return this.http.get<TranslationAyahResponse>(

      `${this.apiUrl}/${language}/surahs/${surahId}/ayahs/${ayahId}`,

    );

  }

}