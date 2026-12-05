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

  WordByWordSurahResponse,

  WordByWordAyahResponse,

} from '../models/word-by-word.model';


@Injectable({
  providedIn: 'root',
})
export class WordByWordService {

  private readonly http =
    inject(HttpClient);

  private readonly apiUrl =
    `${environment.apiUrl}/quran/word-by-word`;


  // =====================================
  // GET COMPLETE SURAH
  // =====================================

  getSurah(

    surahId: number,

  ): Observable<WordByWordSurahResponse> {

    return this.http.get<WordByWordSurahResponse>(

      `${this.apiUrl}/surahs/${surahId}`,

    );

  }


  // =====================================
  // GET SINGLE AYAH
  // =====================================

  getAyah(

    surahId: number,

    ayahId: number,

  ): Observable<WordByWordAyahResponse> {

    return this.http.get<WordByWordAyahResponse>(

      `${this.apiUrl}/surahs/${surahId}/ayahs/${ayahId}`,

    );

  }

}