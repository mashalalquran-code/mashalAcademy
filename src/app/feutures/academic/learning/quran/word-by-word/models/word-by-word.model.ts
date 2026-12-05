export interface QuranWord {

  id: number;

  position: number;

  text: string | null;

  simple: string | null;

  translation: string | null;

  audio: string | null;

  page: number | null;

}


export interface WordByWordAyah {

  surah: number;

  ayah: number;

  text: string;

  page: number | null;

  juz: number | null;

  words: QuranWord[];

}


export interface WordByWordSurahResponse {

  success: boolean;

  surah: number;

  totalAyahs: number;

  totalWords: number;

  ayahs: WordByWordAyah[];

}


export interface WordByWordAyahResponse {

  success: boolean;

  ayah: WordByWordAyah & {

    totalWords: number;

  };

}