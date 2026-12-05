import {
  Injectable,
  inject,
  signal,
} from '@angular/core';

import type {
  Subscription,
} from 'rxjs';

import {
  QuranTimingService,
} from './quran-timing.service';

import {
  createTimingKey,
} from '../models/word-timing.model';

import type {
  AyahTimingResponse,
  TimingReference,
  WordTimingSegment,
  SynchronizationStatus,
} from '../models/word-timing.model';


@Injectable()
export class WordSynchronizationService {

  private readonly timingService =
    inject(QuranTimingService);


  // =====================================
  // INTERNAL STATE
  // =====================================

  private segments: WordTimingSegment[] = [];

  private currentKey = '';

  private requestVersion = 0;

  private request:
    Subscription | null = null;


  // =====================================
  // SIGNAL STATE
  // =====================================

  private readonly activeWordIdsState =
    signal<number[]>([]);

  private readonly statusState =
    signal<SynchronizationStatus>('idle');

  private readonly reasonState =
    signal<string | null>(null);

  private readonly enabledState =
    signal(true);


  // =====================================
  // PUBLIC SIGNALS
  // =====================================

  readonly activeWordIds =
    this.activeWordIdsState.asReadonly();

  readonly status =
    this.statusState.asReadonly();

  readonly reason =
    this.reasonState.asReadonly();

  readonly enabled =
    this.enabledState.asReadonly();


  // =====================================
  // TIMING CACHE
  // =====================================

  private readonly cache =
    new Map<string, AyahTimingResponse>();

  private readonly maxCacheSize = 100;


  // =====================================
  // LOAD TIMING
  // =====================================

  load(reference: TimingReference): void {

    const key =
      createTimingKey(reference);

    if (
      key === this.currentKey &&
      (
        this.status() === 'ready' ||
        this.status() === 'loading'
      )
    ) {
      return;
    }

    this.reset();

    this.currentKey = key;

    const version =
      ++this.requestVersion;


    // Use cached data when available.

    const cached =
      this.cache.get(key);

    if (cached) {

      this.applyResponse(cached);

      return;

    }

    this.statusState.set('loading');

    this.request = this.timingService

      .getAyahTiming(reference)

      .subscribe({

        next: response => {

          if (
            version !== this.requestVersion ||
            key !== this.currentKey
          ) {
            return;
          }

          const responseKey =
            createTimingKey(response);

          if (responseKey !== key) {

            this.segments = [];

            this.clearHighlight();

            this.statusState.set('error');

            this.reasonState.set(
              'recording-mismatch',
            );

            return;

          }

          this.saveToCache(
            key,
            response,
          );

          this.applyResponse(response);

        },

        error: () => {

          if (
            version !== this.requestVersion
          ) {
            return;
          }

          this.segments = [];

          this.clearHighlight();

          this.statusState.set('error');

          this.reasonState.set(
            'timing-request-failed',
          );

        },

      });

  }


  // =====================================
  // APPLY API RESPONSE
  // =====================================

  private applyResponse(
    response: AyahTimingResponse,
  ): void {

    this.clearHighlight();

    if (
      !response.success ||
      !response.available ||
      !response.segments.length
    ) {

      this.segments = [];

      this.statusState.set(
        'unavailable',
      );

      this.reasonState.set(
        response.reason ??
        'timing-unavailable',
      );

      return;

    }

    const segments =
      [...response.segments].sort(

        (a, b) =>
          a.startMs - b.startMs,

      );

    let previousEnd = 0;

    for (const segment of segments) {

      if (

        !Number.isInteger(segment.startMs) ||

        !Number.isInteger(segment.endMs) ||

        segment.startMs < previousEnd ||

        segment.endMs <= segment.startMs ||

        !segment.wordIds.length ||

        !segment.wordIds.every(
          id =>
            Number.isSafeInteger(id) &&
            id > 0,
        )

      ) {

        this.segments = [];

        this.statusState.set('error');

        this.reasonState.set(
          'invalid-timing-response',
        );

        return;

      }

      previousEnd = segment.endMs;

    }

    this.segments = segments;

    this.statusState.set('ready');

    this.reasonState.set(null);

  }


  // =====================================
  // UPDATE HIGHLIGHT FROM AUDIO TIME
  // =====================================

  updateTime(

    reference: TimingReference,

    currentTime: number,

  ): void {

    if (

      !this.enabled() ||

      this.status() !== 'ready' ||

      createTimingKey(reference) !==
        this.currentKey ||

      !Number.isFinite(currentTime) ||

      currentTime < 0

    ) {

      this.clearHighlight();

      return;

    }

    const currentMs =
      currentTime * 1000;

    const segment =
      this.findSegment(currentMs);

    if (!segment) {

      this.clearHighlight();

      return;

    }

    const previous =
      this.activeWordIds();

    const next =
      segment.wordIds;

    const unchanged =

      previous.length === next.length &&

      previous.every(
        (id, index) => id === next[index],
      );

    if (!unchanged) {

      this.activeWordIdsState.set(
        [...next],
      );

    }

  }


  // =====================================
  // FAST SEGMENT SEARCH
  // =====================================

  private findSegment(

    currentMs: number,

  ): WordTimingSegment | null {

    let low = 0;

    let high =
      this.segments.length - 1;

    while (low <= high) {

      const middle =
        Math.floor((low + high) / 2);

      const segment =
        this.segments[middle];

      if (
        currentMs < segment.startMs
      ) {

        high = middle - 1;

      } else if (
        currentMs >= segment.endMs
      ) {

        low = middle + 1;

      } else {

        return segment;

      }

    }

    return null;

  }


  // =====================================
  // ENABLE / DISABLE HIGHLIGHT
  // =====================================

  setEnabled(enabled: boolean): void {

    this.enabledState.set(enabled);

    if (!enabled) {

      this.clearHighlight();

    }

  }


  // =====================================
  // CHECK ACTIVE WORD
  // =====================================

  isActiveWord(wordId: number): boolean {

    return this.activeWordIds()
      .includes(wordId);

  }


  // =====================================
  // CLEAR HIGHLIGHT
  // =====================================

  clearHighlight(): void {

    if (this.activeWordIds().length) {

      this.activeWordIdsState.set([]);

    }

  }


  // =====================================
  // CACHE MANAGEMENT
  // =====================================

  private saveToCache(

    key: string,

    response: AyahTimingResponse,

  ): void {

    if (!response.available) {
      return;
    }

    if (
      this.cache.size >= this.maxCacheSize
    ) {

      const oldest =
        this.cache.keys().next().value;

      if (oldest !== undefined) {

        this.cache.delete(oldest);

      }

    }

    this.cache.set(
      key,
      response,
    );

  }


  // =====================================
  // RESET CURRENT SYNCHRONIZATION
  // =====================================

  reset(): void {

    this.requestVersion++;

    this.request?.unsubscribe();

    this.request = null;

    this.segments = [];

    this.currentKey = '';

    this.clearHighlight();

    this.statusState.set('idle');

    this.reasonState.set(null);

  }


  // =====================================
  // COMPLETE CLEANUP
  // =====================================

  destroy(): void {

    this.reset();

    this.cache.clear();

  }

}