import type {
  QuranReciter,
} from '../models/quran-audio.model';

export const QURAN_RECITERS: QuranReciter[] = [

  {
    id: 'alafasy',
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    style: 'murattal',
    qualities: [
      { bitrate: 64, folder: 'Alafasy_64kbps' },
      { bitrate: 128, folder: 'Alafasy_128kbps' },
    ],
  },

  {
    id: 'hudhaify',
    name: 'Ali Al-Hudhaify',
    arabicName: 'علي الحذيفي',
    style: 'murattal',
    qualities: [
      { bitrate: 32, folder: 'Hudhaify_32kbps' },
      { bitrate: 64, folder: 'Hudhaify_64kbps' },
      { bitrate: 128, folder: 'Hudhaify_128kbps' },
    ],
  },

  {
    id: 'sudais',
    name: 'Abdurrahman Al-Sudais',
    arabicName: 'عبد الرحمن السديس',
    style: 'murattal',
    qualities: [
      {
        bitrate: 64,
        folder: 'Abdurrahmaan_As-Sudais_64kbps',
      },
      {
        bitrate: 192,
        folder: 'Abdurrahmaan_As-Sudais_192kbps',
      },
    ],
  },

  {
    id: 'husary',
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    style: 'murattal',
    qualities: [
      { bitrate: 64, folder: 'Husary_64kbps' },
      { bitrate: 128, folder: 'Husary_128kbps' },
    ],
  },

  {
    id: 'husary-mujawwad',
    name: 'Al-Husary - Mujawwad',
    arabicName: 'محمود خليل الحصري - مجود',
    style: 'mujawwad',
    qualities: [
      {
        bitrate: 64,
        folder: 'Husary_Mujawwad_64kbps',
      },
      {
        bitrate: 128,
        folder: 'Husary_128kbps_Mujawwad',
      },
    ],
  },

  {
    id: 'husary-teacher',
    name: 'Al-Husary - Teacher',
    arabicName: 'محمود خليل الحصري - المعلم',
    style: 'muallim',
    qualities: [
      {
        bitrate: 128,
        folder: 'Husary_Muallim_128kbps',
      },
    ],
  },

  {
    id: 'abdul-basit',
    name: 'Abdul Basit - Murattal',
    arabicName: 'عبد الباسط عبد الصمد - مرتل',
    style: 'murattal',
    qualities: [
      {
        bitrate: 64,
        folder: 'Abdul_Basit_Murattal_64kbps',
      },
      {
        bitrate: 192,
        folder: 'Abdul_Basit_Murattal_192kbps',
      },
    ],
  },

  {
    id: 'abdul-basit-mujawwad',
    name: 'Abdul Basit - Mujawwad',
    arabicName: 'عبد الباسط عبد الصمد - مجود',
    style: 'mujawwad',
    qualities: [
      {
        bitrate: 128,
        folder: 'Abdul_Basit_Mujawwad_128kbps',
      },
    ],
  },

  {
    id: 'minshawy',
    name: 'Mohamed Siddiq Al-Minshawy',
    arabicName: 'محمد صديق المنشاوي',
    style: 'murattal',
    qualities: [
      {
        bitrate: 128,
        folder: 'Minshawy_Murattal_128kbps',
      },
    ],
  },

  {
    id: 'minshawy-mujawwad',
    name: 'Al-Minshawy - Mujawwad',
    arabicName: 'محمد صديق المنشاوي - مجود',
    style: 'mujawwad',
    qualities: [
      {
        bitrate: 64,
        folder: 'Minshawy_Mujawwad_64kbps',
      },
      {
        bitrate: 192,
        folder: 'Minshawy_Mujawwad_192kbps',
      },
    ],
  },

  {
    id: 'minshawy-teacher',
    name: 'Al-Minshawy - Teacher',
    arabicName: 'محمد صديق المنشاوي - المعلم',
    style: 'muallim',
    qualities: [
      {
        bitrate: 128,
        folder: 'Minshawy_Teacher_128kbps',
      },
    ],
  },

  {
    id: 'ayyoub',
    name: 'Muhammad Ayyoub',
    arabicName: 'محمد أيوب',
    style: 'murattal',
    qualities: [
      {
        bitrate: 32,
        folder: 'Muhammad_Ayyoub_32kbps',
      },
      {
        bitrate: 64,
        folder: 'Muhammad_Ayyoub_64kbps',
      },
      {
        bitrate: 128,
        folder: 'Muhammad_Ayyoub_128kbps',
      },
    ],
  },

  {
    id: 'maher',
    name: 'Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    style: 'murattal',
    qualities: [
      {
        bitrate: 64,
        folder: 'Maher_AlMuaiqly_64kbps',
      },
      {
        bitrate: 128,
        folder: 'MaherAlMuaiqly128kbps',
      },
    ],
  },

  {
    id: 'shuraym',
    name: 'Saud Al-Shuraym',
    arabicName: 'سعود الشريم',
    style: 'murattal',
    qualities: [
      {
        bitrate: 64,
        folder: 'Saood_ash-Shuraym_64kbps',
      },
      {
        bitrate: 128,
        folder: 'Saood_ash-Shuraym_128kbps',
      },
    ],
  },

  {
    id: 'hani-rifai',
    name: 'Hani Al-Rifai',
    arabicName: 'هاني الرفاعي',
    style: 'murattal',
    qualities: [
      {
        bitrate: 64,
        folder: 'Hani_Rifai_64kbps',
      },
      {
        bitrate: 192,
        folder: 'Hani_Rifai_192kbps',
      },
    ],
  },

  {
    id: 'basfar',
    name: 'Abdullah Basfar',
    arabicName: 'عبد الله بصفر',
    style: 'murattal',
    qualities: [
      {
        bitrate: 32,
        folder: 'Abdullah_Basfar_32kbps',
      },
      {
        bitrate: 64,
        folder: 'Abdullah_Basfar_64kbps',
      },
      {
        bitrate: 192,
        folder: 'Abdullah_Basfar_192kbps',
      },
    ],
  },

  {
    id: 'jibreel',
    name: 'Muhammad Jibreel',
    arabicName: 'محمد جبريل',
    style: 'murattal',
    qualities: [
      {
        bitrate: 64,
        folder: 'Muhammad_Jibreel_64kbps',
      },
      {
        bitrate: 128,
        folder: 'Muhammad_Jibreel_128kbps',
      },
    ],
  },

  {
    id: 'ghamadi',
    name: 'Saad Al-Ghamdi',
    arabicName: 'سعد الغامدي',
    style: 'murattal',
    qualities: [
      {
        bitrate: 40,
        folder: 'Ghamadi_40kbps',
      },
    ],
  },

  {
    id: 'fares-abbad',
    name: 'Fares Abbad',
    arabicName: 'فارس عباد',
    style: 'murattal',
    qualities: [
      {
        bitrate: 64,
        folder: 'Fares_Abbad_64kbps',
      },
    ],
  },

  {
    id: 'yasser-dussary',
    name: 'Yasser Al-Dossari',
    arabicName: 'ياسر الدوسري',
    style: 'murattal',
    qualities: [
      {
        bitrate: 128,
        folder: 'Yasser_Ad-Dussary_128kbps',
      },
    ],
  },

];