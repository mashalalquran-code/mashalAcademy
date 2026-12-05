import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { QAIDA_BOOKS } from '../data/qaida-books';
import {
  getQaidaAudioSource,
  isQaidaAudioAvailable,
  hasQaidaSimpleAudio,
} from '../data/qaida-audio-availability';
import type { QaidaAudioMode, QaidaHotspot } from '../models/qaida.model';

@Component({
  selector: 'app-qaida-reader',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './qaida-reader.html',
  styleUrl: './qaida-reader.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QaidaReader {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly books = QAIDA_BOOKS;
  readonly bookId = signal('noorani');
  readonly lessonId = signal(1);
  readonly book = computed(
    () => this.books.find((b) => b.id === this.bookId()) ?? null,
  );
  readonly lessons = computed(() => this.book()?.lessons ?? []);
  readonly lesson = computed(
    () => this.lessons().find((p) => p.id === this.lessonId()) ?? null,
  );
  readonly hotspots = computed(() => this.lesson()?.hotspots ?? []);
  readonly currentLessonIndex = computed(() =>
    this.lessons().findIndex((p) => p.id === this.lessonId()),
  );
  readonly totalLessons = computed(() => this.lessons().length);
  readonly isFirstLesson = computed(() => this.currentLessonIndex() <= 0);
  readonly isLastLesson = computed(
    () =>
      this.currentLessonIndex() < 0 ||
      this.currentLessonIndex() >= this.totalLessons() - 1,
  );
  readonly lessonProgress = computed(() =>
    this.currentLessonIndex() < 0 || !this.totalLessons()
      ? 0
      : Math.round(
          (100 * (this.currentLessonIndex() + 1)) / this.totalLessons(),
        ),
  );

  // The chapter selector jumps to the page containing the chapter heading.
  readonly chapterStarts = computed(() =>
    this.lessons().flatMap((p) =>
      p.hotspots
        .filter((h) => h.kind === 'chapter-title' && h.chapter !== null)
        .map((h) => ({ chapter: h.chapter!, label: h.label, pageId: p.id })),
    ),
  );
  readonly pageChapters = computed(() => [
    ...new Set(
      this.hotspots().flatMap((h) => (h.chapter === null ? [] : [h.chapter])),
    ),
  ]);
  readonly hasPronunciation = computed(() =>
    this.hotspots().some(
      (h) =>
        Boolean(h.pronunciationAudio) && h.pronunciationAvailable !== false,
    ),
  );
  readonly needsReview = computed(
    () =>
      this.pageChapters().some((ch) => ch >= 11) ||
      this.unavailableAudioCount() > 0,
  );

  readonly activeIndex = signal(-1);
  readonly activeItem = computed<QaidaHotspot | null>(
    () => this.hotspots()[this.activeIndex()] ?? null,
  );
  readonly playing = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly imageError = signal(false);
  readonly imageReady = signal(false);
  readonly imageAttempt = signal(0);
  readonly imageSource = computed(() => {
    const page = this.lesson();
    if (!page) return '';
    return (
      page.image + (this.imageAttempt() ? `?retry=${this.imageAttempt()}` : '')
    );
  });
  readonly autoNext = signal(false);
  readonly repeatCount = signal(1);
  readonly speed = signal(1);
  readonly completed = signal(0);
  readonly audioMode = signal<QaidaAudioMode>('simple');
  readonly debugHotspots = signal(false);
  readonly availableAudioCount = computed(
    () => this.hotspots().filter((item) => this.isAudioAvailable(item)).length,
  );
  readonly unavailableAudioCount = computed(
    () => this.hotspots().length - this.availableAudioCount(),
  );
  readonly canUseSimpleAudio = computed(() => {
    const item = this.activeItem();
    return (
      !!item &&
      this.audioMode() === 'pronunciation' &&
      !!item.pronunciationAudio &&
      hasQaidaSimpleAudio(item)
    );
  });
  readonly isFirstItem = computed(() => this.activeIndex() <= 0);
  readonly isLastItem = computed(
    () =>
      !this.hotspots().length ||
      this.activeIndex() >= this.hotspots().length - 1,
  );
  readonly itemProgress = computed(() =>
    this.activeIndex() < 0 || !this.hotspots().length
      ? 0
      : Math.round((100 * (this.activeIndex() + 1)) / this.hotspots().length),
  );
  readonly activeAudioMode = computed(() => {
    const item = this.activeItem();
    if (!item) return '';
    if (item.kind === 'chapter-number') return 'Chapter number';
    if (item.kind === 'chapter-title') return 'Chapter title';
    if (item.kind === 'bismillah') return 'Bismillah';
    return this.audioMode() === 'pronunciation' && item.pronunciationAudio
      ? 'Pronunciation'
      : 'Simple';
  });

  private audio: HTMLAudioElement | null = null;
  private version = 0;
  private loadingTimer: ReturnType<typeof setTimeout> | null = null;
  private clearLoadingTimer(): void {
    if (this.loadingTimer !== null) clearTimeout(this.loadingTimer);
    this.loadingTimer = null;
  }

  constructor() {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.stop();
        this.activeIndex.set(-1);
        this.imageReady.set(false);
        this.imageError.set(false);
        this.imageAttempt.set(0);
        this.bookId.set(params.get('qaidaId') ?? 'noorani');
        this.lessonId.set(Number(params.get('lessonId') ?? 1));
        if (!this.hasPronunciation()) this.audioMode.set('simple');
      });
    this.destroyRef.onDestroy(() => this.stop());
  }

  selectBook(event: Event): void {
    const book = this.books.find(
      (b) => b.id === (event.target as HTMLSelectElement).value,
    );
    if (book?.lessons.length) this.navigate(book.id, book.lessons[0].id);
  }
  selectLesson(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    if (this.lessons().some((p) => p.id === id))
      this.navigate(this.bookId(), id);
  }
  selectChapter(event: Event): void {
    const control = event.target as HTMLSelectElement;
    const chapter = this.chapterStarts().find(
      (c) => c.chapter === Number(control.value),
    );
    if (chapter) this.navigate(this.bookId(), chapter.pageId);
    control.value = '';
  }
  private navigate(bookId: string, pageId: number): void {
    this.stop();
    void this.router.navigate(['/academic/qaida', bookId, pageId]);
  }
  home(): void {
    this.navigate('noorani', 1);
  }
  nextLesson(): void {
    if (this.isLastLesson()) return;
    const page = this.lessons()[this.currentLessonIndex() + 1];
    if (page) this.navigate(this.bookId(), page.id);
  }
  previousLesson(): void {
    if (this.isFirstLesson()) return;
    const page = this.lessons()[this.currentLessonIndex() - 1];
    if (page) this.navigate(this.bookId(), page.id);
  }

  private isCurrentImage(event: Event): boolean {
    const image = event.target as HTMLImageElement;
    return (
      image.src === new URL(this.imageSource(), this.document.baseURI).href
    );
  }
  onImageLoad(event: Event): void {
    if (!this.isCurrentImage(event)) return;
    this.imageError.set(false);
    this.imageReady.set(true);
  }
  onImageError(event: Event): void {
    if (!this.isCurrentImage(event)) return;
    this.stop();
    this.imageReady.set(false);
    this.imageError.set(true);
  }
  retryImage(): void {
    this.stop();
    this.imageReady.set(false);
    this.imageError.set(false);
    this.imageAttempt.update((n) => n + 1);
  }
  setAudioMode(mode: QaidaAudioMode): void {
    if (
      mode === this.audioMode() ||
      (mode === 'pronunciation' && !this.hasPronunciation())
    )
      return;
    this.stop();
    this.audioMode.set(mode);
  }
  regionsFor(item: QaidaHotspot) {
    return item.regions?.length ? item.regions : [item];
  }
  isAudioAvailable(item: QaidaHotspot): boolean {
    return isQaidaAudioAvailable(item, this.audioMode());
  }
  private sourceFor(item: QaidaHotspot): string {
    // Headings and chapters 1–3 intentionally use their original audio in both modes.
    // A missing pronunciation file for chapter 4+ is an error, never silently replaced.
    return getQaidaAudioSource(item, this.audioMode());
  }
  toggle(index: number): void {
    if (index === this.activeIndex() && (this.playing() || this.loading())) {
      this.stop();
      return;
    }
    this.play(index);
  }
  play(index: number, repetition = 0): void {
    const item = this.hotspots()[index];
    if (!item || !this.imageReady()) return;
    this.releaseAudio();
    this.activeIndex.set(index);
    this.completed.set(repetition);
    const source = this.sourceFor(item);
    if (!this.isAudioAvailable(item)) {
      this.autoNext.set(false);
      this.error.set(`Audio unavailable: ${source}`);
      return;
    }
    const audio = this.document.createElement('audio');
    const version = ++this.version;
    this.audio = audio;
    this.loading.set(true);
    audio.preload = 'auto';
    audio.playbackRate = this.speed();
    audio.preservesPitch = true;
    const current = () => this.version === version && this.audio === audio;
    const fail = (message: string) => {
      if (!current()) return;
      this.releaseAudio();
      this.autoNext.set(false);
      this.error.set(
        `${message}: ${source}. Playback stopped; retry or choose Simple.`,
      );
    };
    const startTimeout = () => {
      this.clearLoadingTimer();
      this.loadingTimer = setTimeout(() => {
        if (current() && this.loading()) fail('Audio loading timed out');
      }, 15000);
    };
    audio.onplaying = () => {
      if (!current()) return;
      this.clearLoadingTimer();
      this.playing.set(true);
      this.loading.set(false);
    };
    audio.onwaiting = () => {
      if (!current()) return;
      this.playing.set(false);
      this.loading.set(true);
      startTimeout();
    };
    audio.onpause = () => {
      if (!current() || audio.ended) return;
      this.clearLoadingTimer();
      this.playing.set(false);
      this.loading.set(false);
      this.autoNext.set(false);
    };
    audio.onerror = () => fail('Audio unavailable');
    audio.onended = () => {
      if (!current()) return;
      const count = repetition + 1;
      // Titles are announced once, while practice items use the selected repeat count.
      const repeats = item.kind === 'item' ? this.repeatCount() : 1;
      if (count < repeats) {
        this.play(index, count);
        return;
      }
      if (this.autoNext() && index + 1 < this.hotspots().length) {
        this.play(index + 1);
        return;
      }
      this.releaseAudio();
      this.completed.set(count);
      this.autoNext.set(false);
    };
    try {
      audio.src = new URL(source, this.document.baseURI).href;
      startTimeout();
      void audio.play().catch((reason: unknown) => {
        const blocked =
          reason instanceof Error && reason.name === 'NotAllowedError';
        fail(
          blocked
            ? 'Browser blocked autoplay; press Retry'
            : 'Unable to play audio',
        );
      });
    } catch {
      fail('Unable to load audio');
    }
  }
  playLesson(): void {
    if (!this.imageReady() || !this.hotspots().length) return;
    this.autoNext.set(true);
    this.play(0);
  }
  next(): void {
    if (!this.isLastItem()) this.play(this.activeIndex() + 1);
  }
  previous(): void {
    if (!this.isFirstItem()) this.play(this.activeIndex() - 1);
  }
  replay(): void {
    if (this.activeIndex() >= 0) this.play(this.activeIndex());
  }
  retry(): void {
    this.replay();
  }
  useSimpleAndRetry(): void {
    if (this.canUseSimpleAudio()) {
      this.setAudioMode('simple');
      this.replay();
    }
  }
  toggleAutoNext(event: Event): void {
    this.autoNext.set((event.target as HTMLInputElement).checked);
  }
  changeSpeed(event: Event): void {
    const speed = Number((event.target as HTMLSelectElement).value);
    if (![0.5, 0.75, 1, 1.25, 1.5].includes(speed)) return;
    this.speed.set(speed);
    if (this.audio) this.audio.playbackRate = speed;
  }
  changeRepeat(event: Event): void {
    const count = Number((event.target as HTMLSelectElement).value);
    if ([1, 2, 3, 5, 10].includes(count)) this.repeatCount.set(count);
  }
  stop(): void {
    this.autoNext.set(false);
    this.releaseAudio();
  }
  private releaseAudio(): void {
    this.clearLoadingTimer();
    ++this.version;
    const audio = this.audio;
    this.audio = null;
    if (audio) {
      audio.onplaying = null;
      audio.onwaiting = null;
      audio.onpause = null;
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    this.playing.set(false);
    this.loading.set(false);
    this.completed.set(0);
    this.error.set('');
  }
}
