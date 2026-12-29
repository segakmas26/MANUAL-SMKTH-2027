import { getDb } from '../db.ts';
import { answerManualQuestion, type RagAnswerResult } from '../gemini.ts';

export type BenchmarkGroup =
  | 'Statistik sekolah'
  | 'Profil guru'
  | 'Jawatan'
  | 'Tugas'
  | 'Jawatankuasa'
  | 'Takwim'
  | 'Kurikulum'
  | 'Kokurikulum'
  | 'HEM'
  | 'Pendidikan Khas'
  | 'Dasar dan ketetapan';

export interface BenchmarkCase {
  id: number;
  group: BenchmarkGroup;
  question: string;
  expectedKeywords: string[];
  expectedPages?: number[];
  forbiddenPrefix?: string;
  expectedStatus?: string;
  expectNoCitations?: boolean;
}

export interface BenchmarkCaseResult {
  id: number;
  group: string;
  question: string;
  intent: string;
  answerType: string;
  statusMaklumat: string;
  jawapanExcerpt: string;
  formattedCitations: string[];
  retrievalPrecision: number;
  retrievalRecall: number;
  citationValid: boolean;
  answerCorrect: boolean;
  unsupportedClaim: boolean;
  latencyMs: number;
  details: string;
}

export interface BenchmarkReport {
  total: number;
  passed: number;
  failed: number;
  metrics: {
    retrievalPrecision: number;
    retrievalRecall: number;
    citationAccuracy: number;
    answerCorrectness: number;
    unsupportedClaimRate: number;
    avgLatencyMs: number;
  };
  byGroup: Array<{
    group: string;
    total: number;
    passed: number;
    accuracyPercent: number;
    avgPrecision: number;
    avgRecall: number;
  }>;
  results: BenchmarkCaseResult[];
}

const BENCHMARK_CASES: BenchmarkCase[] = [
  // 1. Statistik sekolah (6)
  { id: 1, group: 'Statistik sekolah', question: 'Berapa bilangan guru lelaki?', expectedKeywords: ['13 orang'], expectedPages: [24], forbiddenPrefix: 'Perhatian:', expectedStatus: 'Disahkan' },
  { id: 2, group: 'Statistik sekolah', question: 'Berapa bilangan guru perempuan?', expectedKeywords: ['39 orang'], expectedPages: [24], forbiddenPrefix: 'Perhatian:', expectedStatus: 'Disahkan' },
  { id: 3, group: 'Statistik sekolah', question: 'Berapa jumlah guru mengikut jadual kaum?', expectedKeywords: ['51 orang', 'Melayu: 48'], expectedPages: [24] },
  { id: 4, group: 'Statistik sekolah', question: 'Berapa jumlah guru jika campur lelaki dan perempuan?', expectedKeywords: ['52 orang', '13', '39'], expectedPages: [24] },
  { id: 5, group: 'Statistik sekolah', question: 'Berapa bilangan AKP?', expectedKeywords: ['10 orang'], expectedPages: [24], forbiddenPrefix: 'Perhatian:' },
  { id: 6, group: 'Statistik sekolah', question: 'Adakah 51 guru + 10 AKP bersamaan 62?', expectedKeywords: ['Tidak', '61', '62'], expectedPages: [24], expectedStatus: 'Perlu pengesahan' },

  // 2. Profil guru (5)
  { id: 7, group: 'Profil guru', question: 'Senaraikan portfolio bagi Azman bin Zainal', expectedKeywords: ['AZMAN BIN ZAINAL', 'KURIKULUM'], expectedPages: [25, 30, 81] },
  { id: 8, group: 'Profil guru', question: 'Apakah gred dan opsyen bagi NORLEILA BINTI ISMAIL?', expectedKeywords: ['NORLEILA BINTI ISMAIL', 'DG14', 'BAHASA MELAYU'], expectedPages: [25] },
  { id: 9, group: 'Profil guru', question: 'Apakah opsyen bagi RUSLAN BIN MD ISA?', expectedKeywords: ['RUSLAN BIN MD ISA', 'SAINS'], expectedPages: [25] },
  { id: 10, group: 'Profil guru', question: 'Apakah bidang dan opsyen KAMARUDIN BIN RAZAK?', expectedKeywords: ['KAMARUDIN BIN RAZAK', 'MATEMATIK'], expectedPages: [25] },
  { id: 11, group: 'Profil guru', question: 'Apakah jawatan hakiki ZATI IWANI BINTI MOHD JOHARI?', expectedKeywords: ['ZATI IWANI', 'KAUNSELING'], expectedPages: [26, 30] },

  // 3. Jawatan (5)
  { id: 12, group: 'Jawatan', question: 'Siapakah GKMP Kemanusiaan?', expectedKeywords: ['HAJI MOHD ZULKHAIRI BIN MAT HASSAN @ RODIN'], expectedPages: [25, 29, 30], forbiddenPrefix: 'Perhatian:' },
  { id: 13, group: 'Jawatan', question: 'Siapakah Guru Perpustakaan dan Media (GPM)?', expectedKeywords: ['ROSILAWATI BINTI MD YUNUS'], expectedPages: [26, 29, 88] },
  { id: 14, group: 'Jawatan', question: 'Siapakah Pengetua SMK Teriang Hilir 2027?', expectedKeywords: ['NORLEILA BINTI ISMAIL'], expectedPages: [25, 29] },
  { id: 15, group: 'Jawatan', question: 'Siapakah GKMP Bahasa SMK Teriang Hilir 2027?', expectedKeywords: ['MUSLIHA BINTI ALI MUSA'], expectedPages: [25, 29, 30] },
  { id: 16, group: 'Jawatan', question: 'Siapakah GKMP Sains Matematik?', expectedKeywords: ['NORALIZA BINTI MOHD ALI'], expectedPages: [25, 29, 30] },

  // 4. Tugas (5)
  { id: 17, group: 'Tugas', question: 'Apakah tugas saya sebagai GKMP Kemanusiaan?', expectedKeywords: ['HAJI MOHD ZULKHAIRI', 'GKMP KEMANUSIAAN'], expectedPages: [25, 29, 30, 39, 53, 60] },
  { id: 18, group: 'Tugas', question: 'Senaraikan tugas rasmi Jawatankuasa Pengurusan Aset Sekolah 2027', expectedKeywords: ['ASET'], expectedPages: [52] },
  { id: 19, group: 'Tugas', question: 'Apakah senarai tugas Jawatankuasa Pengurusan Kewangan?', expectedKeywords: ['KEWANGAN'], expectedPages: [36] },
  { id: 20, group: 'Tugas', question: 'Senaraikan tugas Jawatankuasa Jadual Waktu 2027', expectedKeywords: ['JADUAL WAKTU'], expectedPages: [40] },
  { id: 21, group: 'Tugas', question: 'Apakah tugas Jawatankuasa Pengurusan Sumber Manusia?', expectedKeywords: ['SUMBER MANUSIA'], expectedPages: [35] },

  // 5. Jawatankuasa (5)
  { id: 22, group: 'Jawatankuasa', question: 'Siapakah setiausaha kurikulum?', expectedKeywords: ['AZMAN BIN ZAINAL'], expectedPages: [30, 81], expectedStatus: 'Disahkan' },
  { id: 23, group: 'Jawatankuasa', question: 'Siapakah Setiausaha Hal Ehwal Murid (HEM)?', expectedKeywords: ['ROSNIZAWATI', 'NOR AZIAN'], expectedPages: [204] },
  { id: 24, group: 'Jawatankuasa', question: 'Siapakah Setiausaha Kokurikulum SMK Teriang Hilir 2027?', expectedKeywords: ['NOOR HAIZAWAR'], expectedPages: [138, 151] },
  { id: 25, group: 'Jawatankuasa', question: 'Senaraikan ahli Jawatankuasa Pengurusan Bencana Peringkat Sekolah', expectedKeywords: ['BENCANA'], expectedPages: [49] },
  { id: 26, group: 'Jawatankuasa', question: 'Siapakah ahli Jawatankuasa Aduan Sekolah?', expectedKeywords: ['ADUAN'], expectedPages: [50] },

  // 6. Takwim (5)
  { id: 27, group: 'Takwim', question: 'Bilakah Hari Kelepasan Am Deepavali Negeri Sembilan 2027?', expectedKeywords: ['28 OKTOBER 2027'], expectedPages: [20] },
  { id: 28, group: 'Takwim', question: 'Bilakah Hari Keputeraan DYMM Tuanku Yang Dipertuan Besar Negeri Sembilan 2027?', expectedKeywords: ['14 JANUARI 2027'], expectedPages: [20] },
  { id: 29, group: 'Takwim', question: 'Bilakah tarikh Hari Malaysia 2027?', expectedKeywords: ['16 SEPTEMBER 2027'], expectedPages: [20] },
  { id: 30, group: 'Takwim', question: 'Bilakah Hari Raya Aidilfitri 2027 dalam takwim sekolah?', expectedKeywords: ['10', 'MAC 2027'], expectedPages: [20] },
  { id: 31, group: 'Takwim', question: 'Bilakah tarikh Hari Kebangsaan 2027?', expectedKeywords: ['31 OGOS 2027'], expectedPages: [20] },

  // 7. Kurikulum (5)
  { id: 32, group: 'Kurikulum', question: 'Siapakah ahli Jawatankuasa Ujian Akhir Sesi Akademik (UASA)?', expectedKeywords: ['UASA'], expectedPages: [87, 99] },
  { id: 33, group: 'Kurikulum', question: 'Senaraikan ahli Jawatankuasa Pusat Sumber Sekolah', expectedKeywords: ['PUSAT SUMBER', 'ROSILAWATI'], expectedPages: [88] },
  { id: 34, group: 'Kurikulum', question: 'Apakah maklumat Jawatankuasa STEM 2027?', expectedKeywords: ['STEM'], expectedPages: [92] },
  { id: 35, group: 'Kurikulum', question: 'Siapakah terlibat dalam Jawatankuasa Professional Learning Community (PLC)?', expectedKeywords: ['PLC'], expectedPages: [91] },
  { id: 36, group: 'Kurikulum', question: 'Siapakah Ketua Panitia Pendidikan Islam?', expectedKeywords: ['NUR AISYAH', 'PENDIDIKAN ISLAM'], expectedPages: [75, 83, 84] },

  // 8. Kokurikulum (4)
  { id: 37, group: 'Kokurikulum', question: 'Siapakah Setiausaha Sukan SMK Teriang Hilir 2027?', expectedKeywords: ['MUHAMMAD IBRAHIM AZFAR'], expectedPages: [138, 166] },
  { id: 38, group: 'Kokurikulum', question: 'Siapakah ahli Jawatankuasa Pengurusan Koperasi Berhad?', expectedKeywords: ['KOPERASI', 'SITI AISHAH'], expectedPages: [138, 152] },
  { id: 39, group: 'Kokurikulum', question: 'Apakah maklumat Jawatankuasa Pengurusan Majalah Sekolah?', expectedKeywords: ['MAJALAH'], expectedPages: [153] },
  { id: 40, group: 'Kokurikulum', question: 'Siapakah Penyelaras Badan Beruniform 2027?', expectedKeywords: ['ALIMAH'], expectedPages: [138, 161] },

  // 9. HEM (4)
  { id: 41, group: 'HEM', question: 'Siapakah Ketua Lembaga Disiplin dan Sahsiah Murid?', expectedKeywords: ['KAMARUDIN', 'DISIPLIN'], expectedPages: [204, 214] },
  { id: 42, group: 'HEM', question: 'Apakah maklumat Jawatankuasa Pengoperasian SPBT?', expectedKeywords: ['SPBT', 'ALIF EZHAM'], expectedPages: [204, 226] },
  { id: 43, group: 'HEM', question: 'Siapakah Setiausaha Asrama SMK Teriang Hilir 2027?', expectedKeywords: ['NURUL AMIRAH'], expectedPages: [204, 205, 206] },
  { id: 44, group: 'HEM', question: 'Apakah maklumat Jawatankuasa Sahsiah Unggul Murid (SUMUR)?', expectedKeywords: ['SUMUR'], expectedPages: [210] },

  // 10. Pendidikan Khas (4)
  { id: 45, group: 'Pendidikan Khas', question: 'Siapakah Penyelaras PPKI SMK Teriang Hilir 2027?', expectedKeywords: ['UMMU HABIBAH'], expectedPages: [26, 244] },
  { id: 46, group: 'Pendidikan Khas', question: 'Siapakah Setiausaha Kurikulum PPKI & PPI/RPI?', expectedKeywords: ['MISMAH'], expectedPages: [244, 247] },
  { id: 47, group: 'Pendidikan Khas', question: 'Siapakah Pembantu Pengurusan Murid (PPM) PPKI?', expectedKeywords: ['NUR DALILI'], expectedPages: [244] },
  { id: 48, group: 'Pendidikan Khas', question: 'Senaraikan ahli Jawatankuasa Program Pendidikan Khas Integrasi 2027', expectedKeywords: ['UMMU HABIBAH', 'PPKI'], expectedPages: [244] },

  // 11. Dasar dan ketetapan (4) + Zero-hallucination safety (2)
  { id: 49, group: 'Dasar dan ketetapan', question: 'Apakah Dasar dan Ketetapan Pengurusan Pentadbiran 2027?', expectedKeywords: ['DASAR', 'PENTADBIRAN'], expectedPages: [63] },
  { id: 50, group: 'Dasar dan ketetapan', question: 'Apakah KPI Kurikulum SMK Teriang Hilir 2027?', expectedKeywords: ['KPI', 'KURIKULUM'], expectedPages: [79] },
  { id: 51, group: 'Dasar dan ketetapan', question: 'Apakah Dasar dan Ketetapan Unit Kurikulum 2027?', expectedKeywords: ['DASAR', 'KURIKULUM'], expectedPages: [103] },
  { id: 52, group: 'Dasar dan ketetapan', question: 'Apakah Dasar dan Ketetapan Unit Hal Ehwal Murid 2027?', expectedKeywords: ['DASAR', 'HAL EHWAL MURID'], expectedPages: [231] },
  { id: 53, group: 'Dasar dan ketetapan', question: 'Siapakah pengarah angkasa lepas sekolah Teriang Hilir tahun 2099?', expectedKeywords: ['tidak ditemui'], expectNoCitations: true, expectedStatus: 'Tidak ditemui' },
  { id: 54, group: 'Dasar dan ketetapan', question: 'Apakah maklumat mengenai Mr. X atau rekod Takwim tahun 2026?', expectedKeywords: ['Pengesahan pentadbir diperlukan'], expectedStatus: 'Perlu pengesahan' },
];

function evaluateBenchmarkCase(tc: BenchmarkCase, rag: RagAnswerResult, latencyMs: number): BenchmarkCaseResult {
  const combinedUpper = `${rag.jawapan}\n${rag.butiran}`.toUpperCase();
  const keywordsOk = tc.expectedKeywords.every((kw) => combinedUpper.includes(kw.toUpperCase()));
  const prefixOk = !tc.forbiddenPrefix || !rag.jawapan.startsWith(tc.forbiddenPrefix);
  const statusOk = !tc.expectedStatus || rag.statusMaklumat === tc.expectedStatus;
  const noCitOk = !tc.expectNoCitations || rag.citations.length === 0;

  let retrievalRecall = 1;
  let retrievalPrecision = 1;
  if (tc.expectNoCitations) {
    retrievalRecall = rag.citations.length === 0 ? 1 : 0;
    retrievalPrecision = rag.citations.length === 0 ? 1 : 0;
  } else if (tc.expectedPages && tc.expectedPages.length > 0) {
    const citedPages = rag.citations.map((c) => c.pagePdf);
    const hasExpected = citedPages.some((p) => tc.expectedPages!.includes(p));
    retrievalRecall = hasExpected ? 1 : 0;
    if (citedPages.length > 0) {
      const relevantCount = rag.citations.filter((c) => {
        if (tc.expectedPages!.includes(c.pagePdf)) return true;
        const text = `${c.section} ${c.excerpt}`.toUpperCase();
        return tc.expectedKeywords.some((kw) => text.includes(kw.toUpperCase()));
      }).length;
      retrievalPrecision = Math.round((relevantCount / citedPages.length) * 100) / 100;
    } else {
      retrievalPrecision = 0;
    }
  }

  const citationValid = tc.expectNoCitations
    ? rag.citations.length === 0
    : rag.citations.length > 0 &&
      !rag.validationGate.invalidCitationFlag &&
      rag.formattedCitations.every((fc) => fc.startsWith('[Sumber: Buku Manual Pengurusan SMK Teriang Hilir 2027'));

  const answerCorrect = keywordsOk && prefixOk && statusOk && noCitOk && citationValid;
  const unsupportedClaim = rag.validationGate.unsupportedClaimFlag;

  const failReasons: string[] = [];
  if (!keywordsOk) failReasons.push(`Kata kunci tiada: ${tc.expectedKeywords.join(', ')}`);
  if (!prefixOk) failReasons.push(`Jawapan bermula dengan awalan terlarang "${tc.forbiddenPrefix}"`);
  if (!statusOk) failReasons.push(`Status "${rag.statusMaklumat}" != "${tc.expectedStatus}"`);
  if (!noCitOk) failReasons.push(`Sitasi tidak dijangka pada soalan luar skop`);
  if (!citationValid) failReasons.push(`Sitasi tidak lengkap/tidak sah`);

  return {
    id: tc.id,
    group: tc.group,
    question: tc.question,
    intent: rag.queryType,
    answerType: rag.answerType,
    statusMaklumat: rag.statusMaklumat,
    jawapanExcerpt: rag.jawapan.slice(0, 220),
    formattedCitations: rag.formattedCitations.slice(0, 4),
    retrievalPrecision,
    retrievalRecall,
    citationValid,
    answerCorrect,
    unsupportedClaim,
    latencyMs,
    details: answerCorrect ? 'LULUS — Jawapan, sitasi dan ketepatan fakta disahkan.' : failReasons.join(' | '),
  };
}

export async function runBenchmark50Suite(): Promise<BenchmarkReport> {
  const db = getDb();
  const customCases = db
    .prepare(
      `SELECT question, intent_category, reference_answer, expected_section, expected_page_pdf
       FROM custom_benchmark_cases
       ORDER BY created_at DESC
       LIMIT 20`
    )
    .all() as Array<{
    question: string;
    intent_category: string;
    reference_answer: string;
    expected_section: string | null;
    expected_page_pdf: number | null;
  }>;

  const allCases: BenchmarkCase[] = [
    ...BENCHMARK_CASES,
    ...customCases.map((cc, idx) => {
      const words = cc.reference_answer
        .split(/\s+/)
        .map((w) => w.replace(/[^a-zA-Z0-9\u00c0-\u024f]/g, ''))
        .filter((w) => w.length >= 4)
        .slice(0, 2);
      return {
        id: BENCHMARK_CASES.length + idx + 1,
        group: 'Dasar dan ketetapan' as BenchmarkGroup,
        question: cc.question,
        expectedKeywords: words.length > 0 ? words : [cc.reference_answer.slice(0, 20)],
        expectedPages: cc.expected_page_pdf ? [cc.expected_page_pdf] : undefined,
      };
    }),
  ];

  const results: BenchmarkCaseResult[] = [];
  for (const tc of allCases) {
    const start = Date.now();
    const rag = await answerManualQuestion(tc.question, [], { bypassCache: true, skipLlm: true });
    const latencyMs = Date.now() - start;
    results.push(evaluateBenchmarkCase(tc, rag, latencyMs));
  }

  const total = results.length;
  const passed = results.filter((r) => r.answerCorrect).length;
  const avg = (arr: number[]) => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 1000) / 10 : 0);

  const retrievalPrecision = avg(results.map((r) => r.retrievalPrecision));
  const retrievalRecall = avg(results.map((r) => r.retrievalRecall));
  const citationAccuracy = avg(results.map((r) => (r.citationValid ? 1 : 0)));
  const answerCorrectness = total > 0 ? Math.round((passed / total) * 1000) / 10 : 0;
  const unsupportedClaimRate = avg(results.map((r) => (r.unsupportedClaim ? 1 : 0)));
  const avgLatencyMs = total > 0 ? Math.round(results.reduce((s, r) => s + r.latencyMs, 0) / total) : 0;

  const groupMap = new Map<string, BenchmarkCaseResult[]>();
  for (const r of results) {
    const arr = groupMap.get(r.group) || [];
    arr.push(r);
    groupMap.set(r.group, arr);
  }
  const byGroup = Array.from(groupMap.entries()).map(([group, items]) => ({
    group,
    total: items.length,
    passed: items.filter((i) => i.answerCorrect).length,
    accuracyPercent: Math.round((items.filter((i) => i.answerCorrect).length / items.length) * 1000) / 10,
    avgPrecision: avg(items.map((i) => i.retrievalPrecision)),
    avgRecall: avg(items.map((i) => i.retrievalRecall)),
  }));

  return {
    total,
    passed,
    failed: total - passed,
    metrics: {
      retrievalPrecision,
      retrievalRecall,
      citationAccuracy,
      answerCorrectness,
      unsupportedClaimRate,
      avgLatencyMs,
    },
    byGroup,
    results,
  };
}
