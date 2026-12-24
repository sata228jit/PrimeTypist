import { IdleEffectKind } from '../types';

export interface CountryEffectItem {
  id: IdleEffectKind;
  label: string;
  emoji: string;
}

export interface CountryCultureProfile {
  languages: string[];
  primaryLanguage: string;
  effectId: IdleEffectKind;
  effectLabel: string;
  effectEmoji: string;
  effects: IdleEffectKind[];
  effectItems: CountryEffectItem[];
}

export const IDLE_EFFECT_META: Record<IdleEffectKind, { label: string; emoji: string }> = {
  crystal: { label: 'Crystal Shards', emoji: '💎' },
  rain: { label: 'Monsoon Rain', emoji: '🌧️' },
  strike: { label: 'Lightning Strike', emoji: '⚡' },
  thunder: { label: 'Thunder Storm', emoji: '🌩️' },
  bullets: { label: 'Speed Tracers', emoji: '💥' },
  car_parts: { label: 'Turbo Car Parts', emoji: '🏎️' },
  bike_parts: { label: 'Superbike Parts', emoji: '🏍️' },
  money: { label: 'Golden Notes', emoji: '💸' },
  screen_crack: { label: 'Screen Crack', emoji: '🔨' },
  snow: { label: 'Falling Snow', emoji: '❄️' },
  fire: { label: 'Blazing Fire', emoji: '🔥' },
  stars: { label: 'Starry Night', emoji: '⭐' },
  matrix: { label: 'Digital Matrix', emoji: '🟩' },
  hearts: { label: 'Floating Hearts', emoji: '❤️' },
  music: { label: 'Music Notes', emoji: '🎵' },
  leaves: { label: 'Autumn Leaves', emoji: '🍂' },
  bubbles: { label: 'Dream Bubbles', emoji: '🫧' },
  confetti: { label: 'Festival Confetti', emoji: '🎉' },
  tech: { label: 'Cyber Tech Grid', emoji: '🤖' },
  candy: { label: 'Sweet Candy', emoji: '🍬' },
  space: { label: 'Cosmic Space', emoji: '🚀' },
  sakura: { label: 'Sakura Petals', emoji: '🌸' },
  magic: { label: 'Arcane Magic', emoji: '✨' },
  skull: { label: 'Shadow Skull', emoji: '💀' },
  gems: { label: 'Royal Gems', emoji: '👑' },
  coffee: { label: 'Warm Coffee', emoji: '☕' },
  feather: { label: 'Peace Feather', emoji: '🪶' },
  lightning_orbs: { label: 'Lightning Orbs', emoji: '🔮' },
  golden_trophy: { label: 'Golden Trophy', emoji: '🏆' },
  dino_asteroid: { label: 'Dino Asteroid', emoji: '🦖' },
  ice_dragon_hanuman: { label: 'Ice Dragon & Hero', emoji: '🐉' },
  monster_hammer_light: { label: 'Thunder Hammer', emoji: '🔨' },
  commander_fire_angel: { label: 'Fire Angel Wing', emoji: '🪽' },
  ufo_abduction: { label: 'UFO Beam', emoji: '🛸' },
  kraken_sea_storm: { label: 'Ocean Kraken Storm', emoji: '🐙' },
  cyber_hacker_shield: { label: 'Cyber Shield', emoji: '🛡️' },
  volcano_lava_surge: { label: 'Volcano Lava', emoji: '🌋' },
  ninja_shuriken_ambush: { label: 'Ninja Shuriken', emoji: '🥷' },
  robot_mech_laser: { label: 'Mech Robot Laser', emoji: '🦾' },
  ghost_reaper_dawn: { label: 'Dawn Reaper', emoji: '🌅' },
  shark_tidal_wave: { label: 'Tidal Wave', emoji: '🌊' },
  phoenix_rebirth: { label: 'Phoenix Rebirth', emoji: '🔥' },
  samurai_thunder_duel: { label: 'Samurai Thunder', emoji: '⚔️' },
  frozen_name_fire: { label: 'Ice & Fire Name', emoji: '🧊' },
  hand_scrape_monster: { label: 'Shadow Claw', emoji: '🐾' },
  god_motivate: { label: 'Divine Motivation', emoji: '🙏' },
  man_bomb_blast: { label: 'Action Blast', emoji: '💣' },
  aurora_northern_lights: { label: 'Aurora Lights', emoji: '🌌' },
  lantern_sky_festival: { label: 'Sky Lanterns', emoji: '🏮' },
  cricket_stadium_sixer: { label: 'Cricket Sixer', emoji: '🏏' },
  carnival_samba_parade: { label: 'Samba Carnival', emoji: '🎭' },
  safari_lion_savanna: { label: 'Savanna Lion', emoji: '🦁' },
};

/**
 * Each of the 183 active countries lists the real official, national, regional,
 * and widely spoken languages used in that country (primary/official first),
 * paired with 1 popular IdleEffectKind loved by users there.
 */
const COUNTRY_CULTURE_RAW: Record<string, [string[], IdleEffectKind]> = {
  // 1–20
  ID: [
    ['Indonesian', 'Javanese', 'Sundanese', 'Madurese', 'Minangkabau', 'Malay', 'Balinese', 'Buginese', 'Batak', 'Betawi', 'Acehnese', 'Banjarese', 'Makassarese', 'Sasak', 'Palembang Malay', 'Ambonese Malay', 'Papuan Malay', 'Minahasan', 'Dayak', 'Chinese (Hokkien/Mandarin)', 'English'],
    'volcano_lava_surge',
  ],
  ZA: [
    ['Zulu', 'Xhosa', 'Afrikaans', 'English', 'Sepedi (Northern Sotho)', 'Setswana', 'Sesotho', 'Xitsonga', 'Swazi (siSwati)', 'Tshivenda', 'Southern Ndebele', 'South African Sign Language'],
    'golden_trophy',
  ],
  RS: [
    ['Serbian', 'Hungarian', 'Bosnian', 'Romani', 'Slovak', 'Croatian', 'Albanian', 'Romanian', 'Bulgarian', 'Rusyn', 'Vlach'],
    'thunder',
  ],
  VN: [
    ['Vietnamese', 'Tày', 'Thai', 'Muong', 'Khmer', 'Hmong', 'Nung', 'Dao', 'Jrai', 'Ede', 'Bahnar', 'Hoa (Chinese)', 'Cham', 'English', 'French'],
    'lantern_sky_festival',
  ],
  CA: [
    ['English', 'French', 'Mandarin Chinese', 'Punjabi', 'Cantonese', 'Spanish', 'Arabic', 'Tagalog', 'Italian', 'Portuguese', 'Urdu', 'Hindi', 'Persian', 'Vietnamese', 'Korean', 'German', 'Cree', 'Inuktitut', 'Ojibwe', 'Mi\'kmaq', 'American Sign Language', 'Quebec Sign Language'],
    'snow',
  ],
  AT: [
    ['German', 'Austrian German', 'Slovene', 'Croatian (Burgenland)', 'Hungarian', 'Czech', 'Slovak', 'Romani', 'Turkish', 'Serbian', 'Bosnian', 'English'],
    'music',
  ],
  IL: [
    ['Hebrew', 'Arabic', 'English', 'Russian', 'Amharic', 'French', 'Spanish', 'Yiddish', 'Romanian', 'Ukrainian', 'Ladino', 'Tigrinya'],
    'magic',
  ],
  PL: [
    ['Polish', 'Silesian', 'Kashubian', 'German', 'Ukrainian', 'Belarusian', 'Lithuanian', 'Romani', 'Lemko', 'Tatar', 'Yiddish', 'English'],
    'snow',
  ],
  US: [
    ['English', 'Spanish', 'Chinese (Mandarin/Cantonese)', 'Tagalog', 'Vietnamese', 'Arabic', 'French', 'Korean', 'Russian', 'Portuguese', 'Hindi', 'Haitian Creole', 'German', 'Polish', 'Persian', 'Urdu', 'Gujarati', 'Telugu', 'Japanese', 'Italian', 'Navajo', 'Hawaiian', 'Cherokee', 'Yupik', 'American Sign Language'],
    'space',
  ],
  HU: [
    ['Hungarian', 'Romani', 'German', 'Slovak', 'Croatian', 'Romanian', 'Serbian', 'Ukrainian', 'Polish', 'Greek', 'Armenian', 'English'],
    'stars',
  ],
  MY: [
    ['Malay', 'English', 'Mandarin Chinese', 'Tamil', 'Cantonese', 'Hokkien', 'Hakka', 'Teochew', 'Iban', 'Kadazandusun', 'Murut', 'Bajau', 'Malayalam', 'Telugu', 'Punjabi', 'Malaysian Sign Language'],
    'rain',
  ],
  GR: [
    ['Greek', 'Albanian', 'Turkish', 'Pomak (Bulgarian)', 'Aromanian', 'Arvanitika', 'Romani', 'Russian', 'English'],
    'stars',
  ],
  SE: [
    ['Swedish', 'Finnish', 'Meänkieli', 'Sami', 'Romani', 'Yiddish', 'Swedish Sign Language', 'Arabic', 'English', 'Persian', 'Somali', 'Kurdish', 'Bosnian/Serbian/Croatian'],
    'snow',
  ],
  NO: [
    ['Norwegian (Bokmål)', 'Norwegian (Nynorsk)', 'Northern Sami', 'Lule Sami', 'Southern Sami', 'Kven', 'Romani', 'Norwegian Sign Language', 'Polish', 'Lithuanian', 'Swedish', 'Arabic', 'English'],
    'aurora_northern_lights',
  ],
  DE: [
    ['German', 'Low German (Plattdeutsch)', 'Danish', 'Sorbian', 'Frisian', 'Romani', 'Turkish', 'Polish', 'Arabic', 'Russian', 'Ukrainian', 'Kurdish', 'Italian', 'Greek', 'German Sign Language', 'English'],
    'car_parts',
  ],
  PH: [
    ['Filipino (Tagalog)', 'English', 'Cebuano', 'Ilocano', 'Hiligaynon', 'Waray', 'Bikol', 'Kapampangan', 'Pangasinan', 'Maguindanao', 'Maranao', 'Tausug', 'Chavacano', 'Kinaray-a', 'Aklanon', 'Ibanag', 'Spanish', 'Filipino Sign Language'],
    'confetti',
  ],
  IN: [
    ['Hindi', 'English', 'Bengali', 'Telugu', 'Marathi', 'Tamil', 'Urdu', 'Gujarati', 'Kannada', 'Odia', 'Malayalam', 'Punjabi', 'Assamese', 'Maithili', 'Santali', 'Kashmiri', 'Nepali', 'Konkani', 'Sindhi', 'Dogri', 'Manipuri (Meitei)', 'Bodo', 'Sanskrit', 'Bhojpuri', 'Rajasthani', 'Haryanvi', 'Chhattisgarhi', 'Magahi', 'Tulu', 'Bhili', 'Gondi', 'Khasi', 'Mizo', 'Garhwali', 'Kumaoni', 'Indian Sign Language'],
    'god_motivate',
  ],
  GB: [
    ['English', 'Welsh', 'Scottish Gaelic', 'Scots', 'Irish', 'Ulster Scots', 'Cornish', 'British Sign Language', 'Polish', 'Punjabi', 'Urdu', 'Bengali', 'Gujarati', 'Arabic', 'Tamil', 'French', 'Portuguese'],
    'rain',
  ],
  AU: [
    ['English', 'Mandarin Chinese', 'Arabic', 'Vietnamese', 'Cantonese', 'Punjabi', 'Greek', 'Italian', 'Hindi', 'Spanish', 'Tagalog', 'Korean', 'Yolŋu Matha', 'Kriol', 'Warlpiri', 'Pitjantjatjara', 'Arrernte', 'Auslan'],
    'shark_tidal_wave',
  ],

  // 21–70
  JP: [
    ['Japanese', 'Okinawan (Uchinaaguchi)', 'Amami', 'Miyako', 'Yaeyama', 'Ainu', 'Japanese Sign Language', 'English', 'Korean', 'Mandarin Chinese', 'Portuguese', 'Vietnamese'],
    'sakura',
  ],
  KR: [
    ['Korean', 'Jeju', 'Korean Sign Language', 'English', 'Mandarin Chinese', 'Vietnamese', 'Japanese'],
    'robot_mech_laser',
  ],
  SG: [
    ['English', 'Mandarin Chinese', 'Malay', 'Tamil', 'Hokkien', 'Teochew', 'Cantonese', 'Hakka', 'Malayalam', 'Hindi', 'Punjabi', 'Singlish', 'Singapore Sign Language'],
    'tech',
  ],
  TH: [
    ['Thai', 'Isan (Northeastern Thai)', 'Northern Thai (Kam Mueang)', 'Southern Thai', 'Malay (Pattani)', 'Khmer', 'Karen', 'Hmong', 'Lao', 'Teochew Chinese', 'Burmese', 'Mon', 'English'],
    'lantern_sky_festival',
  ],
  BD: [
    ['Bengali', 'Sylheti', 'Chittagonian', 'Rangpuri', 'Noakhali', 'Chakma', 'Marma', 'Tripuri (Kokborok)', 'Santali', 'Garo', 'Manipuri', 'English', 'Bihari (Urdu)'],
    'cricket_stadium_sixer',
  ],
  LK: [
    ['Sinhala', 'Tamil', 'English', 'Sri Lankan Malay', 'Vedda', 'Sri Lankan Portuguese Creole', 'Sri Lankan Sign Language'],
    'cricket_stadium_sixer',
  ],
  NP: [
    ['Nepali', 'Maithili', 'Bhojpuri', 'Tharu', 'Tamang', 'Newari (Nepal Bhasa)', 'Bajjika', 'Magar', 'Doteli', 'Awadhi', 'Urdu', 'Limbu', 'Rai', 'Gurung', 'Sherpa', 'English'],
    'feather',
  ],
  BT: [
    ['Dzongkha', 'Tshangla (Sharchopkha)', 'Nepali (Lhotshamkha)', 'Bumthangkha', 'Khengkha', 'Kurtöp', 'Tibetan', 'English'],
    'feather',
  ],
  KH: [
    ['Khmer', 'Cham', 'Vietnamese', 'Chinese (Teochew/Mandarin)', 'Jarai', 'Tampuan', 'Bunong', 'Lao', 'French', 'English'],
    'lantern_sky_festival',
  ],
  LA: [
    ['Lao', 'Khmu', 'Hmong', 'Tai Dam', 'Tai Lue', 'Akha', 'Mien', 'Phuthai', 'Vietnamese', 'Chinese', 'Thai', 'French', 'English'],
    'lantern_sky_festival',
  ],
  MN: [
    ['Mongolian', 'Kazakh', 'Buryat', 'Oirat', 'Tuvan', 'Russian', 'English'],
    'stars',
  ],
  KZ: [
    ['Kazakh', 'Russian', 'Uzbek', 'Uyghur', 'Ukrainian', 'Tatar', 'Turkish', 'German', 'Korean', 'Dungan'],
    'space',
  ],
  UZ: [
    ['Uzbek', 'Russian', 'Tajik', 'Kazakh', 'Karakalpak', 'Tatar', 'Kyrgyz', 'Turkmen', 'Korean'],
    'gems',
  ],
  KG: [
    ['Kyrgyz', 'Russian', 'Uzbek', 'Dungan', 'Uyghur', 'Tajik', 'Kazakh', 'Turkish', 'Tatar'],
    'snow',
  ],
  TJ: [
    ['Tajik', 'Russian', 'Uzbek', 'Pamiri (Shughni/Wakhi)', 'Yaghnobi', 'Kyrgyz', 'Turkmen'],
    'stars',
  ],
  TM: [
    ['Turkmen', 'Russian', 'Uzbek', 'Kazakh', 'Balochi', 'Azerbaijani', 'Tatar'],
    'fire',
  ],
  SA: [
    ['Arabic (Najdi/Hijazi/Gulf)', 'Modern Standard Arabic', 'English', 'Urdu', 'Hindi', 'Tagalog', 'Bengali', 'Malayalam', 'Indonesian', 'Egyptian Arabic', 'Tamil'],
    'gems',
  ],
  AE: [
    ['Arabic (Gulf)', 'Modern Standard Arabic', 'English', 'Hindi', 'Urdu', 'Malayalam', 'Bengali', 'Tagalog', 'Tamil', 'Persian', 'Punjabi', 'Russian', 'Mandarin Chinese'],
    'money',
  ],
  QA: [
    ['Arabic (Gulf)', 'Modern Standard Arabic', 'English', 'Hindi', 'Urdu', 'Malayalam', 'Nepali', 'Bengali', 'Tagalog', 'Tamil', 'Persian'],
    'gems',
  ],
  KW: [
    ['Arabic (Gulf)', 'Modern Standard Arabic', 'English', 'Hindi', 'Urdu', 'Malayalam', 'Tagalog', 'Bengali', 'Egyptian Arabic', 'Persian'],
    'stars',
  ],
  BH: [
    ['Arabic (Bahrani/Gulf)', 'Modern Standard Arabic', 'English', 'Hindi', 'Urdu', 'Malayalam', 'Tagalog', 'Bengali', 'Persian', 'Tamil'],
    'gems',
  ],
  OM: [
    ['Arabic (Omani)', 'Modern Standard Arabic', 'Balochi', 'Swahili', 'Mehri', 'Jibbali', 'Kumzari', 'Hindi', 'Urdu', 'Malayalam', 'Bengali', 'Tagalog', 'English'],
    'stars',
  ],
  TR: [
    ['Turkish', 'Kurdish (Kurmanji)', 'Zazaki', 'Arabic', 'Laz', 'Circassian', 'Azerbaijani', 'Armenian', 'Greek', 'Ladino', 'Georgian', 'English'],
    'coffee',
  ],
  FR: [
    ['French', 'Occitan', 'Breton', 'Corsican', 'Basque', 'Catalan', 'Alsatian', 'Flemish', 'Franco-Provençal', 'Arabic', 'Portuguese', 'Spanish', 'Italian', 'French Sign Language', 'English'],
    'hearts',
  ],
  IT: [
    ['Italian', 'Sicilian', 'Neapolitan', 'Venetian', 'Lombard', 'Piedmontese', 'Emilian-Romagnol', 'Sardinian', 'Friulian', 'Ladin', 'German (South Tyrol)', 'French (Aosta)', 'Slovene', 'Albanian (Arbëreshë)', 'Greek (Griko)', 'Romanian'],
    'coffee',
  ],
  ES: [
    ['Spanish', 'Catalan', 'Valencian', 'Galician', 'Basque', 'Aranese (Occitan)', 'Asturian', 'Aragonese', 'Spanish Sign Language', 'Catalan Sign Language', 'Arabic', 'Romanian', 'English'],
    'confetti',
  ],
  PT: [
    ['Portuguese', 'Mirandese', 'Cape Verdean Creole', 'Portuguese Sign Language', 'Ukrainian', 'Romanian', 'English', 'Spanish', 'Mandarin Chinese'],
    'music',
  ],
  NL: [
    ['Dutch', 'West Frisian', 'Limburgish', 'Dutch Low Saxon', 'Papiamento', 'Dutch Sign Language', 'Turkish', 'Arabic', 'Polish', 'English', 'German'],
    'bubbles',
  ],
  BE: [
    ['Dutch', 'French', 'German', 'Walloon', 'West Flemish', 'Limburgish', 'Arabic', 'Italian', 'Spanish', 'Turkish', 'Polish', 'English'],
    'candy',
  ],
  CH: [
    ['German (Swiss German)', 'French', 'Italian', 'Romansh', 'English', 'Portuguese', 'Albanian', 'Serbian/Croatian/Bosnian', 'Spanish', 'Turkish'],
    'snow',
  ],
  DK: [
    ['Danish', 'Faroese', 'Greenlandic (Kalaallisut)', 'German', 'Danish Sign Language', 'Arabic', 'Turkish', 'Polish', 'English'],
    'aurora_northern_lights',
  ],
  FI: [
    ['Finnish', 'Swedish', 'Northern Sami', 'Inari Sami', 'Skolt Sami', 'Karelian', 'Romani', 'Finnish Sign Language', 'Russian', 'Estonian', 'Arabic', 'Somali', 'English'],
    'aurora_northern_lights',
  ],
  IE: [
    ['English', 'Irish (Gaeilge)', 'Shelta', 'Irish Sign Language', 'Polish', 'Romanian', 'French', 'Spanish', 'Lithuanian', 'Portuguese'],
    'music',
  ],
  IS: [
    ['Icelandic', 'Icelandic Sign Language', 'English', 'Polish', 'Lithuanian', 'Danish'],
    'aurora_northern_lights',
  ],
  CZ: [
    ['Czech', 'Slovak', 'Ukrainian', 'Vietnamese', 'Romani', 'Polish', 'German', 'Russian', 'Hungarian', 'English'],
    'leaves',
  ],
  SK: [
    ['Slovak', 'Hungarian', 'Romani', 'Rusyn', 'Czech', 'Ukrainian', 'German', 'Polish', 'English'],
    'leaves',
  ],
  RO: [
    ['Romanian', 'Hungarian', 'Romani', 'Ukrainian', 'German', 'Turkish', 'Tatar', 'Russian', 'Serbian', 'Bulgarian', 'Slovak', 'Czech', 'Aromanian'],
    'magic',
  ],
  BG: [
    ['Bulgarian', 'Turkish', 'Romani', 'Russian', 'Armenian', 'Greek', 'Vlach (Romanian)', 'Ukrainian', 'Macedonian', 'English'],
    'music',
  ],
  HR: [
    ['Croatian', 'Serbian', 'Italian', 'Hungarian', 'Czech', 'Slovak', 'Rusyn', 'Albanian', 'Bosnian', 'Slovene', 'German', 'Istro-Romanian'],
    'shark_tidal_wave',
  ],
  SI: [
    ['Slovene', 'Italian', 'Hungarian', 'Croatian', 'Serbian', 'Bosnian', 'Albanian', 'Macedonian', 'Romani', 'German'],
    'leaves',
  ],
  UA: [
    ['Ukrainian', 'Russian', 'Crimean Tatar', 'Romanian', 'Hungarian', 'Polish', 'Bulgarian', 'Belarusian', 'Greek', 'Gagauz', 'Slovak', 'Yiddish', 'Romani'],
    'phoenix_rebirth',
  ],
  BR: [
    ['Portuguese', 'Brazilian Sign Language (Libras)', 'Guarani', 'Nheengatu', 'Kaingang', 'Ticuna', 'Yanomami', 'Hunsrik (German)', 'Talian (Venetian)', 'Japanese', 'Spanish', 'English'],
    'carnival_samba_parade',
  ],
  AR: [
    ['Spanish', 'Guarani', 'Quechua', 'Mapudungun', 'Toba (Qom)', 'Wichí', 'Aymara', 'Italian', 'Welsh (Patagonian)', 'German', 'English', 'Portuguese'],
    'golden_trophy',
  ],
  MX: [
    ['Spanish', 'Nahuatl', 'Yucatec Maya', 'Tzeltal', 'Mixtec', 'Tzotzil', 'Zapotec', 'Otomi', 'Totonac', 'Chol', 'Mazatec', 'Huastec', 'Mazahua', 'Tlapanec', 'Purépecha', 'Chinantec', 'Mixe', 'Tarahumara', 'Zoque', 'English'],
    'confetti',
  ],
  CL: [
    ['Spanish', 'Mapudungun', 'Aymara', 'Quechua', 'Rapa Nui', 'Chilean Sign Language', 'Haitian Creole', 'English', 'German'],
    'stars',
  ],
  CO: [
    ['Spanish', 'Wayuu', 'Paez (Nasa Yuwe)', 'Emberá', 'Arhuaco', 'Kogui', 'Wiwa', 'Sikuani', 'Cubeo', 'Tukano', 'San Andrés Creole', 'Palenquero', 'English'],
    'coffee',
  ],
  NZ: [
    ['English', 'Māori', 'New Zealand Sign Language', 'Samoan', 'Mandarin Chinese', 'Hindi', 'Tongan', 'Tagalog', 'Punjabi', 'French', 'Korean', 'Cook Islands Māori', 'Niuean'],
    'cricket_stadium_sixer',
  ],

  // 71–100 (Africa)
  EG: [
    ['Egyptian Arabic', 'Modern Standard Arabic', 'Saidi Arabic', 'Bedawi Arabic', 'Nubian (Nobiin/Kenzi)', 'Siwi (Berber)', 'Beja', 'Coptic (liturgical)', 'Domari', 'English', 'French'],
    'gems',
  ],
  NG: [
    ['English', 'Hausa', 'Yoruba', 'Igbo', 'Nigerian Pidgin', 'Fulfulde', 'Kanuri', 'Ibibio', 'Tiv', 'Edo', 'Ijaw', 'Nupe', 'Urhobo', 'Igala', 'Idoma', 'Efik', 'Gwari', 'Ebira', 'Jukun'],
    'music',
  ],
  KE: [
    ['Swahili', 'English', 'Kikuyu', 'Luhya', 'Kalenjin', 'Luo', 'Kamba', 'Somali', 'Kisii (Ekegusii)', 'Meru', 'Mijikenda', 'Maasai', 'Turkana', 'Taita', 'Embu', 'Borana', 'Kenyan Sign Language'],
    'safari_lion_savanna',
  ],
  GH: [
    ['English', 'Akan (Twi/Fante)', 'Ewe', 'Ga', 'Dangme', 'Dagbani', 'Dagaare', 'Frafra', 'Hausa', 'Nzema', 'Gonja', 'Kasem', 'Kusaal', 'Guan', 'Bisa', 'Ghanaian Sign Language'],
    'music',
  ],
  ET: [
    ['Amharic', 'Oromo', 'Tigrinya', 'Somali', 'Sidama', 'Wolaytta', 'Gurage', 'Afar', 'Hadiyya', 'Gamo', 'Gedeo', 'Kafa', 'Silt\'e', 'Agaw', 'Harari', 'English'],
    'coffee',
  ],
  TZ: [
    ['Swahili', 'English', 'Sukuma', 'Chagga', 'Haya', 'Nyamwezi', 'Makonde', 'Gogo', 'Hehe', 'Ha', 'Nyakyusa', 'Zigua', 'Maasai', 'Iraqw', 'Arabic (Zanzibar)', 'Tanzanian Sign Language'],
    'safari_lion_savanna',
  ],
  UG: [
    ['English', 'Swahili', 'Luganda', 'Runyankole', 'Lusoga', 'Rukiga', 'Acholi', 'Lango', 'Ateso', 'Lugbara', 'Runyoro', 'Rutooro', 'Lumasaaba (Gisu)', 'Alur', 'Karamojong', 'Ugandan Sign Language'],
    'music',
  ],
  MA: [
    ['Moroccan Arabic (Darija)', 'Tamazight', 'Modern Standard Arabic', 'Tachelhit', 'Tarifit', 'Hassaniya Arabic', 'French', 'Spanish', 'English'],
    'coffee',
  ],
  DZ: [
    ['Algerian Arabic (Darja)', 'Tamazight', 'Modern Standard Arabic', 'Kabyle', 'Shawiya', 'Mozabite', 'Tuareg (Tamahaq)', 'Hassaniya', 'French'],
    'stars',
  ],
  TN: [
    ['Tunisian Arabic (Derja)', 'Modern Standard Arabic', 'French', 'Shelha (Berber)', 'Italian', 'English'],
    'stars',
  ],
  LY: [
    ['Libyan Arabic', 'Modern Standard Arabic', 'Tamazight (Nafusi)', 'Tuareg (Tamahaq)', 'Tedaga (Toubou)', 'English', 'Italian'],
    'stars',
  ],
  SN: [
    ['French', 'Wolof', 'Pulaar', 'Serer', 'Diola (Jola)', 'Mandinka', 'Soninke', 'Sérère', 'Hassaniya Arabic', 'Bambara', 'Balanta', 'Manjak'],
    'music',
  ],
  CM: [
    ['French', 'English', 'Cameroonian Pidgin', 'Ewondo', 'Bulu', 'Duala', 'Fulfulde', 'Bassa', 'Medumba', 'Ghomala\'', 'Fe\'fe\'', 'Bafut', 'Mankon', 'Beti', 'Hausa', 'Kanuri'],
    'confetti',
  ],
  AO: [
    ['Portuguese', 'Umbundu', 'Kimbundu', 'Kikongo', 'Chokwe', 'Kwanyama', 'Ngangela', 'Fiote', 'Nhaneca', 'Luvale', 'Lingala'],
    'music',
  ],
  ZM: [
    ['English', 'Bemba', 'Nyanja (Chewa)', 'Tonga', 'Lozi', 'Kaonde', 'Luvale', 'Lunda', 'Tumbuka', 'Mambwe', 'Nsenga', 'Lala'],
    'safari_lion_savanna',
  ],
  ZW: [
    ['English', 'Shona', 'Northern Ndebele', 'Chewa', 'Chibarwe', 'Kalanga', 'Khoisan (Tshwa)', 'Nambya', 'Ndau', 'Shangani', 'Sotho', 'Tonga', 'Tswana', 'Venda', 'Xhosa', 'Zimbabwean Sign Language'],
    'golden_trophy',
  ],
  BW: [
    ['English', 'Setswana', 'Kalanga', 'Kgalagadi', 'Shona', 'Herero', 'Mbukushu', 'Naro', 'Afrikaans', 'Subiya', 'Yeyi'],
    'safari_lion_savanna',
  ],
  NA: [
    ['English', 'Oshiwambo', 'Afrikaans', 'Khoekhoe (Nama/Damara)', 'Otjiherero', 'Rukwangali', 'Silozi', 'Setswana', 'German', 'Juǀʼhoan', 'Thimbukushu'],
    'stars',
  ],
  MZ: [
    ['Portuguese', 'Makhuwa', 'Tsonga (Changana)', 'Sena', 'Lomwe', 'Shona (Ndau/Tewe)', 'Chuabo', 'Nyanja', 'Chopi', 'Bitonga', 'Makonde', 'Swahili', 'Yao'],
    'shark_tidal_wave',
  ],
  MG: [
    ['Malagasy', 'French', 'Merina', 'Betsimisaraka', 'Betsileo', 'Tsimihety', 'Sakalava', 'Antandroy', 'Tanala', 'Comorian', 'English'],
    'leaves',
  ],
  MU: [
    ['English', 'French', 'Mauritian Creole', 'Bhojpuri', 'Hindi', 'Tamil', 'Urdu', 'Telugu', 'Marathi', 'Hakka', 'Mandarin Chinese'],
    'bubbles',
  ],
  RW: [
    ['Kinyarwanda', 'English', 'French', 'Swahili', 'Rwandan Sign Language'],
    'feather',
  ],
  CD: [
    ['French', 'Lingala', 'Swahili (Congo)', 'Tshiluba', 'Kikongo (Kituba)', 'Mongo', 'Luba-Katanga', 'Zande', 'Mangbetu', 'Nande', 'Kinyarwanda', 'Mashi', 'Yaka'],
    'music',
  ],
  CG: [
    ['French', 'Lingala', 'Kituba (Munukutuba)', 'Kikongo', 'Teke', 'Mbochi', 'Sango', 'Vili', 'Lari'],
    'music',
  ],
  CI: [
    ['French', 'Dioula', 'Baoulé', 'Bété', 'Senufo', 'Agni', 'Dan (Yacouba)', 'Attié', 'Malinké', 'Lobi', 'Gouro', 'Ebrié'],
    'confetti',
  ],
  BF: [
    ['French', 'Mooré', 'Dioula', 'Fulfulde', 'Gourmanchéma', 'Bissa', 'Bwamu', 'Dagara', 'Lyélé', 'Senufo', 'Tamasheq', 'Lobi'],
    'stars',
  ],
  ML: [
    ['French', 'Bambara', 'Fulfulde', 'Songhai', 'Soninke', 'Dogon', 'Malinké', 'Tamasheq (Tuareg)', 'Senufo', 'Bobo', 'Bozo', 'Hassaniya Arabic'],
    'stars',
  ],
  NE: [
    ['French', 'Hausa', 'Zarma', 'Songhai', 'Fulfulde', 'Tamasheq (Tuareg)', 'Kanuri', 'Arabic', 'Toubou', 'Gourmanchéma', 'Buduma'],
    'fire',
  ],
  MW: [
    ['English', 'Chichewa', 'Chitumbuka', 'Chiyao', 'Chilomwe', 'Chisena', 'Chitonga', 'Chinyakyusa', 'Chilambya', 'Chingonde'],
    'stars',
  ],

  // 101–183 (excluded countries removed)
  AL: [
    ['Albanian (Tosk/Gheg)', 'Greek', 'Macedonian', 'Aromanian', 'Romani', 'Montenegrin', 'Italian', 'English'],
    'fire',
  ],
  AD: [
    ['Catalan', 'Spanish', 'French', 'Portuguese', 'English'],
    'snow',
  ],
  AG: [
    ['English', 'Antiguan and Barbudan Creole', 'Spanish'],
    'bubbles',
  ],
  AM: [
    ['Armenian', 'Russian', 'Kurdish (Kurmanji)', 'Yezidi', 'Assyrian Neo-Aramaic', 'Greek', 'English'],
    'coffee',
  ],
  AZ: [
    ['Azerbaijani', 'Russian', 'Lezgian', 'Talysh', 'Avar', 'Turkish', 'Tat', 'Tsakhur', 'Udi', 'Georgian'],
    'fire',
  ],
  BS: [
    ['English', 'Bahamian Creole', 'Haitian Creole', 'Spanish'],
    'shark_tidal_wave',
  ],
  BB: [
    ['English', 'Bajan Creole'],
    'cricket_stadium_sixer',
  ],
  BZ: [
    ['English', 'Spanish', 'Belizean Kriol', 'Qʼeqchiʼ Maya', 'Mopan Maya', 'Yucatec Maya', 'Garifuna', 'Plautdietsch (Low German)'],
    'bubbles',
  ],
  BJ: [
    ['French', 'Fon', 'Yoruba', 'Bariba', 'Dendi', 'Adja', 'Goun', 'Mina', 'Ditammari', 'Fulfulde'],
    'music',
  ],
  BO: [
    ['Spanish', 'Quechua', 'Aymara', 'Guarani', 'Moxeño', 'Chiquitano', 'Tsimané', 'Tacana', 'Uru', 'Leco', 'Weenhayek'],
    'stars',
  ],
  BA: [
    ['Bosnian', 'Croatian', 'Serbian', 'Romani', 'Albanian', 'Turkish', 'Slovene', 'Montenegrin', 'German'],
    'coffee',
  ],
  BN: [
    ['Malay', 'Brunei Malay', 'English', 'Mandarin Chinese', 'Hokkien', 'Kedayan', 'Tutong', 'Belait', 'Dusun', 'Bisaya', 'Iban'],
    'gems',
  ],
  BI: [
    ['Kirundi', 'French', 'English', 'Swahili', 'Kinyarwanda'],
    'music',
  ],
  CV: [
    ['Portuguese', 'Cape Verdean Creole (Kriolu)', 'French', 'English'],
    'music',
  ],
  CF: [
    ['Sango', 'French', 'Banda', 'Gbaya', 'Ngbandi', 'Zande', 'Yakoma', 'Sara', 'Fulfulde', 'Arabic'],
    'feather',
  ],
  TD: [
    ['French', 'Chadian Arabic', 'Modern Standard Arabic', 'Sara', 'Maba', 'Kanembu', 'Tubu (Daza/Teda)', 'Massa', 'Zaghawa', 'Moundang', 'Tupuri'],
    'stars',
  ],
  KM: [
    ['Comorian (Shikomor)', 'Shingazidja', 'Shindzuani', 'Shimaore', 'Arabic', 'French', 'Malagasy', 'Swahili'],
    'bubbles',
  ],
  CR: [
    ['Spanish', 'Limonese Creole (Mekatelyu)', 'Bribri', 'Cabécar', 'Maléku', 'Ngäbere', 'Boruca', 'English'],
    'leaves',
  ],
  CY: [
    ['Greek', 'Turkish', 'Cypriot Arabic (Maronite)', 'Armenian', 'English', 'Russian'],
    'stars',
  ],
  DJ: [
    ['French', 'Arabic', 'Somali', 'Afar'],
    'stars',
  ],
  DM: [
    ['English', 'Dominican Creole French (Kwéyòl)', 'Kalinago', 'Spanish'],
    'rain',
  ],
  DO: [
    ['Spanish', 'Haitian Creole', 'Samaná English', 'English'],
    'carnival_samba_parade',
  ],
  EC: [
    ['Spanish', 'Kichwa (Quechua)', 'Shuar', 'Awapit', 'Tsafiki', 'Chaʼpalaa', 'Waorani', 'Achuar', 'Cofán', 'Secoya', 'Siona'],
    'volcano_lava_surge',
  ],
  SV: [
    ['Spanish', 'Nawat (Pipil)', 'Lenca', 'Cacaopera', 'Qʼeqchiʼ', 'English'],
    'volcano_lava_surge',
  ],
  GQ: [
    ['Spanish', 'French', 'Portuguese', 'Fang', 'Bubi', 'Annobonese (Fa d\'Ambô)', 'Pichi (Equatorial Creole)', 'Combe', 'Igbo'],
    'rain',
  ],
  ER: [
    ['Tigrinya', 'Arabic', 'English', 'Tigre', 'Saho', 'Bilen', 'Afar', 'Kunama', 'Nara', 'Beja (Hedareb)'],
    'coffee',
  ],
  EE: [
    ['Estonian', 'Russian', 'Võro', 'Seto', 'Ukrainian', 'Finnish', 'Belarusian', 'Latvian', 'English'],
    'tech',
  ],
  SZ: [
    ['Swazi (siSwati)', 'English', 'Zulu', 'Tsonga', 'Afrikaans'],
    'confetti',
  ],
  FJ: [
    ['English', 'Fijian (iTaukei)', 'Fiji Hindi', 'Rotuman', 'Gilbertese', 'Samoan', 'Tongan'],
    'shark_tidal_wave',
  ],
  GA: [
    ['French', 'Fang', 'Myene', 'Punu', 'Nzebi', 'Kota', 'Teke', 'Obamba', 'Baka'],
    'leaves',
  ],
  GM: [
    ['English', 'Mandinka', 'Wolof', 'Fula', 'Jola', 'Serahule (Soninke)', 'Serer', 'Manjago', 'Bambara', 'Aku (Krio)'],
    'music',
  ],
  GE: [
    ['Georgian', 'Mingrelian', 'Svan', 'Laz', 'Abkhaz', 'Azerbaijani', 'Armenian', 'Russian', 'Ossetian', 'English'],
    'gems',
  ],
  GD: [
    ['English', 'Grenadian Creole English', 'Grenadian Creole French (Patois)'],
    'confetti',
  ],
  GT: [
    ['Spanish', 'Kʼicheʼ', 'Qʼeqchiʼ', 'Kaqchikel', 'Mam', 'Poqomchiʼ', 'Tzʼutujil', 'Ixil', 'Qʼanjobʼal', 'Chʼortiʼ', 'Achi', 'Garifuna', 'Xinca'],
    'volcano_lava_surge',
  ],
  GN: [
    ['French', 'Pular (Fulfulde)', 'Maninka', 'Susu', 'Kpelle', 'Loma', 'Kissi', 'Baga', 'Toma'],
    'music',
  ],
  GW: [
    ['Portuguese', 'Guinea-Bissau Creole (Kriol)', 'Balanta', 'Fula', 'Mandinka', 'Manjak', 'Papel', 'Bijago', 'Felup'],
    'music',
  ],
  GY: [
    ['English', 'Guyanese Creole', 'Hindi (Guyanese Hindustani)', 'Spanish', 'Portuguese', 'Makushi', 'Wapishana', 'Akawaio', 'Patamona', 'Warau'],
    'rain',
  ],
  HT: [
    ['Haitian Creole', 'French', 'Spanish', 'English'],
    'music',
  ],
  HN: [
    ['Spanish', 'Garifuna', 'Miskito', 'Bay Islands English Creole', 'Tol', 'Pech', 'Chʼortiʼ', 'Tawahka', 'Lenca'],
    'stars',
  ],
  IQ: [
    ['Arabic (Mesopotamian)', 'Modern Standard Arabic', 'Kurdish (Sorani/Kurmanji)', 'Iraqi Turkmen', 'Neo-Aramaic (Assyrian/Chaldean)', 'Shabaki', 'Armenian', 'Mandaic', 'Persian'],
    'stars',
  ],
  JM: [
    ['English', 'Jamaican Patois', 'Jamaican Sign Language', 'Spanish'],
    'music',
  ],
  JO: [
    ['Jordanian Arabic', 'Modern Standard Arabic', 'English', 'Circassian (Adyghe)', 'Chechen', 'Armenian', 'Kurdish'],
    'stars',
  ],
  KI: [
    ['Gilbertese (Kiribati)', 'English', 'Tuvaluan', 'Banaban'],
    'shark_tidal_wave',
  ],
  LB: [
    ['Lebanese Arabic', 'Modern Standard Arabic', 'French', 'English', 'Armenian', 'Kurdish', 'Syriac'],
    'coffee',
  ],
  LS: [
    ['Sesotho', 'English', 'Zulu', 'Xhosa', 'Sephuthi'],
    'snow',
  ],
  LR: [
    ['English', 'Liberian Kreyol', 'Kpelle', 'Bassa', 'Grebo', 'Dan (Gio)', 'Mano', 'Krahn', 'Vai', 'Mandingo', 'Loma', 'Gola', 'Kissi'],
    'stars',
  ],
  LI: [
    ['German', 'Alemannic (Liechtenstein)', 'Italian', 'Turkish', 'English'],
    'snow',
  ],
  LT: [
    ['Lithuanian', 'Samogitian', 'Russian', 'Polish', 'Belarusian', 'Ukrainian', 'Latvian', 'Karaim', 'Tatar', 'English'],
    'leaves',
  ],
  LU: [
    ['Luxembourgish', 'French', 'German', 'Portuguese', 'Italian', 'English'],
    'gems',
  ],
  MH: [
    ['Marshallese', 'English'],
    'shark_tidal_wave',
  ],
  MR: [
    ['Hassaniya Arabic', 'Modern Standard Arabic', 'Pulaar', 'Soninke', 'Wolof', 'French', 'Bambara', 'Zenaga (Berber)'],
    'stars',
  ],
  FM: [
    ['English', 'Chuukese', 'Pohnpeian', 'Yapese', 'Kosraean', 'Ulithian', 'Woleaian', 'Kapingamarangi', 'Nukuoro', 'Mokilese', 'Pingelapese'],
    'bubbles',
  ],
  MD: [
    ['Romanian', 'Russian', 'Gagauz', 'Ukrainian', 'Bulgarian', 'Romani', 'English'],
    'leaves',
  ],
  MC: [
    ['French', 'Monégasque', 'Italian', 'English', 'Occitan'],
    'money',
  ],
  ME: [
    ['Montenegrin', 'Serbian', 'Bosnian', 'Albanian', 'Croatian', 'Romani'],
    'shark_tidal_wave',
  ],
  NR: [
    ['Nauruan', 'English', 'Gilbertese', 'Tuvaluan'],
    'bubbles',
  ],
  MK: [
    ['Macedonian', 'Albanian', 'Turkish', 'Romani', 'Serbian', 'Bosnian', 'Aromanian', 'Vlach'],
    'stars',
  ],
  PW: [
    ['Palauan', 'English', 'Sonsorolese', 'Tobian', 'Japanese'],
    'bubbles',
  ],
  PS: [
    ['Palestinian Arabic', 'Modern Standard Arabic', 'English', 'Hebrew', 'Domari', 'Armenian'],
    'feather',
  ],
  PA: [
    ['Spanish', 'English', 'Ngäbere', 'Buglere', 'Guna (Dulegaya)', 'Emberá', 'Wounaan', 'Naso (Teribe)', 'Panamanian Creole English'],
    'carnival_samba_parade',
  ],
  PG: [
    ['Tok Pisin', 'English', 'Hiri Motu', 'Enga', 'Melpa', 'Kuman', 'Huli', 'Tolai (Kuanua)', 'Motu', 'Kewa', 'Wahgi', 'Chimbu', 'Papua New Guinean Sign Language'],
    'leaves',
  ],
  PY: [
    ['Spanish', 'Guarani', 'Portuguese', 'Plautdietsch (Low German)', 'Nivaclé', 'Ayoreo', 'Mbyá Guarani', 'Toba-Qom'],
    'confetti',
  ],
  PE: [
    ['Spanish', 'Quechua', 'Aymara', 'Asháninka', 'Awajún', 'Shipibo-Konibo', 'Shawi', 'Matsigenka', 'Wampís', 'Yanesha', 'Bora', 'Huitoto'],
    'magic',
  ],
  SM: [
    ['Italian', 'Romagnol', 'English'],
    'gems',
  ],
  ST: [
    ['Portuguese', 'Forro Creole', 'Angolar', 'Principense (Lunguyê)', 'Cape Verdean Creole'],
    'bubbles',
  ],
  SC: [
    ['Seychellois Creole (Seselwa)', 'English', 'French'],
    'bubbles',
  ],
  SL: [
    ['English', 'Krio', 'Temne', 'Mende', 'Limba', 'Kono', 'Kuranko', 'Fula', 'Susu', 'Loko', 'Mandingo', 'Sherbro'],
    'rain',
  ],
  SB: [
    ['English', 'Solomons Pijin', 'Kwaraʼae', 'Areʼare', 'Kwaio', 'Toqabaqita', 'Roviana', 'Lau', 'Lengo', 'Ghari', 'Gilbertese'],
    'shark_tidal_wave',
  ],
  SO: [
    ['Somali', 'Maay (Af-Maay)', 'Arabic', 'Bravanese (Chimwiini)', 'Mushunguli', 'Italian', 'English'],
    'stars',
  ],
  SS: [
    ['English', 'Juba Arabic', 'Dinka', 'Nuer', 'Bari', 'Zande', 'Shilluk', 'Lotuko', 'Acholi', 'Muru', 'Madi', 'Toposa', 'Didinga'],
    'stars',
  ],
  SR: [
    ['Dutch', 'Sranan Tongo', 'Sarnami Hindustani', 'Surinamese Javanese', 'Saramaccan', 'Ndyuka', 'Kari\'na', 'Lokono', 'Hakka Chinese', 'English', 'Portuguese'],
    'rain',
  ],
  TL: [
    ['Tetum', 'Portuguese', 'Indonesian', 'English', 'Mambai', 'Makasae', 'Fataluku', 'Bunak', 'Kemak', 'Tokodede', 'Baikeno', 'Galoli'],
    'confetti',
  ],
  TG: [
    ['French', 'Ewe', 'Kabiye', 'Mina (Gen)', 'Tem (Kotokoli)', 'Moba', 'Akposso', 'Fulfulde', 'Hausa', 'Ifè', 'Losso'],
    'music',
  ],
  TO: [
    ['Tongan', 'English', 'Niuafoʻouan'],
    'bubbles',
  ],
  TT: [
    ['English', 'Trinidadian Creole', 'Tobagonian Creole', 'Spanish', 'Trinidadian Hindustani', 'French Patois', 'Bhojpuri'],
    'carnival_samba_parade',
  ],
  TV: [
    ['Tuvaluan', 'English', 'Gilbertese'],
    'bubbles',
  ],
  UY: [
    ['Spanish', 'Portuñol (Border Portuguese)', 'Uruguayan Sign Language', 'English', 'Italian'],
    'golden_trophy',
  ],
  VU: [
    ['Bislama', 'English', 'French', 'Nakanamanga', 'Lenakel', 'Uripiv', 'Apma', 'Paama', 'East Ambae', 'Raga', 'Anejom'],
    'volcano_lava_surge',
  ],
  VA: [
    ['Italian', 'Latin', 'French', 'German'],
    'god_motivate',
  ],
  YE: [
    ['Yemeni Arabic', 'Modern Standard Arabic', 'Mehri', 'Soqotri', 'Hobyót', 'Bathari', 'Razihi', 'Shehri'],
    'coffee',
  ],
  LV: [
    ['Latvian', 'Latgalian', 'Russian', 'Belarusian', 'Ukrainian', 'Polish', 'Lithuanian', 'Livonian', 'English'],
    'leaves',
  ],
  MV: [
    ['Dhivehi', 'English', 'Arabic'],
    'bubbles',
  ],
  MT: [
    ['Maltese', 'English', 'Maltese Sign Language', 'Italian'],
    'stars',
  ],
  NI: [
    ['Spanish', 'Miskito', 'Nicaraguan Creole English', 'Sumo (Mayangna)', 'Rama', 'Garifuna', 'Nicaraguan Sign Language'],
    'volcano_lava_surge',
  ],
  KN: [
    ['English', 'Saint Kitts Creole'],
    'confetti',
  ],
  LC: [
    ['English', 'Saint Lucian Creole French (Kwéyòl)'],
    'confetti',
  ],
  VC: [
    ['English', 'Vincentian Creole', 'Garifuna'],
    'confetti',
  ],
  WS: [
    ['Samoan', 'English'],
    'bubbles',
  ],
};

function dedupePreserveOrder(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

const COUNTRY_TOP5_OVERRIDES: Record<string, IdleEffectKind[]> = {
  IN: ['god_motivate', 'cricket_stadium_sixer', 'lantern_sky_festival', 'confetti', 'ice_dragon_hanuman'],
  BD: ['cricket_stadium_sixer', 'rain', 'lantern_sky_festival', 'confetti', 'music'],
  LK: ['cricket_stadium_sixer', 'gems', 'bubbles', 'rain', 'magic'],
  NP: ['feather', 'snow', 'god_motivate', 'lantern_sky_festival', 'stars'],
  BT: ['feather', 'snow', 'lantern_sky_festival', 'magic', 'stars'],
  US: ['space', 'dino_asteroid', 'car_parts', 'ufo_abduction', 'robot_mech_laser'],
  CA: ['snow', 'aurora_northern_lights', 'frozen_name_fire', 'leaves', 'space'],
  GB: ['rain', 'cricket_stadium_sixer', 'coffee', 'magic', 'phoenix_rebirth'],
  AU: ['shark_tidal_wave', 'cricket_stadium_sixer', 'stars', 'bubbles', 'fire'],
  NZ: ['cricket_stadium_sixer', 'feather', 'aurora_northern_lights', 'stars', 'bubbles'],
  JP: ['sakura', 'samurai_thunder_duel', 'ninja_shuriken_ambush', 'lantern_sky_festival', 'robot_mech_laser'],
  KR: ['robot_mech_laser', 'cyber_hacker_shield', 'music', 'sakura', 'hearts'],
  TH: ['lantern_sky_festival', 'confetti', 'magic', 'music', 'gems'],
  VN: ['lantern_sky_festival', 'music', 'rain', 'sakura', 'confetti'],
  KH: ['lantern_sky_festival', 'magic', 'gems', 'music', 'feather'],
  LA: ['lantern_sky_festival', 'leaves', 'rain', 'magic', 'stars'],
  ID: ['volcano_lava_surge', 'shark_tidal_wave', 'lantern_sky_festival', 'rain', 'confetti'],
  PH: ['confetti', 'music', 'shark_tidal_wave', 'hearts', 'lantern_sky_festival'],
  SG: ['tech', 'cyber_hacker_shield', 'lantern_sky_festival', 'money', 'lightning_orbs'],
  MY: ['rain', 'lantern_sky_festival', 'confetti', 'bubbles', 'gems'],
  BR: ['carnival_samba_parade', 'music', 'confetti', 'golden_trophy', 'fire'],
  AR: ['golden_trophy', 'carnival_samba_parade', 'music', 'fire', 'stars'],
  MX: ['confetti', 'carnival_samba_parade', 'volcano_lava_surge', 'music', 'fire'],
  CO: ['coffee', 'carnival_samba_parade', 'music', 'confetti', 'gems'],
  CL: ['stars', 'snow', 'space', 'shark_tidal_wave', 'music'],
  PE: ['magic', 'gems', 'lantern_sky_festival', 'stars', 'music'],
  DO: ['carnival_samba_parade', 'music', 'confetti', 'bubbles', 'shark_tidal_wave'],
  PA: ['carnival_samba_parade', 'confetti', 'bubbles', 'money', 'shark_tidal_wave'],
  TT: ['carnival_samba_parade', 'confetti', 'music', 'fire', 'cricket_stadium_sixer'],
  BB: ['cricket_stadium_sixer', 'confetti', 'shark_tidal_wave', 'music', 'bubbles'],
  FR: ['hearts', 'music', 'coffee', 'magic', 'stars'],
  DE: ['car_parts', 'bike_parts', 'tech', 'coffee', 'thunder'],
  IT: ['coffee', 'hearts', 'music', 'car_parts', 'gems'],
  ES: ['confetti', 'carnival_samba_parade', 'music', 'fire', 'golden_trophy'],
  PT: ['music', 'shark_tidal_wave', 'confetti', 'coffee', 'stars'],
  NL: ['bubbles', 'bike_parts', 'rain', 'tech', 'confetti'],
  BE: ['candy', 'coffee', 'confetti', 'music', 'gems'],
  CH: ['snow', 'aurora_northern_lights', 'gems', 'coffee', 'stars'],
  AT: ['music', 'snow', 'coffee', 'magic', 'gems'],
  NO: ['aurora_northern_lights', 'snow', 'frozen_name_fire', 'stars', 'kraken_sea_storm'],
  FI: ['aurora_northern_lights', 'snow', 'frozen_name_fire', 'tech', 'stars'],
  IS: ['aurora_northern_lights', 'volcano_lava_surge', 'snow', 'lightning_orbs', 'kraken_sea_storm'],
  SE: ['snow', 'aurora_northern_lights', 'music', 'tech', 'stars'],
  DK: ['aurora_northern_lights', 'snow', 'coffee', 'bike_parts', 'confetti'],
  PL: ['snow', 'leaves', 'phoenix_rebirth', 'coffee', 'stars'],
  UA: ['phoenix_rebirth', 'thunder', 'leaves', 'magic', 'stars'],
  GR: ['stars', 'kraken_sea_storm', 'lightning_orbs', 'coffee', 'gems'],
  TR: ['coffee', 'fire', 'gems', 'stars', 'phoenix_rebirth'],
  IL: ['magic', 'tech', 'cyber_hacker_shield', 'stars', 'gems'],
  SA: ['gems', 'money', 'car_parts', 'stars', 'golden_trophy'],
  AE: ['money', 'gems', 'car_parts', 'space', 'tech'],
  QA: ['gems', 'money', 'golden_trophy', 'car_parts', 'stars'],
  EG: ['gems', 'phoenix_rebirth', 'magic', 'stars', 'golden_trophy'],
  KE: ['safari_lion_savanna', 'confetti', 'golden_trophy', 'stars', 'fire'],
  TZ: ['safari_lion_savanna', 'stars', 'bubbles', 'gems', 'music'],
  BW: ['safari_lion_savanna', 'gems', 'stars', 'fire', 'golden_trophy'],
  ZM: ['safari_lion_savanna', 'lightning_orbs', 'stars', 'music', 'golden_trophy'],
  ZA: ['golden_trophy', 'safari_lion_savanna', 'cricket_stadium_sixer', 'gems', 'fire'],
  NG: ['music', 'confetti', 'safari_lion_savanna', 'golden_trophy', 'fire'],
  GH: ['music', 'safari_lion_savanna', 'confetti', 'golden_trophy', 'stars'],
  ET: ['coffee', 'safari_lion_savanna', 'stars', 'magic', 'music'],
  UG: ['music', 'safari_lion_savanna', 'rain', 'stars', 'confetti'],
};

const COMPLEMENTARY_COUNTRY_POOL: IdleEffectKind[] = [
  'crystal',
  'stars',
  'music',
  'confetti',
  'gems',
  'coffee',
  'magic',
  'fire',
  'bubbles',
  'aurora_northern_lights',
  'lantern_sky_festival',
  'cricket_stadium_sixer',
  'carnival_samba_parade',
  'safari_lion_savanna',
  'golden_trophy',
  'phoenix_rebirth',
  'sakura',
  'tech',
  'snow',
  'rain',
];

function resolveCountryTop5Effects(code: string, primary: IdleEffectKind): IdleEffectKind[] {
  const upper = code.trim().toUpperCase();
  const seedList: IdleEffectKind[] = [];
  const pushUnique = (id: IdleEffectKind) => {
    if (id in IDLE_EFFECT_META && !seedList.includes(id)) {
      seedList.push(id);
    }
  };

  pushUnique(primary);
  const override = COUNTRY_TOP5_OVERRIDES[upper];
  if (override) {
    override.forEach(pushUnique);
  }

  let hash = 0;
  for (let i = 0; i < upper.length; i++) {
    hash = (hash * 31 + upper.charCodeAt(i)) >>> 0;
  }
  const len = COMPLEMENTARY_COUNTRY_POOL.length;
  for (let step = 0; step < len && seedList.length < 5; step++) {
    const idx = (hash + step * 3) % len;
    pushUnique(COMPLEMENTARY_COUNTRY_POOL[idx]);
  }
  return seedList.slice(0, 5);
}

export function getCountryCulture(code?: string): CountryCultureProfile | undefined {
  if (!code) return undefined;
  const upper = code.trim().toUpperCase();
  const entry = COUNTRY_CULTURE_RAW[upper];
  if (!entry) return undefined;
  const [rawLanguages, effectId] = entry;
  const languages = dedupePreserveOrder(rawLanguages);
  const meta = IDLE_EFFECT_META[effectId] || IDLE_EFFECT_META.crystal;
  const effects = resolveCountryTop5Effects(upper, effectId);
  const effectItems: CountryEffectItem[] = effects.map((id) => {
    const m = IDLE_EFFECT_META[id] || IDLE_EFFECT_META.crystal;
    return { id, label: m.label, emoji: m.emoji };
  });
  return {
    languages,
    primaryLanguage: languages[0] || 'English',
    effectId,
    effectLabel: meta.label,
    effectEmoji: meta.emoji,
    effects,
    effectItems,
  };
}

