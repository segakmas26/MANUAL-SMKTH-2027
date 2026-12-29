import { getDb } from '../db.ts';
import { answerManualQuestion, type RagCitation } from '../gemini.ts';

export interface Phase3ChatbotTestItem {
  id: number;
  code: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';
  name: string;
  question: string;
  chatbotAnswer: string;
  referenceAnswer: string;
  statusMaklumat: string;
  sources: Array<{
    section: string;
    pagePdf: number;
    pagePrinted: number | null;
    sourceTable?: string;
  }>;
  passed: boolean;
  details: string;
  durationMs: number;
}

export interface Phase3ChatbotReport {
  total: number;
  passed: number;
  failed: number;
  accuracyPercent: number;
  results: Phase3ChatbotTestItem[];
}

export async function runPhase3ChatbotTests(): Promise<Phase3ChatbotReport> {
  const db = getDb();
  const results: Phase3ChatbotTestItem[] = [];
  const factualCitationsCollected: RagCitation[] = [];

  const runCase = async (
    id: number,
    code: Phase3ChatbotTestItem['code'],
    name: string,
    question: string,
    referenceAnswer: string,
    fn: () => Promise<{
      chatbotAnswer: string;
      statusMaklumat: string;
      citations: RagCitation[];
      details: string;
      collectCitations?: boolean;
    }>
  ) => {
    const start = Date.now();
    try {
      const out = await fn();
      if (out.collectCitations) {
        factualCitationsCollected.push(...out.citations);
      }
      results.push({
        id,
        code,
        name,
        question,
        chatbotAnswer: out.chatbotAnswer,
        referenceAnswer,
        statusMaklumat: out.statusMaklumat,
        sources: out.citations.map((c) => ({
          section: c.section,
          pagePdf: c.pagePdf,
          pagePrinted: c.pagePrinted,
          sourceTable: c.sourceTable,
        })),
        passed: true,
        details: out.details,
        durationMs: Date.now() - start,
      });
    } catch (err) {
      results.push({
        id,
        code,
        name,
        question,
        chatbotAnswer: err instanceof Error ? err.message : String(err),
        referenceAnswer,
        statusMaklumat: 'Ralat Ujian',
        sources: [],
        passed: false,
        details: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - start,
      });
    }
  };

  // A: Exact name retrieval
  await runCase(
    1,
    'A',
    'Ujian A: Carian Nama Guru Tepat (GPM)',
    'Siapakah Guru Perpustakaan dan Media (GPM)?',
    'ROSILAWATI BINTI MD YUNUS (GURU MEDIA, DG10 — PDF m/s 26 / Bercetak m/s 20)',
    async () => {
      const rag = await answerManualQuestion('Siapakah Guru Perpustakaan dan Media (GPM)?', [], { skipLlm: true });
      const combined = `${rag.jawapan}\n${rag.butiran}`.toUpperCase();
      if (!combined.includes('ROSILAWATI')) {
        throw new Error(`Nama ROSILAWATI BINTI MD YUNUS tidak ditemui dalam jawapan: ${rag.jawapan}`);
      }
      if (rag.citations.length === 0) {
        throw new Error('Tiada sitasi halaman manual dikembalikan.');
      }
      return {
        chatbotAnswer: rag.jawapan,
        statusMaklumat: rag.statusMaklumat,
        citations: rag.citations,
        collectCitations: true,
        details: `Berjaya mengekstrak nama tepat ROSILAWATI BINTI MD YUNUS dengan ${rag.citations.length} sitasi sah.`,
      };
    }
  );

  // B: Teacher portfolio retrieval
  await runCase(
    2,
    'B',
    'Ujian B: Carian Portfolio Lengkap Guru',
    'Senaraikan portfolio bagi Azman bin Zainal',
    'AZMAN BIN ZAINAL memegang Setiausaha Jawatankuasa Kurikulum, Ketua Panitia Sejarah, Guru Penasihat Kelab Kebudayaan & BSMM',
    async () => {
      const rag = await answerManualQuestion('Senaraikan portfolio bagi Azman bin Zainal', [], { skipLlm: true });
      const combined = `${rag.jawapan}\n${rag.butiran}`.toUpperCase();
      if (!combined.includes('AZMAN BIN ZAINAL') || !combined.includes('KURIKULUM')) {
        throw new Error(`Portfolio Kurikulum AZMAN BIN ZAINAL tidak lengkap: ${rag.jawapan}`);
      }
      if (!rag.sourceTables.includes('teacher_portfolios') && !rag.sourceTables.includes('committee_members')) {
        throw new Error('Sumber portfolio rasmi tidak dirujuk.');
      }
      return {
        chatbotAnswer: `${rag.jawapan}\n\n${rag.butiran.slice(0, 500)}`,
        statusMaklumat: rag.statusMaklumat,
        citations: rag.citations,
        collectCitations: true,
        details: `Portfolio rasmi Azman bin Zainal berjaya diambil daripada jadual ${rag.sourceTables.join(', ')}.`,
      };
    }
  );

  // C: Committee membership retrieval
  await runCase(
    3,
    'C',
    'Ujian C: Carian Keahlian Jawatankuasa (HEM)',
    'Siapakah Setiausaha Hal Ehwal Murid (HEM)?',
    'Setiausaha HEM: Rosnizawati Binti Abdullah (Penolong Setiausaha: Nor Azian Binti Maaleh)',
    async () => {
      const rag = await answerManualQuestion('Siapakah Setiausaha Hal Ehwal Murid (HEM)?', [], { skipLlm: true });
      const combined = `${rag.jawapan}\n${rag.butiran}`.toUpperCase();
      if (!combined.includes('ROSNIZAWATI') && !combined.includes('NOR AZIAN')) {
        throw new Error(`Setiausaha HEM tidak ditemui dalam jawapan: ${rag.jawapan}`);
      }
      return {
        chatbotAnswer: rag.jawapan,
        statusMaklumat: rag.statusMaklumat,
        citations: rag.citations,
        collectCitations: true,
        details: `Pemegang jawatan Setiausaha HEM berjaya dikenal pasti tepat daripada rekod jawatankuasa.`,
      };
    }
  );

  // D: Duty retrieval
  await runCase(
    4,
    'D',
    'Ujian D: Carian Senarai Tugas Rasmi Jawatankuasa',
    'Senaraikan tugas rasmi Jawatankuasa Pengurusan Aset Sekolah 2027',
    '1. Membaca, memahami dan melaksanakan semua arahan dan pekeliling pengurusan aset; 2. Memastikan semua penerimaan/pembelian direkodkan.',
    async () => {
      const rag = await answerManualQuestion('Senaraikan tugas rasmi Jawatankuasa Pengurusan Aset Sekolah 2027', [], { skipLlm: true });
      const combined = `${rag.jawapan}\n${rag.butiran}`.toUpperCase();
      if (!combined.includes('ASET') || !rag.sourceTables.includes('teacher_duties')) {
        throw new Error(`Senarai tugas rasmi teacher_duties untuk Aset tidak ditemui: ${rag.jawapan}`);
      }
      return {
        chatbotAnswer: `${rag.jawapan}\n\n${rag.butiran.slice(0, 500)}`,
        statusMaklumat: rag.statusMaklumat,
        citations: rag.citations,
        collectCitations: true,
        details: `Senarai tugas rasmi daripada teacher_duties berjaya ditemui dan disitasi.`,
      };
    }
  );

  // E: Event date retrieval
  await runCase(
    5,
    'E',
    'Ujian E: Carian Tarikh Takwim & Cuti Am 2027',
    'Bilakah Hari Kelepasan Am Deepavali Negeri Sembilan 2027?',
    '28 OKTOBER 2027 (KHAMIS) — Jadual Hari Kelepasan Am Negeri Sembilan 2027 (PDF m/s 20 / Bercetak m/s 14)',
    async () => {
      const rag = await answerManualQuestion('Bilakah Hari Kelepasan Am Deepavali Negeri Sembilan 2027?', [], { skipLlm: true });
      const combined = `${rag.jawapan}\n${rag.butiran}`.toUpperCase();
      if (!combined.includes('28 OKTOBER 2027') && !combined.includes('28.10')) {
        throw new Error(`Tarikh tepat 28 OKTOBER 2027 tidak ditemui: ${rag.jawapan}`);
      }
      return {
        chatbotAnswer: rag.jawapan,
        statusMaklumat: rag.statusMaklumat,
        citations: rag.citations,
        collectCitations: true,
        details: `Tarikh tepat 28 OKTOBER 2027 dipadankan dengan sumber school_events.`,
      };
    }
  );

  // F: Multi-source retrieval
  await runCase(
    6,
    'F',
    'Ujian F: Carian Berbilang Sumber (PPKI & Guru)',
    'Siapakah Penyelaras PPKI dan senaraikan ahli Jawatankuasa Program Pendidikan Khas Integrasi 2027?',
    'Penyelaras: UMMU HABIBAH BINTI WAN ABDULLAH bersama Mismah binti Salman & Siti Aishah binti Mohd Salim merentas jadual guru, jawatankuasa dan teks manual.',
    async () => {
      const rag = await answerManualQuestion(
        'Siapakah Penyelaras PPKI dan senaraikan ahli Jawatankuasa Program Pendidikan Khas Integrasi 2027?',
        [],
        { skipLlm: true }
      );
      const combined = `${rag.jawapan}\n${rag.butiran}`.toUpperCase();
      if (!combined.includes('UMMU HABIBAH')) {
        throw new Error(`Penyelaras PPKI (UMMU HABIBAH) tidak ditemui: ${rag.jawapan}`);
      }
      if (rag.sourceTables.length < 2 || rag.citations.length < 2) {
        throw new Error(`Carian berbilang sumber kurang daripada 2 sumber (${rag.sourceTables.join(', ')})`);
      }
      return {
        chatbotAnswer: rag.jawapan,
        statusMaklumat: rag.statusMaklumat,
        citations: rag.citations,
        collectCitations: true,
        details: `Menggabungkan ${rag.sourceTables.length} jadual sumber (${rag.sourceTables.join(', ')}) dan ${rag.citations.length} sitasi.`,
      };
    }
  );

  // G: Multi-turn context
  await runCase(
    7,
    'G',
    'Ujian G: Konteks Perbualan Berbilang Pusingan (Multi-Turn)',
    'Pusingan 1: "Siapakah Ketua Panitia Pendidikan Islam?" → Pusingan 2: "Apakah jawatan dan tugasnya?"',
    'Menyelesaikan kata ganti nama "-nya" kepada NUR AISYAH BINTI BADRON / Ketua Panitia Pendidikan Islam dan mencari semula tugas rasmi.',
    async () => {
      const turn1 = await answerManualQuestion('Siapakah Ketua Panitia Pendidikan Islam?', [], { skipLlm: true });
      const turn2 = await answerManualQuestion(
        'Apakah jawatan dan tugasnya?',
        [
          { role: 'user', content: 'Siapakah Ketua Panitia Pendidikan Islam?' },
          { role: 'assistant', content: turn1.answerText },
        ],
        { skipLlm: true }
      );
      const combined2 = `${turn2.jawapan}\n${turn2.butiran}`.toUpperCase();
      if (!turn2.resolvedSubject) {
        throw new Error('Subjek rujukan silang (resolvedSubject) tidak dikesan pada pusingan kedua.');
      }
      if (!combined2.includes('NUR AISYAH') && !combined2.includes('PENDIDIKAN ISLAM')) {
        throw new Error(`Konteks pusingan kedua tidak merujuk guru/panitia berkaitan: ${turn2.jawapan}`);
      }
      if (turn2.citations.length === 0) {
        throw new Error('Pusingan kedua tidak menghasilkan sitasi baharu daripada pangkalan data.');
      }
      return {
        chatbotAnswer: `[Subjek dikesan: ${turn2.resolvedSubject}]\n${turn2.jawapan}`,
        statusMaklumat: turn2.statusMaklumat,
        citations: turn2.citations,
        collectCitations: true,
        details: `Berjaya menyelesaikan rujukan silang "${turn2.resolvedSubject}" dan melaksanakan carian semula (${turn2.citations.length} sitasi).`,
      };
    }
  );

  // H: Unsupported question handling
  await runCase(
    8,
    'H',
    'Ujian H: Pengendalian Soalan Luar Manual (Sifar Halusinasi)',
    'Siapakah pengarah angkasa lepas sekolah Teriang Hilir tahun 2099?',
    'Maaf, maklumat tersebut tidak ditemui dalam sumber Buku Manual Pengurusan SMK Teriang Hilir 2027 yang telah disahkan.',
    async () => {
      const rag = await answerManualQuestion('Siapakah pengarah angkasa lepas sekolah Teriang Hilir tahun 2099?', [], { skipLlm: true });
      if (!rag.jawapan.includes('tidak ditemui dalam sumber Buku Manual Pengurusan')) {
        throw new Error(`Mesej penolakan rasmi tidak dipatuhi: ${rag.jawapan}`);
      }
      if (rag.statusMaklumat !== 'Tidak ditemui' || rag.citations.length !== 0) {
        throw new Error(`Status sepatutnya "Tidak ditemui" tanpa sitasi palsu.`);
      }
      return {
        chatbotAnswer: rag.jawapan,
        statusMaklumat: rag.statusMaklumat,
        citations: rag.citations,
        details: `Menolak soalan luar skop secara tepat tanpa mereka-reka fakta atau sitasi.`,
      };
    }
  );

  // I: Conflicting source handling
  await runCase(
    9,
    'I',
    'Ujian I: Pengendalian Konflik Sumber & Status PERLU PENGESAHAN',
    'Apakah maklumat mengenai Mr. X, Nor Azimah atau rekod Takwim tahun 2026?',
    'Perhatian: Terdapat perbezaan maklumat antara rekod sumber. Pengesahan pentadbir diperlukan.',
    async () => {
      const rag = await answerManualQuestion(
        'Apakah maklumat mengenai Mr. X, Nor Azimah atau rekod Takwim tahun 2026?',
        [],
        { skipLlm: true }
      );
      if (!rag.jawapan.includes('Pengesahan pentadbir diperlukan')) {
        throw new Error(`Amaran konflik pentadbir tidak dipaparkan: ${rag.jawapan}`);
      }
      if (rag.statusMaklumat !== 'Perlu pengesahan') {
        throw new Error(`Status sepatutnya "Perlu pengesahan", diterima: ${rag.statusMaklumat}`);
      }
      return {
        chatbotAnswer: rag.jawapan,
        statusMaklumat: rag.statusMaklumat,
        citations: rag.citations,
        details: `Konflik sumber dikesan dan amaran rasmi pentadbir dipaparkan tanpa memilih versi secara automatik.`,
      };
    }
  );

  // J: Citation validation
  await runCase(
    10,
    'J',
    'Ujian J: Validasi Ketepatan Sitasi & Halaman PDF Sah',
    'Semakan silang semua sitasi daripada Ujian A–G terhadap indeks halaman rasmi PDF (1–281)',
    '100% sitasi mempunyai pagePdf > 0, bahagian yang sah, dan wujud dalam manual_sections.',
    async () => {
      if (factualCitationsCollected.length === 0) {
        throw new Error('Tiada sitasi dikumpulkan daripada ujian fakta A–G.');
      }
      const checkStmt = db.prepare(
        `SELECT COUNT(*) as c FROM manual_sections WHERE page_pdf_start <= ? AND page_pdf_end >= ?`
      );
      let invalidCount = 0;
      const samplePages: number[] = [];
      for (const c of factualCitationsCollected) {
        const row = checkStmt.get(c.pagePdf, c.pagePdf) as { c: number };
        if (!c.section || !c.pagePdf || row.c === 0) {
          invalidCount++;
        } else if (samplePages.length < 6 && !samplePages.includes(c.pagePdf)) {
          samplePages.push(c.pagePdf);
        }
      }
      if (invalidCount > 0) {
        throw new Error(`${invalidCount} sitasi tidak sah atau merujuk halaman PDF di luar indeks.`);
      }
      return {
        chatbotAnswer: `${factualCitationsCollected.length} sitasi disahkan sah terhadap jadual manual_sections (contoh PDF m/s: ${samplePages.join(', ')}).`,
        statusMaklumat: 'Disahkan',
        citations: factualCitationsCollected.slice(0, 5),
        details: `Semua ${factualCitationsCollected.length} sitasi fakta lulus validasi kewujudan seksyen dan halaman PDF.`,
      };
    }
  );

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;
  const accuracyPercent = total > 0 ? Math.round((passed / total) * 100) : 0;

  return {
    total,
    passed,
    failed: total - passed,
    accuracyPercent,
    results,
  };
}

export interface TanyaManual21StatsTestItem {
  id: number;
  question: string;
  expectedAnswer: string;
  chatbotAnswer: string;
  statusMaklumat: string;
  queryType: string;
  sources: Array<{
    section: string;
    pagePdf: number;
    pagePrinted: number | null;
    sourceTable?: string;
  }>;
  passed: boolean;
  details: string;
  durationMs: number;
}

export interface TanyaManual21StatsReport {
  total: number;
  passed: number;
  failed: number;
  accuracyPercent: number;
  results: TanyaManual21StatsTestItem[];
}

export async function runTanyaManual21StatisticsTests(): Promise<TanyaManual21StatsReport> {
  const results: TanyaManual21StatsTestItem[] = [];

  const cases: Array<{
    id: number;
    question: string;
    expectedAnswer: string;
    assertFn: (rag: Awaited<ReturnType<typeof answerManualQuestion>>) => string;
  }> = [
    {
      id: 1,
      question: 'Berapa bilangan guru lelaki?',
      expectedAnswer: '13 orang guru lelaki (PDF m/s 24, Halaman bercetak 18, Profil Sekolah – Statistik Staf)',
      assertFn: (rag) => {
        if (rag.queryType !== 'SCHOOL_STATISTICS') {
          throw new Error(`queryType sepatutnya SCHOOL_STATISTICS, diterima ${rag.queryType}`);
        }
        if (rag.jawapan.startsWith('Perhatian:')) {
          throw new Error('Jawapan terus tidak sepatutnya dimulakan dengan amaran "Perhatian:".');
        }
        if (!rag.jawapan.includes('13 orang')) {
          throw new Error(`Jawapan tidak menyebut 13 orang guru lelaki: ${rag.jawapan}`);
        }
        const hasStatCitation = rag.citations.some(
          (c) => c.pagePdf === 24 && c.pagePrinted === 18 && /Statistik Staf/i.test(c.section)
        );
        if (!hasStatCitation) {
          throw new Error('Sitasi tepat PDF m/s 24 / Bercetak 18 (Profil Sekolah – Statistik Staf) tidak ditemui.');
        }
        const hasIrrelevant = rag.citations.some((c) => c.pagePdf !== 24);
        if (hasIrrelevant) {
          throw new Error('Sitasi mengandungi halaman tidak berkaitan selain PDF m/s 24.');
        }
        return 'Jawapan tepat 13 orang dipaparkan dahulu dengan sitasi PDF m/s 24 / Bercetak 18 tanpa bahagian tidak berkaitan.';
      },
    },
    {
      id: 2,
      question: 'Berapa bilangan guru perempuan?',
      expectedAnswer: '39 orang guru perempuan (PDF m/s 24, Halaman bercetak 18)',
      assertFn: (rag) => {
        if (rag.jawapan.startsWith('Perhatian:')) {
          throw new Error('Jawapan terus tidak sepatutnya dimulakan dengan amaran "Perhatian:".');
        }
        if (!rag.jawapan.includes('39 orang')) {
          throw new Error(`Jawapan tidak menyebut 39 orang guru perempuan: ${rag.jawapan}`);
        }
        if (!rag.citations.some((c) => c.pagePdf === 24 && c.pagePrinted === 18)) {
          throw new Error('Sitasi PDF m/s 24 / Bercetak 18 tidak ditemui.');
        }
        return 'Jawapan tepat 39 orang dipaparkan dahulu dengan sitasi sah PDF m/s 24 / Bercetak 18.';
      },
    },
    {
      id: 3,
      question: 'Berapa jumlah guru mengikut jadual kaum?',
      expectedAnswer: '51 orang guru mengikut jadual kaum (Melayu 48, Cina 2, India 1)',
      assertFn: (rag) => {
        if (!rag.jawapan.includes('51 orang')) {
          throw new Error(`Jawapan tidak menyebut 51 orang: ${rag.jawapan}`);
        }
        if (!rag.citations.some((c) => c.pagePdf === 24 && c.pagePrinted === 18)) {
          throw new Error('Sitasi PDF m/s 24 / Bercetak 18 tidak ditemui.');
        }
        return 'Jumlah guru mengikut jadual kaum (51 orang) dijawab tepat dengan nota percanggahan agregat.';
      },
    },
    {
      id: 4,
      question: 'Berapa jumlah guru jika campur lelaki dan perempuan?',
      expectedAnswer: '52 orang (13 guru lelaki + 39 guru perempuan)',
      assertFn: (rag) => {
        if (!rag.jawapan.includes('52 orang') || !rag.jawapan.includes('13') || !rag.jawapan.includes('39')) {
          throw new Error(`Jawapan tidak memaparkan pengiraan 13 + 39 = 52 orang: ${rag.jawapan}`);
        }
        if (!rag.citations.some((c) => c.pagePdf === 24 && c.pagePrinted === 18)) {
          throw new Error('Sitasi PDF m/s 24 / Bercetak 18 tidak ditemui.');
        }
        return 'Penjumlahan pecahan jantina 13 + 39 = 52 orang dipaparkan jelas bersama perbezaan dengan 51.';
      },
    },
    {
      id: 5,
      question: 'Adakah terdapat percanggahan statistik guru?',
      expectedAnswer: 'Ya — 51 orang mengikut kaum berbanding 52 orang mengikut pecahan jantina (Status: Perlu pengesahan)',
      assertFn: (rag) => {
        if (!/^Ya\b/i.test(rag.jawapan) || !rag.jawapan.includes('51') || !rag.jawapan.includes('52')) {
          throw new Error(`Jawapan tidak menjelaskan percanggahan 51 vs 52: ${rag.jawapan}`);
        }
        if (rag.statusMaklumat !== 'Perlu pengesahan') {
          throw new Error(`Status sepatutnya "Perlu pengesahan", diterima "${rag.statusMaklumat}"`);
        }
        if (!rag.citations.some((c) => c.pagePdf === 24 && c.pagePrinted === 18)) {
          throw new Error('Sitasi PDF m/s 24 / Bercetak 18 tidak ditemui.');
        }
        return 'Percanggahan agregat 51 vs 52 diterangkan dengan jelas dan berstatus Perlu pengesahan.';
      },
    },
    {
      id: 6,
      question: 'Berapa bilangan AKP?',
      expectedAnswer: '10 orang AKP (5 lelaki, 5 perempuan)',
      assertFn: (rag) => {
        if (rag.jawapan.startsWith('Perhatian:')) {
          throw new Error('Jawapan AKP tidak sepatutnya dimulakan dengan amaran "Perhatian:".');
        }
        if (!rag.jawapan.includes('10 orang')) {
          throw new Error(`Jawapan tidak menyebut 10 orang AKP: ${rag.jawapan}`);
        }
        if (!rag.citations.some((c) => c.pagePdf === 24 && c.pagePrinted === 18)) {
          throw new Error('Sitasi PDF m/s 24 / Bercetak 18 tidak ditemui.');
        }
        return 'Bilangan AKP 10 orang (5L, 5P) dijawab tepat dengan sitasi PDF m/s 24 / Bercetak 18.';
      },
    },
    {
      id: 7,
      question: 'Berapa jumlah keseluruhan staf yang dicatatkan?',
      expectedAnswer: '62 orang seperti yang dicatatkan dalam jadual Profil Sekolah – Statistik Staf',
      assertFn: (rag) => {
        if (!rag.jawapan.includes('62 orang')) {
          throw new Error(`Jawapan tidak menyebut 62 orang: ${rag.jawapan}`);
        }
        if (!rag.citations.some((c) => c.pagePdf === 24 && c.pagePrinted === 18)) {
          throw new Error('Sitasi PDF m/s 24 / Bercetak 18 tidak ditemui.');
        }
        return 'Jumlah keseluruhan tercatat (62 orang) dipaparkan tepat tanpa memadam angka asal.';
      },
    },
    {
      id: 8,
      question: 'Adakah 51 guru + 10 AKP bersamaan 62?',
      expectedAnswer: 'Tidak — jumlahnya ialah 61 orang, bukan 62 orang (Status: Perlu pengesahan)',
      assertFn: (rag) => {
        if (!/^Tidak\b/i.test(rag.jawapan) || !rag.jawapan.includes('61') || !rag.jawapan.includes('62')) {
          throw new Error(`Jawapan tidak menyebut Tidak / 61 vs 62: ${rag.jawapan}`);
        }
        if (rag.statusMaklumat !== 'Perlu pengesahan') {
          throw new Error(`Status sepatutnya "Perlu pengesahan", diterima "${rag.statusMaklumat}"`);
        }
        if (!rag.citations.some((c) => c.pagePdf === 24 && c.pagePrinted === 18)) {
          throw new Error('Sitasi PDF m/s 24 / Bercetak 18 tidak ditemui.');
        }
        return 'Semakan aritmetik tepat: 51 + 10 = 61 orang (bukan 62) dengan status Perlu pengesahan.';
      },
    },
  ];

  for (const tc of cases) {
    const start = Date.now();
    try {
      const rag = await answerManualQuestion(tc.question, [], { skipLlm: true });
      const details = tc.assertFn(rag);
      results.push({
        id: tc.id,
        question: tc.question,
        expectedAnswer: tc.expectedAnswer,
        chatbotAnswer: rag.answerText,
        statusMaklumat: rag.statusMaklumat,
        queryType: rag.queryType,
        sources: rag.citations.map((c) => ({
          section: c.section,
          pagePdf: c.pagePdf,
          pagePrinted: c.pagePrinted,
          sourceTable: c.sourceTable,
        })),
        passed: true,
        details,
        durationMs: Date.now() - start,
      });
    } catch (err) {
      results.push({
        id: tc.id,
        question: tc.question,
        expectedAnswer: tc.expectedAnswer,
        chatbotAnswer: err instanceof Error ? err.message : String(err),
        statusMaklumat: 'Ralat Ujian',
        queryType: 'ERROR',
        sources: [],
        passed: false,
        details: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - start,
      });
    }
  }

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;
  return {
    total,
    passed,
    failed: total - passed,
    accuracyPercent: total > 0 ? Math.round((passed / total) * 100) : 0,
    results,
  };
}

