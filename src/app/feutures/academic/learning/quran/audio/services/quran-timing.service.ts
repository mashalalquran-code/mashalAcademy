import {
  Injectable,
  inject,
} from '@angular/core';

import {
  HttpClient,
  HttpParams,
} from '@angular/common/http';

import type {
  Observable,
} from 'rxjs';

import {
  environment,
} from '../../../../../../../environments/environment';

import type {
  AyahTimingResponse,
  TimingRecordingsResponse,
  TimingReference,
} from '../models/word-timing.model';


@Injectable({
  providedIn: 'root',
})
export class QuranTimingService {

  private readonly http =
    inject(HttpClient);

  private readonly apiUrl =
    `${environment.apiUrl}/quran/timing`;


  // =====================================
  // AVAILABLE TIMING RECORDINGS
  // =====================================

  getRecordings():
    Observable<TimingRecordingsResponse> {

    return this.http.get<TimingRecordingsResponse>(

      `${this.apiUrl}/recordings`,

    );

  }


  // =====================================
  // AYAH TIMING SEGMENTS
  // =====================================

  getAyahTiming(

    reference: TimingReference,

  ): Observable<AyahTimingResponse> {

    const params = new HttpParams()

      .set(
        'reciterId',
        reference.reciterId,
      )

      .set(
        'audioFolder',
        reference.audioFolder,
      );

    return this.http.get<AyahTimingResponse>(

      `${this.apiUrl}/surahs/${reference.surah}/ayahs/${reference.ayah}`,

      { params },

    );

  }

}