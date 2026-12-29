import { normalizeName } from './data/manualExtractor.ts';

export type IntentCategory =
  | 'SCHOOL_STATISTICS'
  | 'TEACHER_PROFILE'
  | 'TEACHER_DUTIES'
  | 'SCHOOL_ORGANIZATION'
  | 'COMMITTEE_INFORMATION'
  | 'SCHOOL_CALENDAR'
  | 'SCHOOL_POLICY'
  | 'CURRICULUM'
  | 'CO_CURRICULUM'
  | 'STUDENT_AFFAIRS'
  | 'SPECIAL_EDUCATION'
  | 'GENERAL_MANUAL_QUERY'
  | 'OUT_OF_SCOPE';

export type AnswerType =
  | 'INTEGER'
  | 'PERSON_NAME'
  | 'LIST'
  | 'ORGANIZATION'
  | 'DATE_EVENT'
  | 'POLICY_TEXT'
  | 'FACT'
  | 'OUT_OF_SCOPE';

export interface QueryEntities {
  personName: string | null;
  jawatan: string | null;
  statField:
    | 'male_teachers'
    | 'female_teachers'
    | 'reported_total_teachers'
    | 'gender_sum_teachers'
    | 'akp_count'
    | 'reported_grand_total'
    | 'teacher_plus_akp_check'
    | 'teacher_discrepancy'
    | 'ethnicity_breakdown'
    | 'student_stats'
    | 'general_stats'
    | null;
  countTarget: string | null;
  dateRef: string | null;
  yearRef: string | null;
  sectionRef: string | null;
  subjectRef: string | null;
  committeeRef: string | null;
  requestedAspect: 'PENGURUSAN' | 'KURIKULUM' | 'HEM' | 'KOKURIKULUM' | 'PPKI' | 'TAKWIM' | null;
  requestedField?: 'PHONE' | 'GRED' | 'OPSYEN' | 'JAWATAN' | 'PORTFOLIO' | null;
  isPersonalQuery: boolean;
  hasRoleSpecification: boolean;
}

export interface ClassifiedQuery {
  intent: IntentCategory;
  answerType: AnswerType;
  entities: QueryEntities;
  normalizedQuery: string;
}

const KNOWN_SUBJECTS = [
  'BAHASA MELAYU',
  'BAHASA INGGERIS',
  'BAHASA CINA',
  'BAHASA ARAB',
  'MATEMATIK',
  'SAINS',
  'SEJARAH',
  'GEOGRAFI',
  'PENDIDIKAN ISLAM',
  'PENDIDIKAN MORAL',
  'REKA BENTUK DAN TEKNOLOGI',
  'RBT',
  'ASAS SAINS KOMPUTER',
  'ASK',
  'SAINS KOMPUTER',
  'PENDIDIKAN SENI VISUAL',
  'PSV',
  'PENDIDIKAN JASMANI',
  'PJK',
  'PERNIAGAAN',
  'PRINSIP PERAKAUNAN',
  'EKONOMI',
  'FIZIK',
  'KIMIA',
  'BIOLOGI',
  'MATEMATIK TAMBAHAN',
  'KESUSASTERAAN MELAYU',
];

const KNOWN_JAWATAN_PATTERNS: Array<{ rx: RegExp; label: string; aspect?: QueryEntities['requestedAspect'] }> = [
  { rx: /\b(gkmp\s+kemanusiaan|guru kanan mata pelajaran kemanusiaan)\b/i, label: 'GKMP KEMANUSIAAN', aspect: 'KURIKULUM' },
  { rx: /\b(gkmp\s+bahasa|guru kanan mata pelajaran bahasa)\b/i, label: 'GKMP BAHASA', aspect: 'KURIKULUM' },
  { rx: /\b(gkmp\s+teknik(?:\s*(?:&|dan)\s*vokasional)?|guru kanan.*teknik)\b/i, label: 'GKMP TEKNIK & VOKASIONAL', aspect: 'KURIKULUM' },
  { rx: /\b(gkmp\s+sains(?:\s*(?:&|dan)\s*matematik)?|guru kanan.*sains)\b/i, label: 'GKMP SAINS MATEMATIK', aspect: 'KURIKULUM' },
  { rx: /\bgkmp\b/i, label: 'GKMP', aspect: 'KURIKULUM' },
  { rx: /\b(pengetua)\b/i, label: 'PENGETUA', aspect: 'PENGURUSAN' },
  { rx: /\b(pk\s*pentadbiran|gpk\s*pentadbiran|penolong kanan pentadbiran|pkp)\b/i, label: 'PENOLONG KANAN PENTADBIRAN', aspect: 'PENGURUSAN' },
  { rx: /\b(pk\s*hem|gpk\s*hem|penolong kanan hal ehwal murid|pk\s*hal ehwal murid|pkhem)\b/i, label: 'PENOLONG KANAN HEM', aspect: 'HEM' },
  { rx: /\b(pk\s*kokurikulum|gpk\s*kokurikulum|penolong kanan kokurikulum|pkkoko|pkko)\b/i, label: 'PENOLONG KANAN KOKURIKULUM', aspect: 'KOKURIKULUM' },
  { rx: /\b(gpm|guru perpustakaan dan media|guru media)\b/i, label: 'GURU MEDIA', aspect: 'KURIKULUM' },
  { rx: /\b(guru bimbingan dan kaunseling|kaunselor|gbk|ubk)\b/i, label: 'GURU KAUNSELING', aspect: 'HEM' },
  { rx: /\b(setiausaha kurikulum|su kurikulum)\b/i, label: 'SETIAUSAHA KURIKULUM', aspect: 'KURIKULUM' },
  { rx: /\b(setiausaha hem|setiausaha hal ehwal murid|su hem)\b/i, label: 'SETIAUSAHA HEM', aspect: 'HEM' },
  { rx: /\b(setiausaha kokurikulum|su kokurikulum|su koko)\b/i, label: 'SETIAUSAHA KOKURIKULUM', aspect: 'KOKURIKULUM' },
  { rx: /\b(setiausaha sukan|su sukan)\b/i, label: 'SETIAUSAHA SUKAN', aspect: 'KOKURIKULUM' },
  { rx: /\b(penyelaras ppki|penyelaras pendidikan khas)\b/i, label: 'PENYELARAS PPKI', aspect: 'PPKI' },
  { rx: /\b(ketua panitia|kp)\b/i, label: 'KETUA PANITIA', aspect: 'KURIKULUM' },
  { rx: /\b(ketua pembantu tadbir|kpt)\b/i, label: 'KETUA PEMBANTU TADBIR', aspect: 'PENGURUSAN' },
  { rx: /\b(pembantu pengurusan murid|ppm)\b/i, label: 'PEMBANTU PENGURUSAN MURID', aspect: 'PPKI' },
];

export function detectStatisticsField(question: string): QueryEntities['statField'] {
  const q = question.toLowerCase();
  // Never treat identity/committee/duty questions (e.g., "Siapakah Setiausaha Hal Ehwal Murid?") as statistics queries
  if (
    /\b(siapa|siapakah|hal ehwal murid|setiausaha|pengerusi|penyelaras|jawatankuasa|tugas|portfolio|panitia|ppki)\b/.test(q) &&
    !/\b(berapa|berapakah|jumlah|bilangan|statistik|pecahan)\b/.test(q)
  ) {
    return null;
  }
  if (
    /\b(berapa|berapakah|jumlah|bilangan|statistik|pecahan)\b/.test(q) &&
    /\b(pelajar|murid|kelas|tingkatan)\b/.test(q) &&
    !/\b(guru|akp|staf|hal ehwal murid)\b/.test(q)
  ) {
    return 'student_stats';
  }
  if (
    (/\b51\b/.test(q) && /\b10\b/.test(q) && /\b62\b/.test(q)) ||
    (/\b(51|guru)\b/.test(q) && /\b(10|akp)\b/.test(q) && /\b(62|bersamaan|sama dengan|jumlah)\b/.test(q))
  ) {
    return 'teacher_plus_akp_check';
  }
  if (/\b(percanggahan|perbezaan|selisih|konflik|konsisten|betul ke|tepat ke)\b/.test(q) && /\b(guru|statistik|staf|akp|bilangan|jumlah)\b/.test(q)) {
    return 'teacher_discrepancy';
  }
  if (/\b(campur|tambah|gabung)\b/.test(q) || (/\blelaki\b/.test(q) && /\bperempuan\b/.test(q))) {
    return 'gender_sum_teachers';
  }
  if (/\b(guru lelaki|lelaki)\b/.test(q) && !/\bakp\b/.test(q) && /\b(berapa|berapakah|bilangan|jumlah|statistik)\b/.test(q)) {
    return 'male_teachers';
  }
  if (/\b(guru lelaki)\b/.test(q)) {
    return 'male_teachers';
  }
  if (/\b(guru perempuan|perempuan|wanita)\b/.test(q) && !/\bakp\b/.test(q)) {
    return 'female_teachers';
  }
  if (/\b(akp|anggota kumpulan pelaksana)\b/.test(q)) {
    return 'akp_count';
  }
  if (/\b(melayu|cina|india)\b/.test(q) && /\bguru\b/.test(q)) {
    return 'ethnicity_breakdown';
  }
  if (/\b(keseluruhan|semua staf|jumlah staf|bilangan staf)\b/.test(q)) {
    return 'reported_grand_total';
  }
  if (/\b(kaum|bangsa|etnik)\b/.test(q)) {
    return 'reported_total_teachers';
  }
  if (
    /\b(berapa|berapakah|jumlah|bilangan|statistik|pecahan)\b/.test(q) &&
    /\b(guru|staf|kakitangan)\b/.test(q) &&
    !/\b(jawatankuasa|ahli|panitia|tugas|portfolio|cuti|hari|minggu)\b/.test(q)
  ) {
    return 'general_stats';
  }
  return null;
}

export function classifyQueryIntent(
  question: string,
  knownTeacherNames: string[] = []
): ClassifiedQuery {
  const q = question.trim();
  const qLower = q.toLowerCase();
  const normQ = normalizeName(q);

  // Extract entities first
  let jawatan: string | null = null;
  let requestedAspect: QueryEntities['requestedAspect'] = null;
  for (const pat of KNOWN_JAWATAN_PATTERNS) {
    if (pat.rx.test(q)) {
      jawatan = pat.label;
      if (pat.aspect) requestedAspect = pat.aspect;
      break;
    }
  }

  let personName: string | null = null;
  if (knownTeacherNames.length > 0) {
    for (const fullName of knownTeacherNames) {
      const n = normalizeName(fullName);
      if (n.length >= 6 && normQ.includes(n)) {
        personName = fullName;
        break;
      }
    }
  }

  const subjectRef = KNOWN_SUBJECTS.find((s) => normQ.includes(s)) || null;
  const yearMatch = q.match(/\b(20\d{2})\b/);
  const yearRef = yearMatch ? yearMatch[1] : null;
  const sectionMatch = q.match(/\b(\d+(?:\.\d+)+)\b/);
  const sectionRef = sectionMatch ? sectionMatch[1] : null;
  const dateMatch = q.match(
    /\b(\d{1,2}\s+(?:januari|februari|mac|april|mei|jun|julai|ogos|september|oktober|november|disember)(?:\s+20\d{2})?|\d{1,2}[./-]\d{1,2}[./-]20\d{2})\b/i
  );
  const dateRef = dateMatch ? dateMatch[1] : null;

  const isPersonalPronoun =
    /\b(tugas saya|jawatan saya|portfolio saya|tanggungjawab saya|jawatankuasa saya|saya terlibat|saya kendalikan|surat lantikan saya|profil saya|nombor telefon saya|no\.?\s*tel saya|no\.?\s*hp saya)\b/i.test(
      qLower
    ) ||
    (/\bsaya\b/i.test(qLower) &&
      /\b(tugas|jawatan|portfolio|jawatankuasa|program|surat|tanggungjawab|profil|telefon|tel|hp|wasap|whatsapp|hubungi)\b/i.test(
        qLower
      ));
  const hasRoleSpecification = /\bsebagai\b/i.test(qLower) && Boolean(jawatan);
  const isPersonalQuery = isPersonalPronoun && !hasRoleSpecification;

  const isPhoneQuery =
    /\b(nombor\s*telefon|no\.?\s*telefon|no\.?\s*tel|no\.?\s*hp|nombor\s*hp|telefon|fon|handphone|whatsapp|wasap|hubungi)\b/i.test(
      qLower
    );
  const requestedField: QueryEntities['requestedField'] = isPhoneQuery
    ? 'PHONE'
    : /\bgred\b/i.test(qLower)
    ? 'GRED'
    : /\bopsyen\b/i.test(qLower)
    ? 'OPSYEN'
    : /\bportfolio\b/i.test(qLower)
    ? 'PORTFOLIO'
    : /\bjawatan(\s+hakiki)?\b/i.test(qLower)
    ? 'JAWATAN'
    : null;

  const committeeMatch = q.match(/(?:jawatankuasa|jk)\s+([a-z0-9\s()\/&-]{3,60})/i);
  const committeeRef = committeeMatch ? committeeMatch[1].trim() : null;

  // Infer aspect if not set by jawatan
  if (!requestedAspect) {
    if (/\b(ppki|pendidikan khas|integrasi)\b/i.test(qLower)) requestedAspect = 'PPKI';
    else if (/\b(kokurikulum|sukan|rumah sukan|unit beruniform|kelab|persatuan|pajs[k]?|pengakap)\b/i.test(qLower))
      requestedAspect = 'KOKURIKULUM';
    else if (/\b(hem|hal ehwal murid|disiplin|pengawas|spbt|rmt|kantin|biasiswa|asrama|sumur|perhimpunan|guru penyayang)\b/i.test(qLower))
      requestedAspect = 'HEM';
    else if (/\b(takwim|cuti|penggal|hari kelepasan|peperiksaan|percubaan|uasa|spm)\b/i.test(qLower))
      requestedAspect = 'TAKWIM';
    else if (/\b(kurikulum|panitia|pbd|plc|stem|kaa|jadwal waktu|e-rph|rph|abm|pcg|pss|nilam)\b/i.test(qLower))
      requestedAspect = 'KURIKULUM';
  }

  // OUT_OF_SCOPE detection: clear fictional/non-school entities or future non-2027 years unrelated to manual anomalies
  if (
    /\b(angkasa lepas|nasa|bulan|marikh|roket|presiden amerika|perdana menteri jepun|bitcoin|kripto|kpop|bola sepak piala dunia)\b/i.test(
      qLower
    ) ||
    (yearRef && Number(yearRef) >= 2035)
  ) {
    return {
      intent: 'OUT_OF_SCOPE',
      answerType: 'OUT_OF_SCOPE',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect,
        requestedField: null,
        isPersonalQuery: false,
        hasRoleSpecification: false,
      },
      normalizedQuery: normQ,
    };
  }

  // 0. Dedicated Contact / Phone Number Queries
  if (requestedField === 'PHONE') {
    return {
      intent: 'TEACHER_PROFILE',
      answerType: /\b(senarai|semua)\b/i.test(qLower) ? 'LIST' : 'FACT',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect,
        requestedField: 'PHONE',
        isPersonalQuery,
        hasRoleSpecification,
      },
      normalizedQuery: normQ,
    };
  }

  // 1. SCHOOL_STATISTICS
  const statField = detectStatisticsField(q);
  if (statField) {
    return {
      intent: 'SCHOOL_STATISTICS',
      answerType:
        statField === 'teacher_discrepancy' || statField === 'teacher_plus_akp_check' || statField === 'student_stats' || statField === 'ethnicity_breakdown'
          ? 'FACT'
          : 'INTEGER',
      entities: {
        personName,
        jawatan,
        statField,
        countTarget: statField,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect: 'PENGURUSAN',
        isPersonalQuery: false,
        hasRoleSpecification: false,
      },
      normalizedQuery: normQ,
    };
  }

  // 2. TEACHER_DUTIES
  if (/\b(tugas|tanggungjawab|bidang tugas|peranan|senarai tugas|fungsi)\b/i.test(qLower)) {
    return {
      intent: 'TEACHER_DUTIES',
      answerType: 'LIST',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect,
        isPersonalQuery,
        hasRoleSpecification,
      },
      normalizedQuery: normQ,
    };
  }

  // 3. SCHOOL_CALENDAR
  if (/\b(takwim|tarikh|bilakah|cuti|penggal|hari kelepasan|perayaan|peperiksaan|percubaan|uasa|program tahunan)\b/i.test(qLower)) {
    return {
      intent: 'SCHOOL_CALENDAR',
      answerType: /\b(senarai|apakah)\b/i.test(qLower) && !/\b(bilakah|tarikh)\b/i.test(qLower) ? 'LIST' : 'DATE_EVENT',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect: 'TAKWIM',
        isPersonalQuery,
        hasRoleSpecification,
      },
      normalizedQuery: normQ,
    };
  }

  // 4. SCHOOL_POLICY
  if (/\b(dasar|ketetapan|kpi|polisi|peraturan|pekeliling|waktu persekolahan|visi|misi|piagam|etika kerja|rph|e-rph|fail|pelupusan)\b/i.test(qLower)) {
    return {
      intent: 'SCHOOL_POLICY',
      answerType: 'POLICY_TEXT',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect,
        isPersonalQuery: false,
        hasRoleSpecification: false,
      },
      normalizedQuery: normQ,
    };
  }

  // 5. SCHOOL_ORGANIZATION
  if (/\b(carta organisasi|hierarki|melapor kepada|barisan pentadbir|pengurusan tertinggi|kod sekolah|alamat sekolah|moto sekolah|nama sekolah)\b/i.test(qLower)) {
    return {
      intent: 'SCHOOL_ORGANIZATION',
      answerType: 'ORGANIZATION',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect: 'PENGURUSAN',
        isPersonalQuery: false,
        hasRoleSpecification: false,
      },
      normalizedQuery: normQ,
    };
  }

  // 6. SPECIAL_EDUCATION
  if (requestedAspect === 'PPKI' && !personName) {
    return {
      intent: 'SPECIAL_EDUCATION',
      answerType: /\b(siapa|siapakah)\b/i.test(qLower) && !/\b(ahli|senarai)\b/i.test(qLower) ? 'PERSON_NAME' : 'LIST',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef: committeeRef || 'PPKI',
        requestedAspect: 'PPKI',
        isPersonalQuery,
        hasRoleSpecification,
      },
      normalizedQuery: normQ,
    };
  }

  // 7. COMMITTEE_INFORMATION
  if (/\b(jawatankuasa|jk|ahli|pengerusi|setiausaha|penolong setiausaha|penyelaras|panitia)\b/i.test(qLower) && !/\bportfolio\b/i.test(qLower)) {
    const asksSingleHolder = /\b(siapa|siapakah)\b/i.test(qLower) && !/\b(ahli|senaraikan)\b/i.test(qLower);
    return {
      intent: 'COMMITTEE_INFORMATION',
      answerType: asksSingleHolder ? 'PERSON_NAME' : 'LIST',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect,
        isPersonalQuery,
        hasRoleSpecification,
      },
      normalizedQuery: normQ,
    };
  }

  // 8. TEACHER_PROFILE (by person name, personal query, portfolio, or direct position holder)
  if (
    isPersonalQuery ||
    personName ||
    /\b(portfolio|gred|opsyen|jawatan hakiki|profil)\b/i.test(qLower) ||
    (/\b(siapa|siapakah)\b/i.test(qLower) && Boolean(jawatan))
  ) {
    return {
      intent: 'TEACHER_PROFILE',
      answerType: /\b(portfolio|senaraikan)\b/i.test(qLower) ? 'LIST' : 'PERSON_NAME',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect,
        requestedField,
        isPersonalQuery,
        hasRoleSpecification,
      },
      normalizedQuery: normQ,
    };
  }

  // 9–11. Domain categories (CURRICULUM / CO_CURRICULUM / STUDENT_AFFAIRS)
  if (requestedAspect === 'KOKURIKULUM') {
    return {
      intent: 'CO_CURRICULUM',
      answerType: 'LIST',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect: 'KOKURIKULUM',
        isPersonalQuery,
        hasRoleSpecification,
      },
      normalizedQuery: normQ,
    };
  }
  if (requestedAspect === 'HEM') {
    return {
      intent: 'STUDENT_AFFAIRS',
      answerType: 'LIST',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect: 'HEM',
        isPersonalQuery,
        hasRoleSpecification,
      },
      normalizedQuery: normQ,
    };
  }
  if (requestedAspect === 'KURIKULUM' || subjectRef) {
    return {
      intent: 'CURRICULUM',
      answerType: 'FACT',
      entities: {
        personName,
        jawatan,
        statField: null,
        countTarget: null,
        dateRef,
        yearRef,
        sectionRef,
        subjectRef,
        committeeRef,
        requestedAspect: 'KURIKULUM',
        isPersonalQuery,
        hasRoleSpecification,
      },
      normalizedQuery: normQ,
    };
  }

  // 12. GENERAL_MANUAL_QUERY
  return {
    intent: 'GENERAL_MANUAL_QUERY',
    answerType: 'FACT',
    entities: {
      personName,
      jawatan,
      statField: null,
      countTarget: null,
      dateRef,
      yearRef,
      sectionRef,
      subjectRef,
      committeeRef,
      requestedAspect,
      isPersonalQuery,
      hasRoleSpecification,
    },
    normalizedQuery: normQ,
  };
}
