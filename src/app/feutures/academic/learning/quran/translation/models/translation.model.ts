export interface QuranTranslatedAyah {

  surah: number;

  ayah: number;

  text: string;

  page: number | null;

  juz: number | null;

  translation: string | null;

}


export interface TranslationSurahResponse {

  success: boolean;

  surah: number;

  language: string;

  edition: string;

  totalAyahs: number;

  translatedAyahs: number;

  ayahs: QuranTranslatedAyah[];

}


export interface TranslationAyahResponse {

  success: boolean;

  language: string;

  edition: string;

  ayah: QuranTranslatedAyah;

}


export interface TranslationLanguage {

  language: string;

  edition: string;

  totalAyahs: number;

}


export interface TranslationLanguagesResponse {

  success: boolean;

  languages: TranslationLanguage[];

}