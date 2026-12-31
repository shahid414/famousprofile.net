/**
 * Search intent parsing for ProfileBook smart search.
 *
 * Turns a free-text query into a structured intent so the ranking layer can
 * treat "Famous People from Mexico", "Famous Actors from Mexico",
 * "New Famous People from Mexico", "Historical Famous People" and
 * "Cristiano Ronaldo" differently instead of doing a plain substring match.
 *
 * Pure function: all dataset-derived vocabularies (country list, category
 * list) are passed in by the caller, so this module is trivially unit-testable
 * and never invents a country or profession that is not in the data.
 */

export type SearchKind =
  | "person"
  | "country"
  | "profession"
  | "country+profession"
  | "era"
  | "broad";

export type Era = "new" | "modern" | "historical" | null;

/**
 * Era thresholds — the SINGLE source of truth for every era decision
 * (intent parsing, local scoring, Wikipedia filtering, results-page groups).
 *
 * - "new" (new generation): born 2000 or later, living.
 * - "modern": born 1990 or later, living.
 * - "historical": deceased, or born before 1950.
 *
 * 2000 is used for "new generation" because it is the clean, defensible
 * Gen-Z boundary: anyone born in the 1980s or early 1990s is NOT new.
 * Every code path must use these constants — no hardcoded years elsewhere.
 */
export const NEW_GENERATION_MIN_BIRTH_YEAR = 2000;
export const MODERN_MIN_BIRTH_YEAR = 1990;
export const HISTORICAL_MAX_BIRTH_YEAR = 1950;

/** Display label for each era (used by the results-page intent chips). */
export const ERA_LABELS: Record<Exclude<Era, null>, string> = {
  new: "New Generation",
  modern: "Modern",
  historical: "Historical",
};

export interface SearchIntent {
  kind: SearchKind;
  /** Canonical country name, e.g. "Mexico" (null when no country detected). */
  country: string | null;
  /** Adjective used for Wikipedia queries, e.g. "Mexican". */
  demonym: string | null;
  /** Category slug, e.g. "actors" (null when no profession detected). */
  profession: string | null;
  /** Singular profession word for Wikipedia queries, e.g. "actor". */
  professionWord: string | null;
  /** Synonym words the profession may appear as in a Wikipedia description
   * (e.g. actors -> ["actor","actors","actress","actresses"]); used as a
   * hard profession check for Wikipedia results. Null when no profession. */
  professionSynonyms: string[] | null;
  era: Era;
  /** Leftover tokens that look like a person's name, e.g. "cristiano ronaldo". */
  personQuery: string | null;
  /** Wikipedia search queries derived from the intent (may be empty). */
  wikiQueries: string[];
  /** The raw query, trimmed. */
  rawQuery: string;
}

/** Demonym / alias -> canonical country name. */
const DEMONYMS: Record<string, string> = {
  american: "United States",
  usa: "United States",
  us: "United States",
  "united states": "United States",
  "united states of america": "United States",
  british: "United Kingdom",
  "united kingdom": "United Kingdom",
  uk: "United Kingdom",
  english: "England",
  england: "England",
  indian: "India",
  india: "India",
  pakistani: "Pakistan",
  pakistan: "Pakistan",
  german: "Germany",
  germany: "Germany",
  spanish: "Spain",
  spain: "Spain",
  australian: "Australia",
  australia: "Australia",
  french: "France",
  france: "France",
  brazilian: "Brazil",
  brazil: "Brazil",
  italian: "Italy",
  italy: "Italy",
  "south african": "South Africa",
  "south africa": "South Africa",
  canadian: "Canada",
  canada: "Canada",
  austrian: "Austria",
  austria: "Austria",
  mexican: "Mexico",
  mexico: "Mexico",
  argentine: "Argentina",
  argentinian: "Argentina",
  argentina: "Argentina",
  portuguese: "Portugal",
  portugal: "Portugal",
  dutch: "Netherlands",
  netherlands: "Netherlands",
  russian: "Russia",
  russia: "Russia",
  chinese: "China",
  china: "China",
  japanese: "Japan",
  japan: "Japan",
  korean: "South Korea",
  "south korean": "South Korea",
  "south korea": "South Korea",
  turkish: "Turkey",
  turkey: "Turkey",
  turkiye: "Turkey",
  egyptian: "Egypt",
  egypt: "Egypt",
  nigerian: "Nigeria",
  nigeria: "Nigeria",
  kenyan: "Kenya",
  kenya: "Kenya",
  irish: "Ireland",
  ireland: "Ireland",
  scottish: "Scotland",
  scotland: "Scotland",
  welsh: "Wales",
  wales: "Wales",
  swedish: "Sweden",
  sweden: "Sweden",
  norwegian: "Norway",
  norway: "Norway",
  danish: "Denmark",
  denmark: "Denmark",
  finnish: "Finland",
  finland: "Finland",
  polish: "Poland",
  poland: "Poland",
  greek: "Greece",
  greece: "Greece",
  ukrainian: "Ukraine",
  ukraine: "Ukraine",
  israeli: "Israel",
  israel: "Israel",
  iranian: "Iran",
  iran: "Iran",
  iraqi: "Iraq",
  iraq: "Iraq",
  afghan: "Afghanistan",
  afghanistan: "Afghanistan",
  bangladeshi: "Bangladesh",
  bangladesh: "Bangladesh",
  thai: "Thailand",
  thailand: "Thailand",
  vietnamese: "Vietnam",
  vietnam: "Vietnam",
  indonesian: "Indonesia",
  indonesia: "Indonesia",
  malaysian: "Malaysia",
  malaysia: "Malaysia",
  filipino: "Philippines",
  philippines: "Philippines",
  cuban: "Cuba",
  cuba: "Cuba",
  colombian: "Colombia",
  colombia: "Colombia",
  chilean: "Chile",
  chile: "Chile",
  peruvian: "Peru",
  peru: "Peru",
  venezuelan: "Venezuela",
  venezuela: "Venezuela",
  jamaican: "Jamaica",
  jamaica: "Jamaica",
  swiss: "Switzerland",
  switzerland: "Switzerland",
  belgian: "Belgium",
  belgium: "Belgium",
  hungarian: "Hungary",
  hungary: "Hungary",
  romanian: "Romania",
  romania: "Romania",
  czech: "Czech Republic",
  "czech republic": "Czech Republic",
  croatian: "Croatia",
  croatia: "Croatia",
  serbian: "Serbia",
  serbia: "Serbia",
  bulgarian: "Bulgaria",
  bulgaria: "Bulgaria",
  albanian: "Albania",
  albania: "Albania",
  icelandic: "Iceland",
  iceland: "Iceland",
  "new zealander": "New Zealand",
  "new zealand": "New Zealand",
  "hong kong": "Hong Kong",
  hongkong: "Hong Kong",
  sri: "Sri Lanka",
  "sri lankan": "Sri Lanka",
  "sri lanka": "Sri Lanka",
  nepali: "Nepal",
  nepal: "Nepal",
  // --- Added 2026-11-25 (accuracy audit): demonyms that were missing, so a
  // result's real nationality could not be detected and an incidental
  // mention of another country (e.g. "in Pakistan" in a match report)
  // wrongly became the "first" nationality. E.g. Wes Hall is Barbadian,
  // not Pakistani; Rizq Abu Shaeera is Palestinian, not American.
  barbadian: "Barbados",
  barbados: "Barbados",
  palestinian: "Palestine",
  palestine: "Palestine",
  trinidadian: "Trinidad and Tobago",
  "trinidad and tobago": "Trinidad and Tobago",
  trinidad: "Trinidad and Tobago",
  guyanese: "Guyana",
  guyana: "Guyana",
  grenadian: "Grenada",
  grenada: "Grenada",
  bahamian: "Bahamas",
  bahamas: "Bahamas",
  belizean: "Belize",
  belize: "Belize",
  honduran: "Honduras",
  honduras: "Honduras",
  nicaraguan: "Nicaragua",
  nicaragua: "Nicaragua",
  "costa rican": "Costa Rica",
  "costa rica": "Costa Rica",
  panamanian: "Panama",
  panama: "Panama",
  haitian: "Haiti",
  haiti: "Haiti",
  dominican: "Dominican Republic",
  "dominican republic": "Dominican Republic",
  fijian: "Fiji",
  fiji: "Fiji",
  samoan: "Samoa",
  samoa: "Samoa",
  tongan: "Tonga",
  tonga: "Tonga",
  maltese: "Malta",
  malta: "Malta",
  cypriot: "Cyprus",
  cyprus: "Cyprus",
  mauritian: "Mauritius",
  mauritius: "Mauritius",
  zimbabwean: "Zimbabwe",
  zimbabwe: "Zimbabwe",
  zambian: "Zambia",
  zambia: "Zambia",
  mozambican: "Mozambique",
  mozambique: "Mozambique",
  angolan: "Angola",
  angola: "Angola",
  ghanaian: "Ghana",
  ghana: "Ghana",
  senegalese: "Senegal",
  senegal: "Senegal",
  cameroonian: "Cameroon",
  cameroon: "Cameroon",
  ivorian: "Ivory Coast",
  "ivory coast": "Ivory Coast",
  congolese: "Congo",
  congo: "Congo",
  somali: "Somalia",
  somalia: "Somalia",
  sudanese: "Sudan",
  sudan: "Sudan",
  libyan: "Libya",
  libya: "Libya",
  tunisian: "Tunisia",
  tunisia: "Tunisia",
  algerian: "Algeria",
  algeria: "Algeria",
  moroccan: "Morocco",
  morocco: "Morocco",
  jordanian: "Jordan",
  jordan: "Jordan",
  lebanese: "Lebanon",
  lebanon: "Lebanon",
  syrian: "Syria",
  syria: "Syria",
  yemeni: "Yemen",
  yemen: "Yemen",
  omani: "Oman",
  oman: "Oman",
  qatari: "Qatar",
  qatar: "Qatar",
  kuwaiti: "Kuwait",
  kuwait: "Kuwait",
  bahraini: "Bahrain",
  bahrain: "Bahrain",
  emirati: "United Arab Emirates",
  "united arab emirates": "United Arab Emirates",
  uae: "United Arab Emirates",
  georgian: "Georgia",
  georgia: "Georgia",
  armenian: "Armenia",
  armenia: "Armenia",
  kazakh: "Kazakhstan",
  kazakhstan: "Kazakhstan",
  uzbek: "Uzbekistan",
  uzbekistan: "Uzbekistan",
  kyrgyz: "Kyrgyzstan",
  kyrgyzstan: "Kyrgyzstan",
  tajik: "Tajikistan",
  tajikistan: "Tajikistan",
  turkmen: "Turkmenistan",
  turkmenistan: "Turkmenistan",
  mongolian: "Mongolia",
  mongolia: "Mongolia",
  bhutanese: "Bhutan",
  bhutan: "Bhutan",
  burmese: "Myanmar",
  myanmar: "Myanmar",
  cambodian: "Cambodia",
  cambodia: "Cambodia",
  laotian: "Laos",
  laos: "Laos",
  bruneian: "Brunei",
  brunei: "Brunei",
  maldivian: "Maldives",
  maldives: "Maldives",
  singaporean: "Singapore",
  singapore: "Singapore",
  taiwanese: "Taiwan",
  taiwan: "Taiwan",
  estonian: "Estonia",
  estonia: "Estonia",
  latvian: "Latvia",
  latvia: "Latvia",
  lithuanian: "Lithuania",
  lithuania: "Lithuania",
  slovenian: "Slovenia",
  slovenia: "Slovenia",
  slovak: "Slovakia",
  slovakia: "Slovakia",
  macedonian: "North Macedonia",
  "north macedonia": "North Macedonia",
  montenegrin: "Montenegro",
  montenegro: "Montenegro",
  bosnian: "Bosnia and Herzegovina",
  "bosnia and herzegovina": "Bosnia and Herzegovina",
  bosnia: "Bosnia and Herzegovina",
  moldovan: "Moldova",
  moldova: "Moldova",
  luxembourgish: "Luxembourg",
  luxembourg: "Luxembourg",
  ethiopian: "Ethiopia",
  ethiopia: "Ethiopia",
  eritrean: "Eritrea",
  eritrea: "Eritrea",
  ugandan: "Uganda",
  uganda: "Uganda",
  tanzanian: "Tanzania",
  tanzania: "Tanzania",
  rwandan: "Rwanda",
  rwanda: "Rwanda",
  malawian: "Malawi",
  malawi: "Malawi",
  botswanan: "Botswana",
  botswana: "Botswana",
  namibian: "Namibia",
  namibia: "Namibia",
  madagascan: "Madagascar",
  madagascar: "Madagascar",
  mauritanian: "Mauritania",
  mauritania: "Mauritania",
  malian: "Mali",
  mali: "Mali",
  nigerien: "Niger",
  niger: "Niger",
  togolese: "Togo",
  togo: "Togo",
  gabonese: "Gabon",
  gabon: "Gabon",
  beninese: "Benin",
  benin: "Benin",
  liberian: "Liberia",
  liberia: "Liberia",
  "sierra leonean": "Sierra Leone",
  "sierra leone": "Sierra Leone",
  guinean: "Guinea",
  guinea: "Guinea",
  burkinabe: "Burkina Faso",
  "burkina faso": "Burkina Faso",
  paraguayan: "Paraguay",
  paraguay: "Paraguay",
  uruguayan: "Uruguay",
  uruguay: "Uruguay",
  bolivian: "Bolivia",
  bolivia: "Bolivia",
  ecuadorian: "Ecuador",
  ecuador: "Ecuador",
  salvadoran: "El Salvador",
  "el salvador": "El Salvador",
  guatemalan: "Guatemala",
  guatemala: "Guatemala",
  "puerto rican": "Puerto Rico",
  "puerto rico": "Puerto Rico",
  // --- Added 2026-12-03 (GSC query audit): plural demonyms and aliases that
  // real searchers used but the parser missed, so queries like "famous
  // argentines" / "famous croats" / "most famous pakistanis" found no country.
  argentinians: "Argentina",
  argentines: "Argentina",
  croats: "Croatia",
  uruguayans: "Uruguay",
  uruguyans: "Uruguay",
  pakistanis: "Pakistan",
  australians: "Australia",
  egyptians: "Egypt",
  mexicans: "Mexico",
  canadians: "Canada",
  germans: "Germany",
  italians: "Italy",
  danes: "Denmark",
  swedes: "Sweden",
  greeks: "Greece",
  austrians: "Austria",
  hungarians: "Hungary",
  malaysians: "Malaysia",
  "great britain": "United Kingdom",
  espanha: "Spain",
  // City aliases for "famous people from <city>" queries.
  berlin: "Germany",
  madrid: "Spain",
  rome: "Italy",
  tokyo: "Japan",
  sydney: "Australia",
  toronto: "Canada",
  karachi: "Pakistan",
  lahore: "Pakistan",
  mumbai: "India",
  delhi: "India",
  dubai: "United Arab Emirates",
  // Added 2026-12-03 (7-day GSC audit):
  "south africans": "South Africa",
  spaniards: "Spain",
  iranians: "Iran",
  persian: "Iran",
  persians: "Iran",
  milan: "Italy",
  barcelona: "Spain",
  nz: "New Zealand",
  spanska: "Spain",
  spanien: "Spain",
  osterreich: "Austria",
  niemcy: "Germany",
  // Added 2026-12-03 (28-day GSC audit):
  irishmen: "Ireland",
  "new zealanders": "New Zealand",
  holland: "Netherlands",
  oaxaca: "Mexico",
  "antigua y barbuda": "Antigua and Barbuda",
  antigua: "Antigua and Barbuda",
  barbuda: "Antigua and Barbuda",
};

/**
 * German country names + demonym adjectives (added 2026-12-10).
 *
 * German broad queries ("berühmte Menschen aus Deutschland",
 * "deutsche Schauspieler", "berühmte Schauspieler aus Mexiko") used to
 * fail: the leftover German words became a person name and the raw
 * German phrase was sent to English Wikipedia. These aliases map the
 * German forms onto the SAME canonical countries the English table
 * already supports (no new countries invented), so a German query
 * derives the identical intent and English Wikipedia queries as its
 * English equivalent.
 *
 * Keys are stored in normalize() form: umlauts folded (ö -> o) AND the
 * ASCII-expanded spelling (ö -> oe) where German typists use it, ß
 * already expanded to ss by normalize(). Adjective stems are expanded
 * through the common declensions (deutsch / deutsche / deutscher /
 * deutschem / deutschen / deutsches).
 *
 * These aliases are for QUERY parsing only: they are excluded from
 * findDemonymMentions (see DEMONYM_SCAN_EXCLUDE), because scanning
 * English Wikipedia text for them would false-positive ("island" is
 * German for Iceland, "Deutsche Bank" is not a nationality).
 * Nouns spelled identically in English (China, Japan, Iran, ...) are
 * NOT repeated here, so their existing scan behaviour is preserved.
 */
const GERMAN_COUNTRY_ALIASES: Record<string, string> = {};
function addGermanCountry(
  canonical: string,
  nouns: string[],
  adjectiveStems: string[] = []
): void {
  for (const noun of nouns) GERMAN_COUNTRY_ALIASES[noun] = canonical;
  for (const stem of adjectiveStems) {
    for (const suffix of ["", "e", "er", "em", "en", "es"]) {
      GERMAN_COUNTRY_ALIASES[stem + suffix] = canonical;
    }
  }
}
addGermanCountry("Germany", ["deutschland", "munchen", "muenchen", "hamburg", "koln", "koeln"], ["deutsch"]);
addGermanCountry("Austria", ["oesterreich", "wien"], ["osterreichisch", "oesterreichisch"]);
addGermanCountry("Mexico", ["mexiko", "mexiko stadt"], ["mexikanisch"]);
addGermanCountry("France", ["frankreich"], ["franzosisch", "franzoesisch"]);
addGermanCountry("Spain", [], ["spanisch"]);
addGermanCountry("Italy", ["italien"], ["italienisch"]);
addGermanCountry("United Kingdom", ["grossbritannien", "vereinigtes konigreich", "vereinigtes koenigreich"], ["britisch"]);
addGermanCountry("England", [], ["englisch"]);
addGermanCountry("Scotland", ["schottland"], ["schottisch"]);
addGermanCountry("Wales", [], ["walisisch"]);
addGermanCountry("Ireland", ["irland"], ["irisch"]);
addGermanCountry("United States", ["amerika", "vereinigte staaten"], ["amerikanisch"]);
addGermanCountry("Canada", ["kanada"], ["kanadisch"]);
addGermanCountry("India", ["indien"], ["indisch"]);
addGermanCountry("Pakistan", [], ["pakistanisch"]);
addGermanCountry("Australia", ["australien"], ["australisch"]);
addGermanCountry("New Zealand", ["neuseeland"], ["neuseelandisch", "neuseelaendisch"]);
addGermanCountry("Brazil", ["brasilien"], ["brasilianisch"]);
addGermanCountry("Argentina", ["argentinien"], ["argentinisch"]);
addGermanCountry("Portugal", [], ["portugiesisch"]);
addGermanCountry("Netherlands", ["niederlande"], ["niederlandisch", "niederlaendisch"]);
addGermanCountry("Switzerland", ["schweiz", "zurich", "zuerich", "genf"], ["schweizerisch"]);
GERMAN_COUNTRY_ALIASES["schweizer"] = "Switzerland";
addGermanCountry("Belgium", ["belgien"], ["belgisch"]);
addGermanCountry("Russia", ["russland"], ["russisch"]);
addGermanCountry("China", [], ["chinesisch"]);
addGermanCountry("Japan", [], ["japanisch"]);
addGermanCountry("South Korea", ["sudkorea", "suedkorea", "korea"], ["koreanisch"]);
addGermanCountry("Turkey", ["turkei", "tuerkei"], ["turkisch", "tuerkisch"]);
addGermanCountry("Egypt", ["agypten", "aegypten"], ["agyptisch", "aegyptisch"]);
addGermanCountry("Nigeria", [], ["nigerianisch"]);
addGermanCountry("Kenya", ["kenia"], ["kenianisch"]);
addGermanCountry("South Africa", ["sudafrika", "suedafrika"], ["sudafrikanisch", "suedafrikanisch"]);
addGermanCountry("Sweden", ["schweden"], ["schwedisch"]);
addGermanCountry("Norway", ["norwegen"], ["norwegisch"]);
addGermanCountry("Denmark", ["danemark", "daenemark"], ["danisch", "daenisch"]);
addGermanCountry("Finland", ["finnland"], ["finnisch"]);
addGermanCountry("Poland", ["polen"], ["polnisch"]);
addGermanCountry("Greece", ["griechenland"], ["griechisch"]);
addGermanCountry("Ukraine", [], ["ukrainisch"]);
addGermanCountry("Israel", [], ["israelisch"]);
addGermanCountry("Iran", [], ["iranisch"]);
addGermanCountry("Iraq", ["irak"], ["irakisch"]);
addGermanCountry("Afghanistan", [], ["afghanisch"]);
addGermanCountry("Bangladesh", ["bangladesch"], ["bangladeschisch"]);
addGermanCountry("Thailand", [], ["thailandisch", "thailaendisch"]);
addGermanCountry("Vietnam", [], ["vietnamesisch"]);
addGermanCountry("Indonesia", ["indonesien"], ["indonesisch"]);
addGermanCountry("Malaysia", [], ["malaysisch"]);
addGermanCountry("Philippines", ["philippinen"], ["philippinisch"]);
addGermanCountry("Cuba", ["kuba"], ["kubanisch"]);
addGermanCountry("Colombia", ["kolumbien"], ["kolumbianisch"]);
addGermanCountry("Chile", [], ["chilenisch"]);
addGermanCountry("Peru", [], ["peruanisch"]);
addGermanCountry("Venezuela", [], ["venezolanisch"]);
addGermanCountry("Jamaica", ["jamaika"], ["jamaikanisch"]);
addGermanCountry("Hungary", ["ungarn"], ["ungarisch"]);
addGermanCountry("Romania", ["rumanien", "rumaenien"], ["rumanisch", "rumaenisch"]);
addGermanCountry("Czech Republic", ["tschechien"], ["tschechisch"]);
addGermanCountry("Croatia", ["kroatien"], ["kroatisch"]);
addGermanCountry("Serbia", ["serbien"], ["serbisch"]);
addGermanCountry("Bulgaria", ["bulgarien"], ["bulgarisch"]);
addGermanCountry("Albania", ["albanien"], ["albanisch"]);
addGermanCountry("Iceland", ["island"], ["islandisch", "islaendisch"]);
addGermanCountry("Nepal", [], ["nepalesisch"]);
addGermanCountry("Sri Lanka", [], ["srilankisch"]);
Object.assign(DEMONYMS, GERMAN_COUNTRY_ALIASES);

/** Canonical country name -> demonym (adjective for Wikipedia queries). */
const COUNTRY_TO_DEMONYM: Record<string, string> = {
  "United States": "American",
  "United Kingdom": "British",
  England: "English",
  India: "Indian",
  Pakistan: "Pakistani",
  Germany: "German",
  Spain: "Spanish",
  Australia: "Australian",
  France: "French",
  Brazil: "Brazilian",
  Italy: "Italian",
  "South Africa": "South African",
  Canada: "Canadian",
  Austria: "Austrian",
  Mexico: "Mexican",
  Argentina: "Argentine",
  Portugal: "Portuguese",
  Netherlands: "Dutch",
  Russia: "Russian",
  China: "Chinese",
  Japan: "Japanese",
  "South Korea": "Korean",
  Turkey: "Turkish",
  Egypt: "Egyptian",
  Nigeria: "Nigerian",
  Kenya: "Kenyan",
  Ireland: "Irish",
  Scotland: "Scottish",
  Wales: "Welsh",
  Sweden: "Swedish",
  Norway: "Norwegian",
  Denmark: "Danish",
  Finland: "Finnish",
  Poland: "Polish",
  Greece: "Greek",
  Ukraine: "Ukrainian",
  Israel: "Israeli",
  Iran: "Iranian",
  Iraq: "Iraqi",
  Afghanistan: "Afghan",
  Bangladesh: "Bangladeshi",
  Thailand: "Thai",
  Vietnam: "Vietnamese",
  Indonesia: "Indonesian",
  Malaysia: "Malaysian",
  Philippines: "Filipino",
  Cuba: "Cuban",
  Colombia: "Colombian",
  Chile: "Chilean",
  Peru: "Peruvian",
  Venezuela: "Venezuelan",
  Jamaica: "Jamaican",
  Switzerland: "Swiss",
  Belgium: "Belgian",
  Hungary: "Hungarian",
  Romania: "Romanian",
  "Czech Republic": "Czech",
  Croatia: "Croatian",
  Serbia: "Serbian",
  Bulgaria: "Bulgarian",
  Albania: "Albanian",
  Iceland: "Icelandic",
  "New Zealand": "New Zealand",
  "Hong Kong": "Hong Kong",
  "Sri Lanka": "Sri Lankan",
  Nepal: "Nepali",
  Uruguay: "Uruguayan",
  Barbados: "Barbadian",
  "Antigua and Barbuda": "Antiguan",
  "Austrian Empire": "Austrian",
  "Democratic Republic of the Congo": "Congolese",
  "Trinidad and Tobago": "Trinidadian",
};

export function demonymFor(country: string): string {
  return COUNTRY_TO_DEMONYM[country] || country;
}

interface ProfessionEntry {
  /** Words/phrases that signal this profession (lowercase). */
  words: string[];
  /** Category slug in the local dataset. */
  category: string;
  /** Singular word used in Wikipedia queries. */
  wikiWord: string;
}

// German profession words (schauspieler, sanger/saenger, fussballer,
// wissenschaftler, politiker, ...) are listed alongside the English
// ones in normalize() form, incl. feminine (-in/-innen), plural and
// ASCII-expanded umlaut variants (added 2026-12-10). "model" needs no
// German entry: the spelling is identical.
const PROFESSIONS: ProfessionEntry[] = [
  { words: ["actor", "actors", "actress", "actresses", "film actor", "movie actor", "schauspieler", "schauspielerin", "schauspielerinnen", "filmschauspieler", "filmschauspielerin", "filmschauspielerinnen"], category: "actors", wikiWord: "actor" },
  { words: ["singer", "singers", "vocalist", "vocalists", "pop star", "pop stars", "sanger", "saenger", "sangerin", "saengerin", "sangerinnen", "saengerinnen", "musiker", "musikerin", "musikerinnen", "rapper", "rapperin", "rapperinnen", "popstar", "popstars"], category: "singers", wikiWord: "singer" },
  { words: ["footballer", "footballers", "soccer player", "soccer players", "football player", "football players", "fussballer", "fussballerin", "fussballerinnen", "fussballspieler", "fussballspielerin", "fussballspielerinnen"], category: "footballers", wikiWord: "footballer" },
  { words: ["cricketer", "cricketers", "cricket player", "cricketspieler", "cricketspielerin", "cricketspielerinnen"], category: "cricketers", wikiWord: "cricketer" },
  { words: ["scientist", "scientists", "physicist", "physicists", "chemist", "chemists", "biologist", "biologists", "astronomer", "mathematician", "wissenschaftler", "wissenschaftlerin", "wissenschaftlerinnen", "physiker", "physikerin", "physikerinnen", "chemiker", "chemikerin", "chemikerinnen", "biologe", "biologen", "biologin", "biologinnen", "mathematiker", "mathematikerin", "mathematikerinnen", "astronom", "astronomen", "astronomin", "astronominnen"], category: "scientists", wikiWord: "scientist" },
  { words: ["doctor", "doctors", "physician", "physicians", "surgeon", "surgeons", "arzt", "arzte", "aerzte", "arztin", "aerztin", "arztinnen", "aerztinnen", "chirurg", "chirurgen", "chirurgin", "chirurginnen"], category: "doctors", wikiWord: "doctor" },
  { words: ["writer", "writers", "author", "authors", "novelist", "novelists", "poet", "poets", "schriftsteller", "schriftstellerin", "schriftstellerinnen", "autor", "autoren", "autorin", "autorinnen", "dichter", "dichterin", "dichterinnen", "romanautor", "romanautorin", "romanautorinnen"], category: "writers", wikiWord: "writer" },
  { words: ["founder", "founders", "startup founder", "startup founders", "grunder", "gruender", "grunderin", "gruenderin", "grunderinnen", "gruenderinnen", "firmengrunder", "firmengruender", "startup-grunder", "startup-gruender"], category: "startup-founders", wikiWord: "entrepreneur" },
  { words: ["entrepreneur", "entrepreneurs", "businessman", "businesswoman", "business leader", "business leaders", "ceo", "ceos", "tycoon", "unternehmer", "unternehmerin", "unternehmerinnen", "geschaftsmann", "geschaeftsmann", "geschaftsfrau", "geschaeftsfrau", "geschaftsleute", "geschaeftsleute"], category: "business-leaders", wikiWord: "businessman" },
  { words: ["athlete", "athletes", "olympian", "olympians", "sprinter", "sprinters", "swimmer", "swimmers", "runner", "runners", "jumper", "jumpers", "thrower", "throwers", "diver", "divers", "gymnast", "gymnasts", "golfer", "golfers", "cyclist", "cyclists", "skater", "skaters", "skier", "skiers", "hurdler", "hurdlers", "marathoner", "marathoners", "sportler", "sportlerin", "sportlerinnen", "athlet", "athleten", "athletin", "athletinnen", "olympionike", "olympioniken", "olympionikin", "schwimmer", "schwimmerin", "schwimmerinnen", "laufer", "laeufer", "lauferin", "laeuferin", "sprinterin", "sprinterinnen", "golferin", "golferinnen", "radfahrer", "radfahrerin", "radfahrerinnen"], category: "athletes", wikiWord: "athlete" },
  { words: ["boxer", "boxers", "boxerin", "boxerinnen"], category: "boxers", wikiWord: "boxer" },
  { words: ["director", "directors", "filmmaker", "filmmakers", "regisseur", "regisseure", "regisseurin", "regisseurinnen", "filmregisseur", "filmregisseurin", "filmemacher", "filmemacherin", "filmemacherinnen"], category: "directors", wikiWord: "director" },
  { words: ["comedian", "comedians", "stand-up comic", "komiker", "komikerin", "komikerinnen", "humorist", "humoristen", "humoristin", "kabarettist", "kabarettisten", "kabarettistin"], category: "comedians", wikiWord: "comedian" },
  { words: ["model", "models", "supermodel", "supermodels"], category: "models", wikiWord: "model" },
  { words: ["politician", "politicians", "president", "presidents", "prime minister", "prime ministers", "leader", "leaders", "statesman", "statesmen", "politiker", "politikerin", "politikerinnen", "prasident", "praesident", "prasidenten", "praesidenten", "prasidentin", "praesidentin", "bundesprasident", "bundespraesident", "bundeskanzler", "bundeskanzlerin", "bundeskanzlerinnen", "kanzler", "kanzlerin", "kanzlerinnen", "ministerprasident", "ministerpraesident", "bundesminister", "bundesministerin"], category: "politicians", wikiWord: "politician" },
  { words: ["youtuber", "youtubers", "youtube star", "youtubeur", "youtubeurs", "youtuberin", "youtuberinnen"], category: "youtubers", wikiWord: "YouTuber" },
  { words: ["influencer", "influencers", "tiktoker", "tiktokers", "instagram star", "influencerin", "influencerinnen", "tiktokerin", "tiktokerinnen"], category: "social-media-influencers", wikiWord: "influencer" },
  { words: ["gamer", "gamers", "esports player", "gamerin", "gamerinnen", "esportler", "esportlerin"], category: "gamers", wikiWord: "gamer" },
  { words: ["journalist", "journalists", "reporter", "reporters", "news anchor", "journalistin", "journalistinnen", "journalisten", "nachrichtensprecher", "nachrichtensprecherin", "nachrichtensprecherinnen"], category: "journalists", wikiWord: "journalist" },
  { words: ["lawyer", "lawyers", "judge", "judges", "attorney", "attorneys", "anwalt", "anwalte", "anwaelte", "anwaltin", "anwaeltin", "anwaltinnen", "anwaeltinnen", "richter", "richterin", "richterinnen"], category: "lawyers", wikiWord: "lawyer" },
  { words: ["inventor", "inventors", "erfinder", "erfinderin", "erfinderinnen"], category: "inventors", wikiWord: "inventor" },
  { words: ["economist", "economists", "okonom", "oekonom", "okonomen", "oekonomen", "okonomin", "oekonomin", "wirtschaftswissenschaftler", "wirtschaftswissenschaftlerin"], category: "economists", wikiWord: "economist" },
  { words: ["architect", "architects", "architekt", "architekten", "architektin", "architektinnen"], category: "architects", wikiWord: "architect" },
  { words: ["wrestler", "wrestlers", "ringer", "ringerin", "ringerinnen"], category: "wrestlers", wikiWord: "wrestler" },
  { words: ["tv host", "tv hosts", "television host", "television hosts", "talk show host", "moderator", "moderatoren", "moderatorin", "moderatorinnen", "fernsehmoderator", "fernsehmoderatoren", "fernsehmoderatorin", "talkshowmoderator", "talkshowmoderatorin"], category: "tv-hosts", wikiWord: "television host" },
];

/** Words that mean NEW GENERATION (strict: born 2000 or later, living). */
const NEW_WORDS = [
  "new", "newer", "newest", "latest", "emerging", "rising",
  "gen z", "gen-z", "genz",
  // German (2026-12-10): declined forms only, bare "neu" is a surname.
  "neue", "neuer", "neuen", "neues", "neueste", "neuesten",
  "aufstrebende", "aufstrebenden", "aufstrebender",
];

/** Words that mean MODERN (born 1990 or later, living preferred). */
const MODERN_WORDS = [
  "modern", "young", "younger", "youngest",
  "recent", "recently", "contemporary", "current",
  "trending", "youth", "millennial", "today",
  // German (2026-12-10): "modern" is spelled the same in German.
  "moderne", "moderner", "modernen", "modernes",
  "junge", "jungen", "junger", "jungste", "juengste",
  "aktuelle", "aktuellen", "heutige", "heutigen",
  "zeitgenossische", "zeitgenoessische", "zeitgenossischen",
];

const HISTORICAL_WORDS = [
  "historical", "historic", "old", "older", "oldest", "classic", "classical",
  "legend", "legends", "legendary", "deceased", "past", "ancient", "vintage",
  "pioneer", "pioneers",
  // German (2026-12-10).
  "historisch", "historische", "historischer", "historischen", "historisches",
  "geschichtliche", "geschichtlichen",
  "legende", "legenden", "legendare", "legendaere", "legendaren",
];

/** Filler words that carry no intent; stripped before name detection. */
const FILLER = new Set([
  "famous", "famed", "popular", "best", "top", "greatest", "well-known",
  "wellknown", "renowned", "notable", "people", "person", "persons",
  "personalities", "personality", "celebrities", "celebrity", "figures",
  "figure", "stars", "star", "from", "of", "the", "in", "and", "who",
  "are", "list", "all", "some", "most", "any", "find", "search", "show",
  "me", "world", "worldwide", "global", "international",
  // Added 2026-12-03: question/generic words from real GSC queries
  // ("what are some famous people in uruguay", "pakistan famous man",
  // "iconic australians", "famosos da espanha").
  "what", "is", "do", "does", "can", "you", "tell", "give", "name",
  "man", "woman", "men", "women", "guy", "guys", "iconic",
  "famosos", "famoso", "da", "please", "there", "here",
  // Added 2026-12-03 (7-day GSC audit):
  "someone", "somebody", "icons", "icon", "important", "profiles", "profile",
  "biography", "bio", "short", "information", "about", "well", "known",
  "celebs", "ppl", "one", "two", "three", "a", "an",
  "personas", "personen", "personer", "beruhmte", "aus", "kanda", "kandisar",
  "fran", "kjente", "fra", "znani", "classement",
  // Added 2026-12-03 (28-day GSC audit):
  "citizens", "citizen", "for", "personajes", "importantes", "de", "y", "great",
  // "new generation actors": "generation" carries no intent of its own
  // (the era comes from "new"); without this it leaked into the person
  // name and the query searched for a person called "generation".
  "generation",
  // German broad/question/filler words (added 2026-12-10), in
  // normalize() form plus ASCII-expanded umlaut variants:
  // "berühmte Menschen aus Deutschland", "wer ist der berühmteste
  // Mensch aus Deutschland", "bekannte Persönlichkeiten aus Berlin".
  // Deliberately NOT "mann"/"frau": Mann is a common surname
  // (Thomas Mann) and must stay part of a bare person name.
  "beruhmt", "beruhmte", "beruhmter", "beruhmtem", "beruhmten", "beruhmtes",
  "beruehmt", "beruehmte", "beruehmter", "beruehmtem", "beruehmten", "beruehmtes",
  "beruhmteste", "beruhmtester", "beruhmtesten", "beruhmtestem", "beruhmtestes",
  "beruehmteste", "beruehmtester", "beruehmtesten", "beruehmtestes",
  "bekannt", "bekannte", "bekannter", "bekanntem", "bekannten", "bekanntes",
  "bekannteste", "bekanntester", "bekanntesten", "bekanntestes",
  "prominent", "prominente", "prominenter", "prominenten", "prominentes",
  "promi", "promis",
  "menschen", "mensch", "leute", "welt",
  "personlichkeiten", "persoenlichkeiten", "personlichkeit", "persoenlichkeit",
  "wer", "ist", "sind", "war", "waren",
  "der", "die", "das", "den", "dem", "des",
  "ein", "eine", "einen", "einem", "einer", "eines",
  "von", "vom", "im", "am", "und", "oder", "mit",
  "fur", "fuer", "uber", "ueber",
  "liste", "alle", "einige", "bitte",
  "zeig", "zeige", "zeigen", "suche", "finde", "nenne", "mir",
  "beste", "bester", "besten", "bestes",
  "grosste", "groesste", "grosster", "groesster", "grossten", "groessten",
  "wichtigste", "wichtigsten", "bedeutendste", "bedeutendsten",
  "beliebteste", "beliebtesten", "popularste", "populaerste",
  "weltweit",
]);

function normalize(raw: string): string {
  return raw
    .toLowerCase()
    // ß has no NFD decomposition; without this it fell through to the
    // punctuation strip and split "Fußballer" into "fu baller".
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/'s\b/g, "")
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The query with only filler words removed — country/profession/era
 * words KEPT. A person's name can contain such a word ("Michael
 * Jordan", "Angus Young", "Bryan Singer"), and the intent parser
 * strips it as a country/era/profession signal; the search core uses
 * this candidate to check whether the full typing is actually a known
 * person's name before trusting the stripped parse.
 */
export function personNameCandidate(rawQuery: string): string {
  return normalize(rawQuery || "")
    .split(" ")
    .filter((t) => t && !FILLER.has(t) && !/^\d+$/.test(t))
    .join(" ")
    .trim();
}

/**
 * True when the era signal came from the LAST word of the name
 * candidate ("Angus Young" -> era modern from "young", a surname),
 * rather than from a leading era adjective ("young Angus",
 * "historical Shakespeare"). The search core uses this to avoid
 * era-filtering the very person whose surname supplied the era word.
 */
export function eraWordAtNameTail(candidate: string, era: Era): boolean {
  if (!era || !candidate) return false;
  const words =
    era === "historical" ? HISTORICAL_WORDS : era === "modern" ? MODERN_WORDS : NEW_WORDS;
  const tokens = candidate.split(" ").filter(Boolean);
  return tokens.length >= 2 && words.includes(tokens[tokens.length - 1]);
}

/** Small Damerau-Levenshtein distance for intent-word typo matching. */
function intentEditDistance(a: string, b: string): number {
  if (a === b) return 0;
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [
    i,
    ...Array(b.length).fill(0),
  ]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[a.length][b.length];
}

/**
 * Is `token` a plausible typo of the intent word `word`? Conservative:
 * both at least 5 letters, 1 edit (2 for 9+ letters), similarity at
 * least 0.8 — "mexco" ~ "mexico", "acters" ~ "actors",
 * "histrical" ~ "historical".
 */
function isIntentTypo(token: string, word: string): boolean {
  if (token.length < 5 || word.length < 5 || word.includes(" ")) return false;
  const dist = intentEditDistance(token, word);
  const budget = Math.max(token.length, word.length) >= 9 ? 2 : 1;
  return dist <= budget && 1 - dist / Math.max(token.length, word.length) >= 0.8;
}

/** Words that mark a broad/browse query rather than a person's name. */
const BROAD_CONTEXT = new Set([
  "famous", "famed", "popular", "best", "top", "greatest", "well-known",
  "wellknown", "renowned", "notable", "people", "person", "persons",
  "personalities", "personality", "celebrities", "celebrity", "figures",
  "figure", "stars", "star", "from", "list", "iconic", "icons", "icon",
  // German broad context (2026-12-10), so typo'd German intent words
  // ("Menshen", "Deutschand", "Schauspiler") get the same typo
  // tolerance as English ones, while bare names stay untouched.
  "beruhmte", "beruehmte", "beruhmteste", "beruehmteste",
  "bekannte", "bekannteste", "prominente", "promis",
  "menschen", "mensch", "leute", "personlichkeiten", "persoenlichkeiten",
  "personen", "aus", "von", "wer", "liste",
]);

/** Remove a matched phrase (word-boundary aware) from the working string. */
function removePhrase(text: string, phrase: string): string {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text
    .replace(new RegExp(`\\b${escaped}\\b`, "g"), " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsPhrase(text: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`).test(text);
}

export interface IntentVocabulary {
  /** Canonical country names present in the local dataset. */
  countries: string[];
  /** Category slugs present in the local dataset. */
  categories: string[];
}

export function parseSearchIntent(rawQuery: string, vocab: IntentVocabulary): SearchIntent {
  const raw = (rawQuery || "").trim();
  let working = normalize(raw);

  // ---- Era ----
  // Order matters: historical first, then NEW (strictest), then modern.
  // "new" is guarded against "New Zealand" / "New Zealander" — the word
  // "new" there is part of a country name, not an era signal.
  let era: Era = null;
  for (const w of HISTORICAL_WORDS) {
    if (containsPhrase(working, w)) {
      era = "historical";
      working = removePhrase(working, w);
    }
  }
  if (!era) {
    for (const w of NEW_WORDS) {
      if (w === "new" && (containsPhrase(working, "new zealand") || containsPhrase(working, "new zealander") || containsPhrase(working, "new zealanders"))) {
        continue;
      }
      if (containsPhrase(working, w)) {
        era = "new";
        working = removePhrase(working, w);
      }
    }
  }
  if (!era) {
    for (const w of MODERN_WORDS) {
      if (containsPhrase(working, w)) {
        era = "modern";
        working = removePhrase(working, w);
      }
    }
  }

  // ---- Country ----
  // Multi-word demonyms / country names first (longest first).
  let country: string | null = null;
  let demonym: string | null = null;
  const aliasEntries = Object.entries(DEMONYMS).sort((a, b) => b[0].length - a[0].length);
  for (const [alias, canonical] of aliasEntries) {
    if (containsPhrase(working, alias)) {
      country = canonical;
      demonym = demonymFor(canonical);
      working = removePhrase(working, alias);
      break;
    }
  }
  if (!country) {
    // Fall back to exact dataset country names (covers countries without a demonym entry).
    const sorted = [...vocab.countries].sort((a, b) => b.length - a.length);
    for (const c of sorted) {
      const lowered = c.toLowerCase();
      if (containsPhrase(working, lowered)) {
        country = c;
        demonym = demonymFor(c);
        working = removePhrase(working, lowered);
        break;
      }
    }
  }

  // Strip any remaining country/city aliases so a second place name does not
  // leak into the person name ("famous people from berlin germany" ->
  // country Germany, leftover "berlin" must not become a person search).
  // Added 2026-12-03 (GSC query audit).
  if (country) {
    for (const [alias] of aliasEntries) {
      if (containsPhrase(working, alias)) {
        working = removePhrase(working, alias);
      }
    }
  }

  // ---- Profession ----
  let profession: string | null = null;
  let professionWord: string | null = null;
  let professionSynonyms: string[] | null = null;
  const sortedProfessions = [...PROFESSIONS].sort(
    (a, b) => Math.max(...b.words.map((w) => w.length)) - Math.max(...a.words.map((w) => w.length))
  );
  for (const entry of sortedProfessions) {
    if (!vocab.categories.includes(entry.category)) continue;
    const words = [...entry.words].sort((a, b) => b.length - a.length);
    let matched = false;
    for (const w of words) {
      if (containsPhrase(working, w)) {
        profession = entry.category;
        professionWord = entry.wikiWord;
        professionSynonyms = entry.words;
        working = removePhrase(working, w);
        matched = true;
        break;
      }
    }
    if (matched) break;
  }

  // ---- Leftover tokens = person name (if any) ----
  let leftoverTokens = working
    .split(" ")
    .filter((t) => t && !FILLER.has(t) && !/^\d+$/.test(t));

  // ---- Typo-tolerant intent words ----
  // A misspelled country/profession/era word ("famous acters from
  // Mexico", "famous people from Mexco", "histrical famous people")
  // must not leak into the person name. Fuzzy intent matching runs
  // ONLY with broad-search context (a browse word like "famous" /
  // "people" / "from", or another intent component already found
  // exactly), so a bare name typing is never reinterpreted as a
  // country or profession. Ambiguous typos (two equally close
  // countries/professions) are left alone.
  const hasBroadContext =
    normalize(raw)
      .split(" ")
      .some((t) => BROAD_CONTEXT.has(t)) ||
    Boolean(country || profession || era);
  if (leftoverTokens.length > 0 && hasBroadContext) {
    const remaining: string[] = [];
    for (const token of leftoverTokens) {
      let consumed = false;
      if (!country) {
        const hits = new Set<string>();
        for (const [alias, canonical] of Object.entries(DEMONYMS)) {
          if (isIntentTypo(token, alias)) hits.add(canonical);
        }
        if (hits.size === 1) {
          country = Array.from(hits)[0];
          demonym = demonymFor(country);
          consumed = true;
        }
      }
      if (!consumed && !profession) {
        const hits = new Map<string, ProfessionEntry>();
        for (const entry of PROFESSIONS) {
          if (!vocab.categories.includes(entry.category)) continue;
          if (entry.words.some((w) => isIntentTypo(token, w))) {
            hits.set(entry.category, entry);
          }
        }
        if (hits.size === 1) {
          const entry = Array.from(hits.values())[0];
          profession = entry.category;
          professionWord = entry.wikiWord;
          professionSynonyms = entry.words;
          consumed = true;
        }
      }
      if (!consumed && !era) {
        const eraWords: [Era, string[]][] = [
          ["historical", HISTORICAL_WORDS],
          ["modern", MODERN_WORDS],
          ["new", NEW_WORDS],
        ];
        for (const [eraName, words] of eraWords) {
          if (words.some((w) => isIntentTypo(token, w))) {
            era = eraName;
            consumed = true;
            break;
          }
        }
      }
      if (!consumed) {
        // Typo'd filler/broad word ("menshen" ~ "menschen",
        // "personlichketen" ~ "personlichkeiten"): consume it so it
        // cannot leak into the person name. Runs last, after
        // country/profession/era, and only inside this broad-context
        // block, so bare names are never reinterpreted.
        FILLER.forEach((w) => {
          if (!consumed && isIntentTypo(token, w)) consumed = true;
        });
      }
      if (!consumed) remaining.push(token);
    }
    leftoverTokens = remaining;
  }

  const personQuery = leftoverTokens.join(" ").trim() || null;

  // ---- Kind ----
  let kind: SearchKind;
  if (country && profession) kind = "country+profession";
  else if (country) kind = "country";
  else if (profession) kind = "profession";
  else if (personQuery) kind = "person";
  else if (era) kind = "era";
  else kind = "broad";

  // A person name plus a country/profession is still a person search;
  // the country/profession only boosts ranking.
  if (personQuery && (country || profession)) kind = "person";

  // ---- Wikipedia queries (derived, tested against the live REST API) ----
  // Verified: "<Demonym> <profession>" returns real persons for
  // actor/singer/scientist/cricketer/boxer; a bare demonym ("Mexican") or
  // "<Demonym> people" returns almost no persons (lists / group articles).
  const wikiQueries: string[] = [];
  if (kind === "person") {
    wikiQueries.push(raw);
  } else if (kind === "country+profession" && demonym && professionWord) {
    wikiQueries.push(`${demonym} ${professionWord}`);
    // Athletes are filed under specific sports on Wikipedia; boxing titles
    // are the most reliable disambiguated person source for the category.
    if (profession === "athletes") wikiQueries.push(`${demonym} boxer`);
  } else if ((kind === "country" || kind === "era") && demonym) {
    // Pure-country discovery: one call per profession keeps the dropdown fast
    // (the API uses only the first); the full results page may use all three
    // in parallel for profession diversity.
    wikiQueries.push(`${demonym} actor`, `${demonym} singer`, `${demonym} scientist`);
  }
  // profession-only and era-only: no Wikipedia query — the local dataset
  // (30 profiles in each major category, 93 deceased profiles) covers them,
  // and Wikipedia's search API has no useful profession-only or era-only
  // person query (bare profession words return topic/list articles).

  return {
    kind,
    country,
    demonym,
    profession,
    professionWord,
    professionSynonyms,
    era,
    personQuery,
    wikiQueries,
    rawQuery: raw,
  };
}

/**
 * Find every demonym / country-name mention in a text, in order of
 * appearance. Used by the Wikipedia country check: an item's PRIMARY
 * association is the FIRST country mentioned — "American and Mexican
 * actor" is primarily American, "Mexican-American actor" is primarily
 * Mexican. Single-letter-ish aliases ("us", "sri") are excluded: "us"
 * is an English pronoun and would false-positive on ordinary prose.
 */
const DEMONYM_SCAN_EXCLUDE = new Set([
  "us",
  "sri",
  // German query aliases are not nationality evidence in English
  // Wikipedia text ("island" = Iceland, "Deutsche Bank", ...).
  ...Object.keys(GERMAN_COUNTRY_ALIASES),
]);

export interface DemonymMention {
  /** The matched alias as written in the table, e.g. "mexican". */
  alias: string;
  /** Canonical country name, e.g. "Mexico". */
  country: string;
  /** Character index of the match in the scanned text. */
  index: number;
}

/** UK constituent countries count as the United Kingdom for matching, so
 *  an "English actor" is a British person (2026-11-25 accuracy audit:
 *  without this, an English person whose title lacks a "(British ...)"
 *  disambiguator was wrongly rejected for UK queries). */
const UK_CONSTITUENTS: Record<string, string> = {
  England: "United Kingdom",
  Scotland: "United Kingdom",
  Wales: "United Kingdom",
};

/** Normalize a country for comparison: UK constituents -> United Kingdom. */
export function normalizeCountryForMatch(country: string): string {
  return UK_CONSTITUENTS[country] || country;
}

/** "Born in <country>" phrases that also count for a country query:
 *  the country itself plus its UK constituents (born in England = UK). */
export function bornInPhrases(country: string): string[] {
  const phrases = [`born in ${country.toLowerCase()}`];
  for (const [constituent, parent] of Object.entries(UK_CONSTITUENTS)) {
    if (parent === country) phrases.push(`born in ${constituent.toLowerCase()}`);
  }
  return phrases;
}

export function findDemonymMentions(text: string): DemonymMention[] {
  const lowered = (text || "").toLowerCase();
  const mentions: DemonymMention[] = [];
  const aliases = Object.keys(DEMONYMS)
    .filter((a) => !DEMONYM_SCAN_EXCLUDE.has(a))
    .sort((a, b) => b.length - a.length);
  for (const alias of aliases) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`\\b${escaped}\\b`, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(lowered)) !== null) {
      // "New Mexico" (the US state) and "New Mexican" (its demonym) are
      // NOT Mexico the country (2026-11-25 accuracy audit: American
      // politicians from New Mexico were slipping into Mexico results
      // because "Mexico" inside "New Mexico" matched). Skip a
      // mexico/mexican match whose preceding word is "new".
      if (
        (alias === "mexico" || alias === "mexican") &&
        /(?:^|\s)new\s*$/.test(lowered.slice(0, m.index))
      ) {
        continue;
      }
      mentions.push({ alias, country: DEMONYMS[alias], index: m.index });
    }
  }
  mentions.sort((a, b) => a.index - b.index);
  return mentions;
}
