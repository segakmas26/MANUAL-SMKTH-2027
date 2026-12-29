import { Type } from '@google/genai';
import { generateContentSafe, isAnyGeminiModelAvailable } from './aiClient.ts';
import { CANONICAL_TEACHERS } from './data/canonicalData.ts';
import { normalizeName } from './data/manualExtractor.ts';
import { getDb } from './db.ts';

export interface OfficialSourceReference {
  aspect: 'PENGURUSAN' | 'KURIKULUM' | 'HEM' | 'KOKURIKULUM';
  item: string;
  pagePdf: number;
  pagePrinted: number | null;
  section?: string;
}

export interface OfficialLetterData {
  teacherId: string;
  bilManual: number;
  teacherName: string;
  jawatanHakiki: string;
  gred: string;
  rujKami: string;
  tarikh: string;
  pengurusan: string[];
  kurikulum: string[];
  hem: string[];
  kokurikulum: string[];
  aiVerified?: boolean;
  sourceReferences?: OfficialSourceReference[];
}

const MULTI_ROLE_TABLE_CODES = new Set([
  '3.1.2.1',
  '3.1.2.4.2',
  '3.1.4.6',
  '3.3.1.2-DORM',
  '3.3-BERTUGAS',
  'PPKI-KUR-1',
  'PPKI-KUR-2',
  'PPKI-HEM',
  'PPKI-KOKO',
  'PPKI-PIBG',
]);

function cleanCommitteeName(name: string): string {
  return name
    .replace(/\bSENARAI TUGAS\b/gi, '')
    .replace(/\bG10\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNoiseCommittee(name: string): boolean {
  return /\b\d{1,2}\.\s+[A-Za-z]/.test(name) || name.length < 6;
}

const ROLE_PRIORITY: Record<string, number> = {
  Pengerusi: 1,
  'Timbalan Pengerusi': 2,
  'Naib Pengerusi I': 3,
  'Naib Pengerusi II': 4,
  Penyelaras: 5,
  Setiausaha: 6,
  'Penolong Setiausaha': 7,
  Bendahari: 8,
  'Juruaudit Dalaman': 9,
  'Guru Perpustakaan & Media': 10,
  'Guru Data': 11,
  'Pegawai Aset': 12,
  'Pembantu Pegawai Aset': 13,
  'Warden Asrama': 14,
  'Ketua Jurulatih': 15,
  'Pengurus Pasukan': 16,
  'Pengurus Pasukan 1': 16,
  'Pengurus Pasukan 2': 16,
  Jurulatih: 17,
  'Ketua Guru Penasihat': 18,
  'Ketua Rumah Sukan': 18,
  'Penasihat Rumah Sukan': 18,
  'Ketua / Penyelaras': 19,
  'Penyelaras Bilik Khas': 20,
  'Guru Penasihat': 30,
  'Guru Rumah Sukan': 31,
  'Ahli Jawatankuasa': 99,
};

function normalizeAspectArray(arr: unknown): string[] {
  if (!Array.isArray(arr)) return ['-'];
  const cleaned = arr
    .map((x) => String(x || '').replace(/\s+/g, ' ').trim())
    .filter((x) => x.length > 0 && x !== '-');
  return cleaned.length > 0 ? Array.from(new Set(cleaned)) : ['-'];
}

export function buildOfficialLetterForTeacher(
  teacherId: string,
  overrides?: { rujKami?: string | null; tarikh?: string | null }
): OfficialLetterData | null {
  const db = getDb();
  const teacher = db
    .prepare(
      `SELECT id, bil_manual, full_name, jawatan_hakiki, gred, unit_bidang, panitia_list, source_page_pdf, source_page_printed
       FROM teachers WHERE id = ?`
    )
    .get(teacherId) as
    | {
        id: string;
        bil_manual: number;
        full_name: string;
        jawatan_hakiki: string;
        gred: string;
        unit_bidang: string;
        panitia_list: string;
        source_page_pdf: number;
        source_page_printed: number | null;
      }
    | undefined;

  if (!teacher) return null;

  const memberships = db
    .prepare(
      `SELECT cm.role_title, c.id as committee_id, c.code, c.name, c.category, c.source_page_pdf, c.source_page_printed, c.source_section
       FROM committee_members cm
       JOIN committees c ON c.id = cm.committee_id
       WHERE cm.teacher_id = ?
       ORDER BY c.source_page_pdf ASC`
    )
    .all(teacherId) as Array<{
    role_title: string;
    committee_id: string;
    code: string;
    name: string;
    category: string;
    source_page_pdf: number;
    source_page_printed: number | null;
    source_section: string;
  }>;

  const bestByKey = new Map<
    string,
    {
      role: string;
      code: string;
      name: string;
      category: string;
      priority: number;
      pagePdf: number;
      pagePrinted: number | null;
      section: string;
    }
  >();

  for (const m of memberships) {
    const cleaned = cleanCommitteeName(m.name);
    if (isNoiseCommittee(cleaned)) continue;
    const prio = ROLE_PRIORITY[m.role_title] ?? 40;
    const isMultiRole = MULTI_ROLE_TABLE_CODES.has(m.code) || m.code.startsWith('PPKI-');
    const dedupKey = isMultiRole ? `${m.committee_id}:${m.role_title}` : m.committee_id;
    const existing = bestByKey.get(dedupKey);
    if (!existing || prio < existing.priority) {
      bestByKey.set(dedupKey, {
        role: m.role_title,
        code: m.code,
        name: cleaned,
        category: m.category,
        priority: prio,
        pagePdf: m.source_page_pdf,
        pagePrinted: m.source_page_printed,
        section: m.source_section,
      });
    }
  }

  const specificRoleCommittees = new Set<string>();
  for (const item of bestByKey.values()) {
    if (item.role !== 'Ahli Jawatankuasa') {
      specificRoleCommittees.add(item.name.toUpperCase());
      if (item.name.toUpperCase().includes('SUKAN ELIT')) {
        specificRoleCommittees.add('JAWATANKUASA PASUKAN SUKAN ELIT ( MSSD,MSSN DAN MSSM )');
      }
      if (item.name.toUpperCase().includes('PPKI')) {
        specificRoleCommittees.add('JAWATANKUASA PROGRAM PENDIDIKAN KHAS INTEGRASI');
        specificRoleCommittees.add('JAWATANKUASA PPKI SMKTH 2027');
      }
    }
  }

  const orderedItems = Array.from(bestByKey.values())
    .filter((item) => {
      if (item.role === 'Ahli Jawatankuasa' && specificRoleCommittees.has(item.name.toUpperCase())) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.priority - b.priority || a.pagePdf - b.pagePdf);

  const pengurusan: string[] = [];
  const kurikulum: string[] = [];
  const hem: string[] = [];
  const kokurikulum: string[] = [];
  const sourceReferences: OfficialSourceReference[] = [];
  const seenItemNorm = new Set<string>();

  if (teacher.jawatan_hakiki && teacher.jawatan_hakiki !== 'GURU AKADEMIK BIASA') {
    const label = `${teacher.jawatan_hakiki} (${teacher.gred})`;
    pengurusan.push(label);
    seenItemNorm.add(`PENGURUSAN:${label.toUpperCase()}`);
    sourceReferences.push({
      aspect: 'PENGURUSAN',
      item: label,
      pagePdf: teacher.source_page_pdf,
      pagePrinted: teacher.source_page_printed,
      section: 'Senarai Nama Guru 2027',
    });
  }

  try {
    const panitias = JSON.parse(teacher.panitia_list || '[]') as string[];
    if (
      panitias.length > 0 &&
      !panitias.every((p) => p === 'PPKI' || p === 'Bimbingan & Kaunseling')
    ) {
      const label = `Guru Mata Pelajaran / Ahli Panitia: ${panitias.join(', ')}`;
      kurikulum.push(label);
      seenItemNorm.add(`KURIKULUM:${label.toUpperCase()}`);
      sourceReferences.push({
        aspect: 'KURIKULUM',
        item: label,
        pagePdf: teacher.source_page_pdf,
        pagePrinted: teacher.source_page_printed,
        section: 'Senarai Nama Guru & Opsyen 2027',
      });
    }
  } catch {
    // ignore
  }

  for (const item of orderedItems) {
    const formatted =
      item.role === 'Ahli Jawatankuasa' ? item.name : `${item.role} — ${item.name}`;

    let aspect: OfficialSourceReference['aspect'] = 'PENGURUSAN';
    if (item.category.includes('Standard 2.0')) {
      aspect = 'PENGURUSAN';
    } else if (item.category.includes('Standard 3.1')) {
      aspect = 'KURIKULUM';
    } else if (item.category.includes('Standard 3.3')) {
      aspect = 'HEM';
    } else if (item.category.includes('Standard 3.2')) {
      aspect = 'KOKURIKULUM';
    } else if (item.category.includes('PPKI')) {
      if (item.name.toUpperCase().includes('HEM')) {
        aspect = 'HEM';
      } else if (item.name.toUpperCase().includes('KOKURIKULUM')) {
        aspect = 'KOKURIKULUM';
      } else {
        aspect = 'KURIKULUM';
      }
    }

    const normKey = `${aspect}:${formatted.toUpperCase()}`;
    if (seenItemNorm.has(normKey)) continue;
    seenItemNorm.add(normKey);

    if (aspect === 'PENGURUSAN') pengurusan.push(formatted);
    else if (aspect === 'KURIKULUM') kurikulum.push(formatted);
    else if (aspect === 'HEM') hem.push(formatted);
    else kokurikulum.push(formatted);

    sourceReferences.push({
      aspect,
      item: formatted,
      pagePdf: item.pagePdf,
      pagePrinted: item.pagePrinted,
      section: item.section,
    });
  }

  return {
    teacherId: teacher.id,
    bilManual: teacher.bil_manual,
    teacherName: teacher.full_name,
    jawatanHakiki: teacher.jawatan_hakiki,
    gred: teacher.gred,
    rujKami: overrides?.rujKami?.trim() || 'SMKTH. 800-1/9/1(   )',
    tarikh: overrides?.tarikh?.trim() || '',
    pengurusan: normalizeAspectArray(pengurusan),
    kurikulum: normalizeAspectArray(kurikulum),
    hem: normalizeAspectArray(hem),
    kokurikulum: normalizeAspectArray(kokurikulum),
    aiVerified: false,
    sourceReferences,
  };
}

interface ManualPageExcerpt {
  pagePdf: number;
  pagePrinted: number | null;
  sectionTitle: string;
  excerpt: string;
}

function gatherTeacherManualPages(bilManual: number, fullName: string): ManualPageExcerpt[] {
  const db = getDb();
  const canonical = CANONICAL_TEACHERS.find((t) => t.bil === bilManual);
  const candidateNames = Array.from(
    new Set([fullName, ...(canonical?.aliases || [])].map((n) => normalizeName(n)).filter((n) => n.length >= 6))
  );

  // Also include distinctive personal prefix tokens (first 2-3 words without BIN/BINTI)
  const coreTokens = normalizeName(fullName)
    .replace(/\b(HAJI|HAJAH|HJH|HJ|PN|PUAN|EN|ENCIK|CIK|BIN|BINTI|BT)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const shortCore = coreTokens.split(' ').slice(0, 2).join(' ');

  const pages = db
    .prepare(
      `SELECT page_pdf_start, page_printed_start, section_title, content_verbatim
       FROM manual_sections
       WHERE page_pdf_start >= 22 AND page_pdf_start <= 250
       ORDER BY page_pdf_start ASC`
    )
    .all() as Array<{
    page_pdf_start: number;
    page_printed_start: number | null;
    section_title: string;
    content_verbatim: string;
  }>;

  const matched: ManualPageExcerpt[] = [];
  for (const p of pages) {
    // Collapse newlines so wrapped PDF names still match
    const flatNorm = normalizeName(p.content_verbatim.replace(/\s+/g, ' '));
    const hasMatch =
      candidateNames.some((n) => flatNorm.includes(n)) ||
      (shortCore.length >= 9 && flatNorm.includes(shortCore));

    if (!hasMatch) continue;

    // Extract lines relevant to headings + the matched teacher window so token budget stays focused
    const rawLines = p.content_verbatim
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const keepIndices = new Set<number>();
    for (let i = 0; i < Math.min(4, rawLines.length); i++) keepIndices.add(i);

    for (let i = 0; i < rawLines.length; i++) {
      const windowNorm = normalizeName(
        `${rawLines[i]} ${rawLines[i + 1] || ''}`.replace(/\s+/g, ' ')
      );
      if (
        candidateNames.some((n) => windowNorm.includes(n)) ||
        (shortCore.length >= 9 && windowNorm.includes(shortCore))
      ) {
        for (let j = Math.max(0, i - 3); j <= Math.min(rawLines.length - 1, i + 2); j++) {
          keepIndices.add(j);
        }
      }
    }

    const snippet = Array.from(keepIndices)
      .sort((a, b) => a - b)
      .map((idx) => rawLines[idx])
      .join('\n')
      .slice(0, 1400);

    matched.push({
      pagePdf: p.page_pdf_start,
      pagePrinted: p.page_printed_start,
      sectionTitle: p.section_title,
      excerpt: snippet,
    });
  }

  return matched.slice(0, 22);
}

interface CachedAiResult {
  pengurusan: string[];
  kurikulum: string[];
  hem: string[];
  kokurikulum: string[];
  sourceReferences: OfficialSourceReference[];
  aiVerified: boolean;
}

const officialAiCache = new Map<string, CachedAiResult>();

export function clearOfficialLetterAiCache(teacherId?: string) {
  if (teacherId) officialAiCache.delete(teacherId);
  else officialAiCache.clear();
}

export async function buildOfficialLetterWithAI(
  teacherId: string,
  options?: { rujKami?: string | null; tarikh?: string | null; forceRefresh?: boolean }
): Promise<OfficialLetterData | null> {
  const base = buildOfficialLetterForTeacher(teacherId, options);
  if (!base) return null;

  const cached = !options?.forceRefresh ? officialAiCache.get(teacherId) : undefined;
  if (cached) {
    return {
      ...base,
      pengurusan: cached.pengurusan,
      kurikulum: cached.kurikulum,
      hem: cached.hem,
      kokurikulum: cached.kokurikulum,
      sourceReferences: cached.sourceReferences,
      aiVerified: cached.aiVerified,
    };
  }

  if (!isAnyGeminiModelAvailable()) {
    return base;
  }

  const excerpts = gatherTeacherManualPages(base.bilManual, base.teacherName);
  if (excerpts.length === 0) {
    return base;
  }

  const contextPages = excerpts
    .map(
      (ex) =>
        `[PDF m/s ${ex.pagePdf} | Bercetak m/s ${ex.pagePrinted ?? '-'} | ${ex.sectionTitle}]\n${ex.excerpt}`
    )
    .join('\n\n---\n\n');

  const dbBaseline = JSON.stringify(
    {
      pengurusan: base.pengurusan,
      kurikulum: base.kurikulum,
      hem: base.hem,
      kokurikulum: base.kokurikulum,
    },
    null,
    2
  );

  const prompt = `Anda ialah Penyelaras Rasmi Surat Lantikan Tugas SMK Teriang Hilir bagi tahun 2027.

TUGAS ANDA:
Rujuk petikan teks kanonik Buku Manual Pengurusan SMK Teriang Hilir 2027 di dalam blok <manual_excerpts> dan rekod berstruktur sedia ada untuk menyelaraskan SEMUA jawatan/portfolio rasmi bagi guru berikut secara 100% tepat ke dalam 4 aspek rasmi surat lantikan:
1. PENGURUSAN DAN PENTADBIRAN (Standard 2.0, jawatan hakiki pentadbiran jika bukan Guru Akademik Biasa, kewangan, aset, SKPM, ICT/DELIMa, LADAP, pengurusan bencana/kecemasan, PIBG jika tercatat di bawah pentadbiran)
2. KURIKULUM (Standard 3.1, mata pelajaran/panitia, ketua panitia, PSS/NILAM, bilik khas, peperiksaan/pentaksiran/PBS/PBD/SPM/UASA, kecemerlangan akademik, kurikulum PPKI)
3. HAL EHWAL MURID (Standard 3.3, HEM, disiplin/pengawas, kebajikan/BAP/biasiswa, kantin, SPBT, 3K/kesihatan, asrama/warden/homeroom dorm, guru bertugas mingguan, HEM PPKI)
4. KOKURIKULUM (Standard 3.2, kokurikulum induk, kelab & persatuan, badan beruniform, kelab sukan & permainan, rumah sukan, pasukan sukan elit, koperasi, majalah sekolah, kokurikulum PPKI)

PROFIL GURU:
Nama Rasmi: ${base.teacherName}
Jawatan Hakiki: ${base.jawatanHakiki} (${base.gred})

REKOD BERSTRUKTUR SEDIA ADA:
${dbBaseline}

PERATURAN MUTLAK (ZERO HALLUCINATION):
- Gunakan HANYA maklumat yang benar-benar tercatat untuk guru "${base.teacherName}" dalam <manual_excerpts> atau rekod berstruktur di atas.
- JANGAN mencipta jawatan, panitia, kelab, sukan, atau jawatankuasa yang tiada dalam teks manual.
- Jika jawatan guru muncul dalam jadual Panitia, Bilik Khas, Peperiksaan, Kelab/Persatuan, Badan Beruniform, Permainan, Rumah Sukan, Sukan Elit, Asrama/Dorm, Guru Bertugas, atau PPKI di dalam <manual_excerpts>, pastikan ia dimasukkan dengan nama jawatan & unit yang tepat serta diletakkan pada aspek yang betul (contoh: "Ketua Panitia Bahasa Melayu", "Penyelaras Bilik Tayangan", "Guru Penasihat Kelab Malaysiaku", "Penolong Setiausaha HEM").
- Jika sesuatu aspek tiada jawatan untuk guru ini, kembalikan ["-"].
- Jangan sertakan nama guru atau ulasan ayat panjang di dalam item senarai; setiap item mestilah label jawatan yang kemas dan rasmi.

<manual_excerpts>
${contextPages}
</manual_excerpts>`;

  try {
    const resp = await generateContentSafe({
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            pengurusan: { type: Type.ARRAY, items: { type: Type.STRING } },
            kurikulum: { type: Type.ARRAY, items: { type: Type.STRING } },
            hem: { type: Type.ARRAY, items: { type: Type.STRING } },
            kokurikulum: { type: Type.ARRAY, items: { type: Type.STRING } },
            sourceReferences: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  aspect: {
                    type: Type.STRING,
                    enum: ['PENGURUSAN', 'KURIKULUM', 'HEM', 'KOKURIKULUM'],
                  },
                  item: { type: Type.STRING },
                  pagePdf: { type: Type.INTEGER },
                  pagePrinted: { type: Type.INTEGER, nullable: true },
                  section: { type: Type.STRING },
                },
                required: ['aspect', 'item', 'pagePdf'],
              },
            },
          },
          required: ['pengurusan', 'kurikulum', 'hem', 'kokurikulum', 'sourceReferences'],
        },
      },
    });

    const rawText = (resp?.text || '').trim();
    if (!rawText) return base;
    const parsed = JSON.parse(rawText) as {
      pengurusan?: string[];
      kurikulum?: string[];
      hem?: string[];
      kokurikulum?: string[];
      sourceReferences?: OfficialSourceReference[];
    };

    const filterSelfNoise = (items: string[]) =>
      normalizeAspectArray(
        items.filter(
          (x) => normalizeName(x) !== normalizeName(base.teacherName) && x.length <= 180
        )
      );

    const pengurusan = filterSelfNoise(parsed.pengurusan || []);
    const kurikulum = filterSelfNoise(parsed.kurikulum || []);
    const hem = filterSelfNoise(parsed.hem || []);
    const kokurikulum = filterSelfNoise(parsed.kokurikulum || []);

    // Safety fallback: never drop an entire aspect to ['-'] if DB already had valid appointments
    const finalPengurusan =
      pengurusan[0] === '-' && base.pengurusan[0] !== '-' ? base.pengurusan : pengurusan;
    const finalKurikulum =
      kurikulum[0] === '-' && base.kurikulum[0] !== '-' ? base.kurikulum : kurikulum;
    const finalHem = hem[0] === '-' && base.hem[0] !== '-' ? base.hem : hem;
    const finalKokurikulum =
      kokurikulum[0] === '-' && base.kokurikulum[0] !== '-' ? base.kokurikulum : kokurikulum;

    const validPageSet = new Set(excerpts.map((e) => e.pagePdf));
    const aiRefs = Array.isArray(parsed.sourceReferences)
      ? parsed.sourceReferences.filter(
          (r) => r && r.item && typeof r.pagePdf === 'number' && r.pagePdf >= 1 && r.pagePdf <= 281
        )
      : [];

    const mergedRefs: OfficialSourceReference[] =
      aiRefs.length > 0
        ? aiRefs.map((r) => ({
            aspect:
              r.aspect === 'KURIKULUM' || r.aspect === 'HEM' || r.aspect === 'KOKURIKULUM'
                ? r.aspect
                : 'PENGURUSAN',
            item: String(r.item).trim(),
            pagePdf: validPageSet.has(r.pagePdf) ? r.pagePdf : r.pagePdf,
            pagePrinted: typeof r.pagePrinted === 'number' ? r.pagePrinted : null,
            section: r.section ? String(r.section) : undefined,
          }))
        : base.sourceReferences || [];

    const cachedPayload: CachedAiResult = {
      pengurusan: finalPengurusan,
      kurikulum: finalKurikulum,
      hem: finalHem,
      kokurikulum: finalKokurikulum,
      sourceReferences: mergedRefs,
      aiVerified: true,
    };

    officialAiCache.set(teacherId, cachedPayload);

    return {
      ...base,
      ...cachedPayload,
    };
  } catch (err) {
    console.warn('Gemini official letter sync skipped, using DB canonical fallback:', err instanceof Error ? err.message.slice(0, 140) : err);
    return base;
  }
}
