import {
  Injectable,
  inject,
} from '@angular/core';

import {
  HttpClient,
  HttpParams,
} from '@angular/common/http';

import {
  Observable,
} from 'rxjs';

import {
  environment,
} from '../../../../../../../environments/environment';

import {
  SurahsResponse,
  SurahResponse,
  AyahResponse,
  JuzResponse,
  PageResponse,
} from '../models/quran.model';

@Injectable({
  providedIn: 'root',
})
export class QuranReadingService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    `${environment.apiUrl}/quran/reading`;

  // Get all surahs

  getSurahs(): Observable<SurahsResponse> {

    return this.http.get<SurahsResponse>(
      `${this.apiUrl}/surahs`
    );

  }

  // Get complete surah or ayah range

  getSurah(
    surahId: number,
    from?: number,
    to?: number,
  ): Observable<SurahResponse> {

    let params = new HttpParams();

    if (from !== undefined) {
      params = params.set('from', from);
    }

    if (to !== undefined) {
      params = params.set('to', to);
    }

    return this.http.get<SurahResponse>(
      `${this.apiUrl}/surahs/${surahId}`,
      { params },
    );

  }

  // Get single ayah

  getAyah(
    surahId: number,
    ayahId: number,
  ): Observable<AyahResponse> {

    return this.http.get<AyahResponse>(
      `${this.apiUrl}/surahs/${surahId}/ayahs/${ayahId}`
    );

  }

  // Get juz

  getJuz(
    juzId: number,
  ): Observable<JuzResponse> {

    return this.http.get<JuzResponse>(
      `${this.apiUrl}/juz/${juzId}`
    );

  }

  // Get mushaf page

  getPage(
    pageId: number,
  ): Observable<PageResponse> {

    return this.http.get<PageResponse>(
      `${this.apiUrl}/pages/${pageId}`
    );

  }

}