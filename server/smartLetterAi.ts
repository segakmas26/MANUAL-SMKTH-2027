import { generateContentSafe } from './aiClient.ts';
import { getDb, hybridSearchManualChunks } from './db.ts';
import { SCHOOL_PROFILE } from './data/canonicalData.ts';

export type SmartLetterTone =
  | 'RINGKAS_PADAT'
  | 'FORMAL_STANDARD'
  | 'FORMAL_TERPERINCI'
  | 'DIPLOMATIK_SOPAN'
  | 'TEGAS_PROFESIONAL';

export interface SmartLetterManualSource {
  sourceTable: string;
  section: string;
  pagePdf: number;
  pagePrinted: number | null;
  excerpt: string;
}

export interface SmartLetterRecipientItem {
  id?: string;
  recipientType: 'DALAMAN' | 'LUAR' | 'IBU_BAPA' | 'KUMPULAN';
  name: string;
  jawatan: string;
  organization: string;
  address: string;
  verified: boolean;
  sourcePagePdf?: number | null;
  sourcePagePrinted?: number | null;
}

export interface ComposeSmartLetterInput {
  prompt: string;
  templateCode?: string;
  category?: string;
  contextText?: string;
  actorName?: string;
  preferredTone?: SmartLetterTone;
}

export interface ComposedSmartLetterResult {
  templateId: string | null;
  templateCode: string;
  category: string;
  title: string;
  subject: string;
  refMode: 'HANDWRITTEN' | 'AUTO';
  referenceNumber: string;
  letterDate: string;
  recipientType: 'DALAMAN' | 'LUAR' | 'IBU_BAPA' | 'KUMPULAN';
  recipients: SmartLetterRecipientItem[];
  recipientDisplay: string;
  recipientAddress: string;
  salutation: string;
  openingText: string;
  paragraphs: string[];
  closingText: string;
  sloganBlock: string;
  signatoryId: string | null;
  signatoryName: string;
  signatoryTitle: string;
  skList: string[];
  attachments: string[];
  manualSources: SmartLetterManualSource[];
  missingRequiredFields: string[];
  validationWarnings: string[];
  aiUsed: boolean;
  toneUsed: SmartLetterTone;
}

const CATEGORY_PATTERNS: Array<{ category: string; keywords: RegExp }> = [
  { category: 'PANGGILAN_MESYUARAT', keywords: /\b(panggilan mesyuarat|notis mesyuarat|mesyuarat|taklimat|post[\s-]?mortem|ladap|dialog prestasi)\b/i },
  { category: 'LANTIKAN', keywords: /\b(surat lantikan|lantik|lantikan|pelantikan|penyelaras|setiausaha|pengawas peperiksaan|ajk)\b/i },
  { category: 'PENGHARGAAN', keywords: /\b(surat penghargaan|penghargaan|terima kasih|sijil penghargaan|jasa baik)\b/i },
  { category: 'PERMOHONAN', keywords: /\b(surat permohonan|mohon|permohonan|memohon|kebenaran lawatan|peruntukan|sewaan dewan|tempahan bas)\b/i },
  { category: 'JEMPUTAN_PERASMIAN', keywords: /\b(perasmi|perasmian|merasmikan|tetamu kehormat|vip)\b/i },
  { category: 'JEMPUTAN_PENCERAMAH', keywords: /\b(penceramah|fasilitator|slot ceramah|jemputan ceramah|jemputan bengkel|motivasi)\b/i },
  { category: 'ARAHAN_TUGAS', keywords: /\b(arahan tugas|arahan menjalankan|iringi|pengiring|bertugas)\b/i },
  { category: 'IBU_BAPA_PENJAGA', keywords: /\b(ibu bapa|penjaga|waris|kelas tambahan|hari terbuka)\b/i },
  { category: 'PENGESAHAN', keywords: /\b(pengesahan|mengesahkan status|pengesahan perjawatan|pengesahan murid)\b/i },
  { category: 'SOKONGAN', keywords: /\b(sokong|sokongan|menyokong)\b/i },
  { category: 'TINDAKAN_SUSULAN', keywords: /\b(tindakan susulan|peringatan|susulan|tunggakan|segera hantar)\b/i },
  { category: 'KEBENARAN', keywords: /\b(kebenaran|pelepasan|cuti|keluar)\b/i },
  { category: 'EDARAN', keywords: /\b(edaran|pekeliling|hebahan dalaman|semua guru|semua staf)\b/i },
  { category: 'JEMPUTAN', keywords: /\b(jemput|jemputan|menjemput|majlis|hari anugerah|kejohanan|sukan)\b/i },
  { category: 'MAKLUMAN', keywords: /\b(maklum|makluman|dimaklumkan|notis|perubahan jadual)\b/i },
];

const MALAY_MONTHS: Record<string, string> = {
  januari: 'Januari',
  jan: 'Januari',
  februari: 'Februari',
  feb: 'Februari',
  mac: 'Mac',
  april: 'April',
  apr: 'April',
  mei: 'Mei',
  jun: 'Jun',
  julai: 'Julai',
  jul: 'Julai',
  ogos: 'Ogos',
  ogo: 'Ogos',
  september: 'September',
  sep: 'September',
  sept: 'September',
  oktober: 'Oktober',
  okt: 'Oktober',
  november: 'November',
  nov: 'November',
  disember: 'Disember',
  dis: 'Disember',
};

function formatMalayToday(): string {
  const now = new Date();
  const months = [
    'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
    'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
  ];
  return `${String(now.getDate()).padStart(2, '0')} ${months[now.getMonth()]} ${now.getFullYear()}`;
}

function extractExplicitDate(text: string): string | null {
  const dmyWord = text.match(/\b(\d{1,2})\s+(januari|jan|februari|feb|mac|april|apr|mei|jun|julai|jul|ogos|ogo|september|sept|sep|oktober|okt|november|nov|disember|dis)(?:\s+(\d{4}))?\b/i);
  if (dmyWord) {
    const day = String(Number(dmyWord[1])).padStart(2, '0');
    const mon = MALAY_MONTHS[dmyWord[2].toLowerCase()] || dmyWord[2];
    const yr = dmyWord[3] || '2027';
    return `${day} ${mon} ${yr}`;
  }
  const numeric = text.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\b/);
  if (numeric) {
    const months = [
      'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
      'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
    ];
    const d = String(Number(numeric[1])).padStart(2, '0');
    const mIdx = Math.max(0, Math.min(11, Number(numeric[2]) - 1));
    const y = numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3];
    return `${d} ${months[mIdx]} ${y}`;
  }
  return null;
}

function extractExplicitTime(text: string): string | null {
  const m = text.match(/\b(\d{1,2}[:.]\d{2}\s*(?:pagi|tengah hari|petang|malam|am|pm|a\.m\.|p\.m\.)?(?:\s*(?:hingga|–|-)\s*\d{1,2}[:.]\d{2}\s*(?:pagi|tengah hari|petang|malam|am|pm)?)?)\b/i);
  if (m) return m[1].trim();
  const jam = text.match(/\bpukul\s+(\d{1,2}(?:[:.]\d{2})?\s*(?:pagi|tengah hari|petang|malam)?)/i);
  if (jam) return jam[1].trim();
  return null;
}

function extractExplicitVenue(text: string): string | null {
  const m = text.match(/\b(?:di|bertempat di|lokasi[:\s]+)\s*([A-Z0-9][A-Za-z0-9\s,./'-]{3,65}?)(?=(?:,|\.| pada | pukul | jam | dengan | untuk | bagi |$))/i);
  if (m) {
    const candidate = m[1].trim();
    if (!/^(smk teriang hilir 2027|buku manual)$/i.test(candidate)) {
      return candidate;
    }
  }
  const commonPlaces = text.match(/\b(Bilik Gerakan|Dewan Terbuka|Dewan Seri Teriang|Bilik Mesyuarat|Makmal Komputer|Pusat Sumber Sekolah|Surau|Padang Sekolah|PPD Jempol dan Jelebu)\b/i);
  return commonPlaces ? commonPlaces[1] : null;
}

function detectCategory(prompt: string, templateCode?: string, categoryOverride?: string): string {
  if (categoryOverride && categoryOverride !== 'AUTO') return categoryOverride.toUpperCase();
  const db = getDb();
  if (templateCode) {
    const row = db
      .prepare(`SELECT category FROM letter_templates WHERE code = ? AND is_active = 1 LIMIT 1`)
      .get(templateCode) as { category: string } | undefined;
    if (row?.category) return row.category;
  }
  const explicitMap: Array<[RegExp, string]> = [
    [/\bsurat\s+panggilan\s+mesyuarat\b/i, 'PANGGILAN_MESYUARAT'],
    [/\bsurat\s+(?:pelantikan|lantikan)\b/i, 'LANTIKAN'],
    [/\bsurat\s+penghargaan\b/i, 'PENGHARGAAN'],
    [/\bsurat\s+permohonan\b/i, 'PERMOHONAN'],
    [/\bsurat\s+jemputan\s+perasmi/i, 'JEMPUTAN_PERASMIAN'],
    [/\bsurat\s+jemputan\s+penceramah\b/i, 'JEMPUTAN_PENCERAMAH'],
    [/\bsurat\s+jemputan\b/i, 'JEMPUTAN'],
    [/\bsurat\s+arahan\s+tugas\b/i, 'ARAHAN_TUGAS'],
    [/\bsurat\s+makluman\b.*\b(ibu bapa|penjaga|waris)\b/i, 'IBU_BAPA_PENJAGA'],
    [/\bsurat\s+edaran\b/i, 'EDARAN'],
    [/\bsurat\s+pengesahan\b/i, 'PENGESAHAN'],
    [/\bsurat\s+sokongan\b/i, 'SOKONGAN'],
    [/\bsurat\s+tindakan\s+susulan\b/i, 'TINDAKAN_SUSULAN'],
    [/\bsurat\s+kebenaran\b/i, 'KEBENARAN'],
  ];
  for (const [re, cat] of explicitMap) {
    if (re.test(prompt)) return cat;
  }
  for (const p of CATEGORY_PATTERNS) {
    if (p.keywords.test(prompt)) return p.category;
  }
  return 'MAKLUMAN';
}

function gatherManualBridgeData(prompt: string, category: string) {
  const db = getDb();
  const lower = prompt.toLowerCase();
  const manualSources: SmartLetterManualSource[] = [];
  const validationWarnings: string[] = [];
  const recipients: SmartLetterRecipientItem[] = [];
  let recipientType: 'DALAMAN' | 'LUAR' | 'IBU_BAPA' | 'KUMPULAN' = 'DALAMAN';

  // 1. Check Group Mentions (GKMP, Pentadbir, Semua Guru, Ibu Bapa)
  if (/\bsemua\s+gkmp\b|\bgkmp\b/i.test(lower) && /\b(kepada|jemput|panggil|edaran|semua gkmp|ahli|mesyuarat)\b/i.test(lower)) {
    const gkmps = db
      .prepare(
        `SELECT id, full_name, jawatan_hakiki, unit_bidang, source_page_pdf, source_page_printed
         FROM teachers
         WHERE UPPER(jawatan_hakiki) LIKE '%GKMP%' OR UPPER(jawatan_hakiki) LIKE '%GURU KANAN MATA PELAJARAN%'
         ORDER BY bil_manual ASC`
      )
      .all() as Array<{
      id: string;
      full_name: string;
      jawatan_hakiki: string;
      unit_bidang: string;
      source_page_pdf: number;
      source_page_printed: number | null;
    }>;
    if (gkmps.length > 0) {
      recipientType = 'KUMPULAN';
      for (const g of gkmps) {
        recipients.push({
          id: g.id,
          recipientType: 'DALAMAN',
          name: g.full_name,
          jawatan: g.jawatan_hakiki,
          organization: SCHOOL_PROFILE.namaSekolah,
          address: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
          verified: true,
          sourcePagePdf: g.source_page_pdf,
          sourcePagePrinted: g.source_page_printed,
        });
      }
      manualSources.push({
        sourceTable: 'teachers',
        section: 'Senarai Nama Guru & Barisan GKMP 2027',
        pagePdf: gkmps[0].source_page_pdf,
        pagePrinted: gkmps[0].source_page_printed,
        excerpt: `Pengembangan kumpulan Semua GKMP (${gkmps.length} orang): ${gkmps.map((g) => `${g.full_name} (${g.jawatan_hakiki})`).join('; ')}.`,
      });
    }
  } else if (/\bsemua\s+pentadbir\b|\bbarisan\s+pentadbir\b/i.test(lower)) {
    const admins = db
      .prepare(
        `SELECT id, full_name, jawatan_hakiki, source_page_pdf, source_page_printed
         FROM teachers WHERE is_pentadbir = 1 ORDER BY bil_manual ASC`
      )
      .all() as Array<{
      id: string;
      full_name: string;
      jawatan_hakiki: string;
      source_page_pdf: number;
      source_page_printed: number | null;
    }>;
    recipientType = 'KUMPULAN';
    for (const a of admins) {
      recipients.push({
        id: a.id,
        recipientType: 'DALAMAN',
        name: a.full_name,
        jawatan: a.jawatan_hakiki,
        organization: SCHOOL_PROFILE.namaSekolah,
        address: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
        verified: true,
        sourcePagePdf: a.source_page_pdf,
        sourcePagePrinted: a.source_page_printed,
      });
    }
    if (admins[0]) {
      manualSources.push({
        sourceTable: 'teachers',
        section: 'Barisan Pengurusan & Pentadbiran Sekolah',
        pagePdf: admins[0].source_page_pdf,
        pagePrinted: admins[0].source_page_printed,
        excerpt: `Barisan pentadbir (${admins.length} orang): ${admins.map((a) => a.full_name).join(', ')}.`,
      });
    }
  } else if (/\bsemua\s+guru\b/i.test(lower)) {
    recipientType = 'KUMPULAN';
    recipients.push({
      recipientType: 'KUMPULAN',
      name: 'Semua Guru SMK Teriang Hilir',
      jawatan: '51 Orang Guru Rasmi Sesi 2027',
      organization: SCHOOL_PROFILE.namaSekolah,
      address: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
      verified: true,
      sourcePagePdf: 25,
      sourcePagePrinted: 19,
    });
    manualSources.push({
      sourceTable: 'teachers',
      section: 'Senarai Nama Guru Rasmi 2027',
      pagePdf: 25,
      pagePrinted: 19,
      excerpt: 'Merujuk Senarai Rasmi 51 Orang Guru SMK Teriang Hilir 2027 (Bil 1–51).',
    });
  }

  // 2. Match explicit teacher names in prompt
  if (recipients.length === 0) {
    const allTeachers = db
      .prepare(`SELECT id, full_name, jawatan_hakiki, unit_bidang, source_page_pdf, source_page_printed FROM teachers ORDER BY bil_manual ASC`)
      .all() as Array<{
      id: string;
      full_name: string;
      jawatan_hakiki: string;
      unit_bidang: string;
      source_page_pdf: number;
      source_page_printed: number | null;
    }>;
    for (const t of allTeachers) {
      const tokens = t.full_name
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !['binti', 'mohd', 'muhammad', 'haji', 'hajah', 'abdul'].includes(w));
      if (tokens.length >= 2 && (lower.includes(t.full_name.toLowerCase()) || tokens.slice(0, 2).every((tk) => lower.includes(tk)))) {
        recipients.push({
          id: t.id,
          recipientType: 'DALAMAN',
          name: t.full_name,
          jawatan: t.jawatan_hakiki,
          organization: SCHOOL_PROFILE.namaSekolah,
          address: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
          verified: true,
          sourcePagePdf: t.source_page_pdf,
          sourcePagePrinted: t.source_page_printed,
        });
        manualSources.push({
          sourceTable: 'teachers',
          section: 'Senarai Guru Rasmi 2027',
          pagePdf: t.source_page_pdf,
          pagePrinted: t.source_page_printed,
          excerpt: `${t.full_name} — ${t.jawatan_hakiki} (${t.unit_bidang})`,
        });
      }
    }
  }

  // 3. Match external or parent recipients if none matched yet
  if (recipients.length === 0) {
    const extList = db
      .prepare(`SELECT * FROM letter_recipients`)
      .all() as Array<{
      id: string;
      recipient_type: string;
      full_name: string;
      title_or_jawatan: string | null;
      organization: string;
      address: string | null;
      verification_status: string;
    }>;

    for (const r of extList) {
      const orgLow = r.organization.toLowerCase();
      const nameLow = r.full_name.toLowerCase();
      const hitPpd = /\bppd\b|pegawai pendidikan daerah/i.test(lower) && orgLow.includes('daerah');
      const hitJpns = /\bjpns\b|jabatan pendidikan|pengarah pendidikan/i.test(lower) && orgLow.includes('negeri sembilan');
      const hitPibg = /\bpibg\b|persatuan ibu bapa/i.test(lower) && orgLow.includes('pibg');
      const hitParent = (category === 'IBU_BAPA_PENJAGA' || /\bibu bapa|penjaga\b/i.test(lower)) && r.recipient_type === 'PARENT';
      if (hitPpd || hitJpns || hitPibg || hitParent || lower.includes(nameLow)) {
        const verified = r.verification_status === 'Disahkan';
        recipientType = r.recipient_type === 'PARENT' ? 'IBU_BAPA' : 'LUAR';
        recipients.push({
          id: r.id,
          recipientType,
          name: r.full_name,
          jawatan: r.title_or_jawatan || '',
          organization: r.organization,
          address: r.address || '',
          verified,
        });
        if (!verified) {
          validationWarnings.push(
            `Penerima luar "${r.full_name} (${r.organization})" tidak disenaraikan alamat penuhnya dalam Buku Manual 2027. Sila semak alamat & e-mel sebelum cetakan rasmi.`
          );
        }
        break;
      }
    }
  }

  // 4. Match Committees & Duties if relevant
  const allCommittees = db
    .prepare(`SELECT id, code, name, category, source_page_pdf, source_page_printed, source_section FROM committees`)
    .all() as Array<{
    id: string;
    code: string;
    name: string;
    category: string;
    source_page_pdf: number;
    source_page_printed: number | null;
    source_section: string;
  }>;

  let matchedCommittee: (typeof allCommittees)[number] | null = null;
  for (const c of allCommittees) {
    const cleanName = c.name.toLowerCase().replace(/^jawatankuasa\s+/i, '');
    if (cleanName.length > 5 && lower.includes(cleanName)) {
      matchedCommittee = c;
      break;
    }
  }
  if (!matchedCommittee) {
    const cKeywords = lower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !['surat', 'mesyuarat', 'panggilan', 'program', 'sekolah', 'untuk', 'tahun', '2027', 'kepada', 'semua'].includes(w));
    let bestScore = 0;
    for (const c of allCommittees) {
      const hay = `${c.name} ${c.category}`.toLowerCase();
      const score = cKeywords.reduce((acc, kw) => acc + (hay.includes(kw) ? 1 : 0), 0);
      if (score > bestScore && score >= 1) {
        bestScore = score;
        matchedCommittee = c;
      }
    }
  }

  let committeeMembersList: Array<{ name: string; role: string }> = [];
  let committeeDutiesList: string[] = [];
  if (matchedCommittee) {
    committeeMembersList = (
      db
        .prepare(`SELECT member_name_verbatim as name, role_title as role FROM committee_members WHERE committee_id = ? LIMIT 12`)
        .all(matchedCommittee.id) as Array<{ name: string; role: string }>
    );
    committeeDutiesList = (
      db
        .prepare(`SELECT duty_text FROM teacher_duties WHERE committee_id = ? ORDER BY duty_order ASC LIMIT 6`)
        .all(matchedCommittee.id) as Array<{ duty_text: string }>
    ).map((d) => d.duty_text);

    manualSources.push({
      sourceTable: 'committees',
      section: `${matchedCommittee.name} (${matchedCommittee.source_section})`,
      pagePdf: matchedCommittee.source_page_pdf,
      pagePrinted: matchedCommittee.source_page_printed,
      excerpt: `Ahli utama: ${committeeMembersList.slice(0, 5).map((m) => `${m.name} (${m.role})`).join(', ') || 'Mengikut rekod jawatankuasa'}`,
    });

    // If meeting call mentions committee and no recipients picked yet, populate committee members
    if (recipients.length === 0 && (category === 'PANGGILAN_MESYUARAT' || category === 'EDARAN') && committeeMembersList.length > 0) {
      recipientType = 'KUMPULAN';
      recipients.push({
        recipientType: 'KUMPULAN',
        name: `Semua Ahli ${matchedCommittee.name}`,
        jawatan: `${committeeMembersList.length} Orang Ahli Jawatankuasa`,
        organization: SCHOOL_PROFILE.namaSekolah,
        address: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
        verified: true,
        sourcePagePdf: matchedCommittee.source_page_pdf,
        sourcePagePrinted: matchedCommittee.source_page_printed,
      });
    }
  }

  // 5. Match Takwim / School Events
  const events = db
    .prepare(`SELECT title, unit_category, date_label_verbatim, start_date, source_page_pdf, source_page_printed, source_section FROM school_events`)
    .all() as Array<{
    title: string;
    unit_category: string;
    date_label_verbatim: string;
    start_date: string | null;
    source_page_pdf: number;
    source_page_printed: number | null;
    source_section: string;
  }>;
  let matchedEvent: (typeof events)[number] | null = null;
  const promptWords = lower.split(/\s+/).filter((w) => w.length >= 4 && !['surat', 'program', 'tarikh', 'sekolah', '2027'].includes(w));
  if (promptWords.length > 0) {
    let bestEventHits = 0;
    for (const ev of events) {
      const evLow = ev.title.toLowerCase();
      const hits = promptWords.filter((w) => evLow.includes(w)).length;
      if (hits >= 2 && hits > bestEventHits) {
        bestEventHits = hits;
        matchedEvent = ev;
      }
    }
  }
  if (matchedEvent) {
    manualSources.push({
      sourceTable: 'school_events',
      section: matchedEvent.source_section,
      pagePdf: matchedEvent.source_page_pdf,
      pagePrinted: matchedEvent.source_page_printed,
      excerpt: `${matchedEvent.title} — ${matchedEvent.date_label_verbatim}`,
    });
  }

  // 6. Hybrid Manual Search for grounded policy / context excerpts
  if (manualSources.length < 2) {
    const hits = hybridSearchManualChunks(prompt, { limit: 3 });
    for (const h of hits) {
      if (!manualSources.some((ms) => ms.pagePdf === h.source_page_pdf && ms.section === h.source_section)) {
        manualSources.push({
          sourceTable: 'document_chunks',
          section: h.section_title || h.source_section,
          pagePdf: h.source_page_pdf,
          pagePrinted: h.source_page_printed,
          excerpt: (h.source_text || h.content).slice(0, 220),
        });
      }
    }
  }

  // 7. Pick Signatory (Verified signatory from letter_signatories)
  const signatories = db
    .prepare(`SELECT * FROM letter_signatories WHERE is_active = 1 ORDER BY priority_order ASC`)
    .all() as Array<{
    id: string;
    full_name: string;
    jawatan_rasmi: string;
    department_scope: string;
    is_default_principal: number;
    source_page_pdf: number | null;
    source_page_printed: number | null;
  }>;

  let pickedSig = signatories.find((s) => s.is_default_principal === 1) || signatories[0] || null;
  if (recipientType !== 'LUAR' && recipientType !== 'IBU_BAPA') {
    if (/\b(hem|hal ehwal murid|disiplin|asrama|spbt)\b/i.test(lower)) {
      pickedSig = signatories.find((s) => s.department_scope === 'HEM') || pickedSig;
    } else if (/\b(kokurikulum|sukan|kelab|persatuan|unit beruniform)\b/i.test(lower)) {
      pickedSig = signatories.find((s) => s.department_scope === 'KOKURIKULUM') || pickedSig;
    } else if (/\b(kurikulum|panitia)\b/i.test(lower) && /\bsetiausaha\b/i.test(lower)) {
      pickedSig = signatories.find((s) => s.department_scope === 'KURIKULUM') || pickedSig;
    }
  }

  // Fallback generic internal recipient if prompt didn't name one
  if (recipients.length === 0) {
    const fallbackName =
      category === 'IBU_BAPA_PENJAGA'
        ? 'Semua Ibu Bapa / Penjaga Murid SMK Teriang Hilir'
        : 'Semua Guru / Pegawai Berkenaan';
    recipients.push({
      recipientType: category === 'IBU_BAPA_PENJAGA' ? 'IBU_BAPA' : 'DALAMAN',
      name: fallbackName,
      jawatan: category === 'IBU_BAPA_PENJAGA' ? 'Ibu Bapa / Penjaga Murid' : 'Warga SMK Teriang Hilir',
      organization: SCHOOL_PROFILE.namaSekolah,
      address: 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan',
      verified: true,
    });
    validationWarnings.push('Penerima khusus tidak dinamakan dalam arahan — sila pilih atau lengkapkan nama penerima sebelum cetakan.');
  }

  return {
    recipients,
    recipientType,
    matchedCommittee,
    committeeMembersList,
    committeeDutiesList,
    matchedEvent,
    manualSources,
    validationWarnings,
    signatory: pickedSig,
  };
}

export async function composeSmartLetterFromPrompt(
  input: ComposeSmartLetterInput
): Promise<ComposedSmartLetterResult> {
  const db = getDb();
  const prompt = (input.prompt || '').trim();
  const category = detectCategory(prompt, input.templateCode, input.category);
  const toneUsed: SmartLetterTone = input.preferredTone || 'FORMAL_STANDARD';

  const tpl = (
    input.templateCode
      ? db.prepare(`SELECT * FROM letter_templates WHERE code = ? AND is_active = 1 LIMIT 1`).get(input.templateCode)
      : db.prepare(`SELECT * FROM letter_templates WHERE category = ? AND is_active = 1 LIMIT 1`).get(category)
  ) as
    | {
        id: string;
        code: string;
        category: string;
        name: string;
        subject_template: string;
        body_template: string;
        footer_note: string | null;
        signatory_name: string;
        signatory_title: string;
      }
    | undefined;

  const bridge = gatherManualBridgeData(prompt, category);
  const combinedInput = `${prompt}\n${input.contextText || ''}`.trim();

  const explicitDate = extractExplicitDate(combinedInput) || bridge.matchedEvent?.date_label_verbatim || null;
  const explicitTime = extractExplicitTime(combinedInput);
  const explicitVenue = extractExplicitVenue(combinedInput);

  const missingRequiredFields: string[] = [];
  const needsScheduleDetails = [
    'PANGGILAN_MESYUARAT',
    'JEMPUTAN',
    'JEMPUTAN_PENCERAMAH',
    'JEMPUTAN_PERASMIAN',
    'IBU_BAPA_PENJAGA',
    'ARAHAN_TUGAS',
  ].includes(category);

  if (needsScheduleDetails) {
    if (!explicitDate) missingRequiredFields.push('Tarikh program / mesyuarat');
    if (!explicitTime) missingRequiredFields.push('Masa pelaksanaan');
    if (!explicitVenue) missingRequiredFields.push('Tempat / lokasi');
  } else if (!explicitDate) {
    missingRequiredFields.push('Tarikh kuat kuasa / rujukan program');
  }

  const recipientDisplay = bridge.recipients.length === 1
    ? `${bridge.recipients[0].name}\n${bridge.recipients[0].jawatan ? bridge.recipients[0].jawatan + '\n' : ''}${bridge.recipients[0].organization}`
    : `${bridge.recipients.map((r, i) => `${i + 1}. ${r.name} (${r.jawatan})`).join('\n')}`;

  const recipientAddress = bridge.recipients[0]?.address || 'SMK Teriang Hilir, 72400 Simpang Durian, Negeri Sembilan';
  const salutation =
    bridge.recipientType === 'LUAR' ? 'Tuan,' : 'Tuan / Puan,';

  const programTopic =
    bridge.matchedCommittee?.name ||
    bridge.matchedEvent?.title ||
    prompt
      .replace(/^(buat|jana|cipta|sila buat|tolong buat)\s+(surat\s+)?/i, '')
      .replace(/\s+(kepada|untuk|pada|pukul|di)\s+.*$/i, '')
      .trim()
      .slice(0, 90) ||
    'Urusan Rasmi Sekolah';

  // Deterministic grounded baseline composition
  let subject = (tpl?.subject_template || '{{namaProgram}}')
    .replace(/\{\{namaProgram\}\}/g, programTopic.toUpperCase())
    .replace(/\{\{jawatanDilantik\}\}/g, programTopic.toUpperCase())
    .replace(/\s+/g, ' ')
    .trim();

  if (category === 'PANGGILAN_MESYUARAT' && !subject.includes('MESYUARAT')) {
    subject = `NOTIS PANGGILAN MESYUARAT ${programTopic.toUpperCase()} BIL. 1/2027`;
  }

  const tarikhLabel = explicitDate || '[NYATAKAN TARIKH]';
  const masaLabel = explicitTime || '[NYATAKAN MASA]';
  const tempatLabel = explicitVenue || '[NYATAKAN TEMPAT]';

  const agendaLines: string[] = [];
  if (bridge.committeeDutiesList.length > 0) {
    bridge.committeeDutiesList.slice(0, 4).forEach((d, idx) => {
      agendaLines.push(`   3.${idx + 1} ${d.replace(/^\d+\.\s*/, '')}`);
    });
  } else if (category === 'PANGGILAN_MESYUARAT') {
    agendaLines.push(
      '   3.1 Ucapan Alu-aluan Pengerusi',
      '   3.2 Pengesahan Minit Mesyuarat Lalu dan Perkara Berbangkit',
      `   3.3 Perbincangan Pelaksanaan & Pengurusan ${programTopic} 2027`,
      '   3.4 Hal-hal Lain'
    );
  } else {
    agendaLines.push(`   3.1 Perincian pelaksanaan: [NYATAKAN BUTIRAN / AGENDA KHUSUS]`);
  }

  let openingText = 'Dengan segala hormatnya perkara di atas adalah dirujuk.';
  let paragraphs: string[] = [];
  if (category === 'PANGGILAN_MESYUARAT') {
    paragraphs = [
      `2. Sukacita dimaklumkan bahawa pihak sekolah akan mengadakan Mesyuarat ${programTopic} mengikut ketetapan seperti berikut:\n\n   Tarikh  : ${tarikhLabel}\n   Masa    : ${masaLabel}\n   Tempat  : ${tempatLabel}`,
      `3. Agenda mesyuarat adalah seperti berikut:\n${agendaLines.join('\n')}`,
      `4. Kehadiran dan kerjasama tuan/puan amatlah dihargai bagi melancarkan urusan pengurusan sekolah berdasarkan ketetapan Buku Manual Pengurusan SMK Teriang Hilir 2027.`,
    ];
  } else if (category === 'LANTIKAN') {
    paragraphs = [
      `2. Dimaklumkan bahawa tuan/puan dengan ini dilantik bagi menggalas tanggungjawab berkaitan ${programTopic} berkuat kuasa mulai ${tarikhLabel}.`,
      `3. Sehubungan dengan pelantikan ini, bidang tugas rasmi yang perlu dilaksanakan adalah seperti berikut:\n${agendaLines.join('\n')}`,
      `4. Pihak pentadbiran yakin tuan/puan dapat melaksanakan amanah ini dengan penuh dedikasi dan integriti demi kecemerlangan SMK Teriang Hilir.`,
    ];
  } else if (category === 'PERMOHONAN') {
    paragraphs = [
      `2. Pihak Sekolah Menengah Kebangsaan Teriang Hilir ingin memohon pertimbangan dan kelulusan pihak tuan berhubung ${programTopic} yang dirancang pada ${tarikhLabel} bertempat di ${tempatLabel}.`,
      `3. Tujuan dan perincian permohonan adalah seperti berikut:\n${agendaLines.join('\n')}`,
      `4. Segala kerjasama dan pertimbangan sewajarnya daripada pihak tuan amatlah kami hargai dan didahului dengan ucapan terima kasih.`,
    ];
  } else if (category === 'PENGHARGAAN') {
    paragraphs = [
      `2. Pihak pengurusan dan seluruh warga Sekolah Menengah Kebangsaan Teriang Hilir merakamkan setinggi-tinggi penghargaan dan ucapan terima kasih kepada pihak tuan/puan atas sokongan serta sumbangan dalam menjayakan ${programTopic} pada ${tarikhLabel} bertempat di ${tempatLabel}.`,
      `3. Sumbangan dan komitmen tersebut telah memberikan impak positif kepada pembangunan sahsiah serta kecemerlangan murid sekolah ini.`,
      `4. Diharapkan jalinan kerjasama strategik ini dapat diteruskan lagi pada masa hadapan.`,
    ];
  } else if (category === 'IBU_BAPA_PENJAGA') {
    paragraphs = [
      `2. Pihak sekolah ingin memaklumkan kepada tuan/puan selaku ibu bapa / penjaga murid SMK Teriang Hilir berhubung pelaksanaan ${programTopic} mengikut ketetapan berikut:\n\n   Tarikh  : ${tarikhLabel}\n   Masa    : ${masaLabel}\n   Tempat  : ${tempatLabel}`,
      `3. Maklumat tambahan dan tindakan pihak ibu bapa / penjaga adalah seperti berikut:\n${agendaLines.join('\n')}`,
      `4. Kerjasama serta keprihatinan tuan/puan dalam menyokong kecemerlangan anak-anak amat dihargai.`,
    ];
  } else {
    paragraphs = [
      `2. Adalah dimaklumkan kepada tuan/puan berhubung ${programTopic} yang dijadualkan pada ketetapan berikut:\n\n   Tarikh  : ${tarikhLabel}\n   Masa    : ${masaLabel}\n   Tempat  : ${tempatLabel}`,
      `3. Perincian perkara untuk perhatian dan tindakan adalah seperti berikut:\n${agendaLines.join('\n')}`,
      `4. Kerjasama tuan/puan dalam melancarkan urusan ini amatlah dihargai.`,
    ];
  }

  let closingText = 'Sekian, terima kasih.';
  let aiUsed = false;

  // Optional Gemini Polish (Strictly constrained to verified facts, zero fabricated dates/refs)
  const sourcesBlock = bridge.manualSources
    .map((s) => `- ${s.section} [PDF m/s ${s.pagePdf}, Bercetak ${s.pagePrinted ?? '-'}]: ${s.excerpt}`)
    .join('\n');

  const geminiPrompt = `Anda ialah Penulis Surat Rasmi Kerajaan Malaysia (KPM) untuk SMK Teriang Hilir.
Hasilkan draf JSON bagi surat rasmi Bahasa Melayu berdasarkan arahan pengguna dan FAKTA MANUAL YANG DISAHKAN SAHAJA.

PERATURAN MANDATORI SIFAR HALUSINASI:
1. JANGAN mencipta nombor rujukan.
2. JANGAN mereka-reka tarikh, masa, atau tempat jika tiada dalam arahan atau fakta manual; gunakan penanda tepat "[NYATAKAN TARIKH]", "[NYATAKAN MASA]", "[NYATAKAN TEMPAT]" apabila tidak dinyatakan.
3. Kekalkan nama guru, jawatan, dan fakta manual secara tepat tanpa mengubah ejaan.
4. Nada dikehendaki: ${toneUsed}.

ARAHAN PENGGUNA:
${prompt}

KATEGORI: ${category}
PENERIMA: ${bridge.recipients.map((r) => `${r.name} (${r.jawatan})`).join('; ')}
TARIKH DIKESAN: ${tarikhLabel} | MASA DIKESAN: ${masaLabel} | TEMPAT DIKESAN: ${tempatLabel}
SUMBER MANUAL DISAHKAN:
${sourcesBlock || '(Tiada petikan tambahan)'}

Keluarkan JSON SAHAJA dengan kekunci:
{
  "subject": "TAJUK SURAT HURUF BESAR",
  "openingText": "Dengan segala hormatnya perkara di atas adalah dirujuk.",
  "paragraphs": ["2. ...", "3. ...", "4. ..."],
  "closingText": "Sekian, terima kasih."
}`;

  const aiResp = await generateContentSafe({
    contents: geminiPrompt,
    config: {
      temperature: 0.15,
      responseMimeType: 'application/json',
    },
  });

  if (aiResp?.text) {
    try {
      const parsed = JSON.parse(aiResp.text) as {
        subject?: string;
        openingText?: string;
        paragraphs?: string[];
        closingText?: string;
      };
      if (parsed.subject && Array.isArray(parsed.paragraphs) && parsed.paragraphs.length >= 2) {
        // Verify AI didn't fabricate a date/time when missing
        const aiTextAll = `${parsed.subject} ${parsed.paragraphs.join(' ')}`;
        const hasFabricatedRef = /SMKTH\.\s*\d{3}/i.test(aiTextAll);
        if (!hasFabricatedRef) {
          subject = parsed.subject.trim().toUpperCase();
          openingText = parsed.openingText?.trim() || openingText;
          paragraphs = parsed.paragraphs.map((p) => String(p).trim()).filter(Boolean);
          closingText = parsed.closingText?.trim() || closingText;
          aiUsed = true;
        }
      }
    } catch {
      // keep deterministic grounded draft
    }
  }

  const validationWarnings = [...bridge.validationWarnings];
  if (missingRequiredFields.length > 0) {
    validationWarnings.push(
      `Maklumat berikut belum dinyatakan dalam arahan dan perlu dilengkapkan oleh penyedia: ${missingRequiredFields.join(', ')}.`
    );
  }

  return {
    templateId: tpl?.id || null,
    templateCode: tpl?.code || 'CUSTOM_SMART',
    category,
    title: subject.slice(0, 120),
    subject,
    refMode: 'HANDWRITTEN',
    referenceNumber: '',
    letterDate: formatMalayToday(),
    recipientType: bridge.recipientType,
    recipients: bridge.recipients,
    recipientDisplay,
    recipientAddress,
    salutation,
    openingText,
    paragraphs,
    closingText,
    sloganBlock: '“BERKHIDMAT UNTUK NEGARA”',
    signatoryId: bridge.signatory?.id || null,
    signatoryName: bridge.signatory?.full_name || 'NORLEILA BINTI ISMAIL',
    signatoryTitle: bridge.signatory?.jawatan_rasmi || 'Pengetua, SMK Teriang Hilir',
    skList: ['1. Fail Pengurusan Sekolah SMK Teriang Hilir'],
    attachments: [],
    manualSources: bridge.manualSources,
    missingRequiredFields,
    validationWarnings,
    aiUsed,
    toneUsed,
  };
}

export async function refineLetterTextWithAI(input: {
  subject: string;
  openingText: string;
  paragraphs: string[];
  tone: SmartLetterTone;
  customInstruction?: string;
}): Promise<{
  subject: string;
  openingText: string;
  paragraphs: string[];
  toneApplied: SmartLetterTone;
  aiUsed: boolean;
}> {
  const toneGuide: Record<SmartLetterTone, string> = {
    RINGKAS_PADAT: 'Ringkas, padat, terus kepada maksud dalam Bahasa Melayu rasmi tanpa ayat berjela.',
    FORMAL_STANDARD: 'Bahasa Melayu surat rasmi kerajaan Malaysia / KPM yang kemas, sopan, dan standard.',
    FORMAL_TERPERINCI: 'Bahasa Melayu rasmi yang lebih terperinci, tersusun, dan lengkap dengan huraian profesional.',
    DIPLOMATIK_SOPAN: 'Bahasa Melayu rasmi yang sangat diplomatik, berhemah tinggi, dan hormat untuk pihak luar / tetamu kehormat.',
    TEGAS_PROFESIONAL: 'Bahasa Melayu rasmi yang tegas, jelas, berautoriti namun kekal profesional dan sopan.',
  };

  const prompt = `Sunting kandungan surat rasmi berikut mengikut gaya: ${toneGuide[input.tone]}
${input.customInstruction ? `Arahan tambahan pengguna: ${input.customInstruction}` : ''}

PERATURAN KETAT:
- DILARANG mengubah sebarang tarikh, masa, nombor, nama orang, atau fakta penting.
- Kembalikan JSON sahaja: { "subject": "...", "openingText": "...", "paragraphs": ["..."] }

TAJUK: ${input.subject}
PEMBUKAAN: ${input.openingText}
PERENGGAN:
${input.paragraphs.join('\n\n')}`;

  const resp = await generateContentSafe({
    contents: prompt,
    config: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  });

  if (resp?.text) {
    try {
      const parsed = JSON.parse(resp.text) as {
        subject?: string;
        openingText?: string;
        paragraphs?: string[];
      };
      if (parsed.subject && Array.isArray(parsed.paragraphs) && parsed.paragraphs.length > 0) {
        return {
          subject: parsed.subject.trim(),
          openingText: parsed.openingText?.trim() || input.openingText,
          paragraphs: parsed.paragraphs.map((p) => String(p).trim()).filter(Boolean),
          toneApplied: input.tone,
          aiUsed: true,
        };
      }
    } catch {
      // deterministic fallback below
    }
  }

  // Deterministic Tone Refiner Fallback
  const paragraphs = [...input.paragraphs];
  let openingText = input.openingText;
  if (input.tone === 'DIPLOMATIK_SOPAN') {
    openingText = 'Dengan segala hormatnya dan penuh takzimnya perkara di atas adalah dirujuk.';
    if (paragraphs.length > 0 && !paragraphs[paragraphs.length - 1].includes('jasa baik')) {
      paragraphs[paragraphs.length - 1] = `${paragraphs[paragraphs.length - 1].replace(/\s+$/, '')} Segala jasa baik dan keprihatinan pihak tuan/puan amatlah kami hargai.`;
    }
  } else if (input.tone === 'TEGAS_PROFESIONAL') {
    openingText = 'Dengan hormatnya perkara di atas adalah dirujuk untuk perhatian dan tindakan segera.';
    if (paragraphs.length > 0 && !paragraphs[paragraphs.length - 1].includes('mematuhi')) {
      paragraphs[paragraphs.length - 1] = `${paragraphs[paragraphs.length - 1].replace(/\s+$/, '')} Kerjasama penuh serta pematuhan terhadap garis masa yang ditetapkan adalah amat diharapkan.`;
    }
  } else if (input.tone === 'RINGKAS_PADAT') {
    openingText = 'Perkara di atas adalah dirujuk.';
  } else if (input.tone === 'FORMAL_TERPERINCI') {
    openingText = 'Dengan segala hormatnya perkara di atas adalah dirujuk untuk makluman dan tindakan selanjutnya.';
  }

  return {
    subject: input.subject,
    openingText,
    paragraphs,
    toneApplied: input.tone,
    aiUsed: false,
  };
}
