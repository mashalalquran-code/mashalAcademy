export interface QuranAyah {
  surah: number;
  ayah: number;
  text: string;
  page: number | null;
  juz: number | null;
}

export interface QuranSurah {
  surah: number;
  ayahCount: number;
}

export interface SurahsResponse {
  success: boolean;
  total: number;
  surahs: QuranSurah[];
}

export interface SurahResponse {
  success: boolean;
  surah: number;
  totalAyahs: number;
  returnedAyahs: number;
  from: number;
  to: number;
  ayahs: QuranAyah[];
}

export interface AyahResponse {
  success: boolean;
  ayah: QuranAyah;
}

export interface JuzResponse {
  success: boolean;
  juz: number;
  total: number;
  ayahs: QuranAyah[];
}

export interface PageResponse {
  success: boolean;
  page: number;
  total: number;
  ayahs: QuranAyah[];
}

export interface QuranGlyphChunk {

  surah: number;

  ayah: number;

  chunk: number;

  p: number;

  family: string;

  file: string;

  text: string;

}

export interface QuranGlyphAyah
  extends QuranAyah {

  chunks: QuranGlyphChunk[];

}

export interface GlyphSurahResponse {

  success: boolean;

  surah: number;

  totalAyahs: number;

  ayahs: QuranGlyphAyah[];

}

export interface GlyphAyahResponse {

  success: boolean;

  ayah: QuranGlyphAyah;

}
