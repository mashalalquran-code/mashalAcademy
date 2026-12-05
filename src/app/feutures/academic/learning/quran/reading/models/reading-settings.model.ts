export type QuranFontStyle =

  | 'unicode'
  | 'glyph'
  | 'hafs-v20'
  | 'hafs-v22'
  | 'uthman-taha'
  | 'uthman-taha-bold';


export type QuranReadingTheme =

  | 'light'
  | 'dark'
  | 'sepia';


export type QuranTextAlignment =

  | 'right'
  | 'center'
  | 'left';


export type QuranFontWeight =

  | 'normal'
  | 'bold';


export interface ReadingSettings {

  fontStyle: QuranFontStyle;

  fontSize: number;

  fontWeight: QuranFontWeight;

  lineHeight: number;

  wordSpacing: number;

  textColor: string;

  backgroundColor: string;

  theme: QuranReadingTheme;

  alignment: QuranTextAlignment;

}


export const QURAN_FONT_OPTIONS = [

  {
    value: 'unicode',
    label: 'Normal Arabic',
    family: 'serif',
  },

  {
    value: 'glyph',
    label: 'Madani Script QCF V4',
    family: 'QuranUnicode',
  },

  {
    value: 'hafs-v20',
    label: 'Uthmani Hafs V20',
    family: 'HafsV20',
  },

  {
    value: 'hafs-v22',
    label: 'Uthmani Hafs V22',
    family: 'HafsV22',
  },

  {
    value: 'uthman-taha',
    label: 'Uthman Taha Naskh',
    family: 'UthmanTaha',
  },

  {
    value: 'uthman-taha-bold',
    label: 'Uthman Taha Bold',
    family: 'UthmanTahaBold',
  },

] as const;


export const QURAN_READING_THEMES = {

  light: {

    textColor: '#1f2937',

    backgroundColor: '#ffffff',

  },

  dark: {

    textColor: '#f1f5f9',

    backgroundColor: '#172033',

  },

  sepia: {

    textColor: '#513b25',

    backgroundColor: '#f5edda',

  },

} as const;


export const DEFAULT_READING_SETTINGS:
  ReadingSettings = {

    fontStyle: 'glyph',

    fontSize: 48,

    fontWeight: 'normal',

    lineHeight: 2.3,

    wordSpacing: 0,

    textColor: '#1f2937',

    backgroundColor: '#ffffff',

    theme: 'light',

    alignment: 'center',

};