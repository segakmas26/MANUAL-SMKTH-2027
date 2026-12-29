import fs from 'fs';
import path from 'path';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import {
  CANONICAL_TEACHERS,
  CANONICAL_STAFF,
  CanonicalTeacher,
  CanonicalStaff,
} from './canonicalData.ts';

export interface ExtractedPdfPage {
  pagePdf: number;
  pagePrinted: number | null;
  text: string;
}

export interface ExtractedSection {
  categoryCode: string;
  categoryTitle: string;
  sectionCode: string;
  sectionTitle: string;
  contentVerbatim: string;
  pagePdfStart: number;
  pagePdfEnd: number;
  pagePrintedStart: number | null;
  pagePrintedEnd: number | null;
}

export interface ExtractedCommittee {
  code: string;
  name: string;
  category: string;
  standardCode: string;
  departmentCode: string;
  pagePdf: number;
  pagePrinted: number | null;
  section: string;
  members: Array<{
    memberNameVerbatim: string;
    roleTitle: string;
    teacherBil: number | null;
    staffBil: number | null;
    verificationStatus: 'Disahkan' | 'PERLU PENGESAHAN';
    notes: string | null;
  }>;
  duties: string[];
}

export interface ExtractedDailyEvent {
  title: string;
  eventType: string;
  unitCategory: string;
  startDate: string | null;
  endDate: string | null;
  dateLabelVerbatim: string;
  pagePdf: number;
  pagePrinted: number | null;
  section: string;
  status: 'Disahkan' | 'PERLU PENGESAHAN';
}

export function normalizeName(s: string): string {
  return s
    .toUpperCase()
    .replace(/['’`]/g, '')
    .replace(/\b(PUAN|PN|ENCIK|EN|TUAN|TN|HJ|HAJI|HJH|HAJAH|CIK|DR)\b\.?/g, ' ')
    .replace(/[^A-Z0-9@\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectPrintedPage(text: string, pagePdf: number): number | null {
  const firstLine = text.split(/\n/)[0]?.trim() || '';
  const match = firstLine.match(/^(\d{1,3})\b/);
  if (match) {
    const val = parseInt(match[1], 10);
    if (val >= 0 && val <= 300) return val;
  }
  return pagePdf > 1 ? pagePdf - 1 : 0;
}

export function classifyCategory(pagePdf: number): { code: string; title: string } {
  if (pagePdf === 25 || pagePdf === 26 || pagePdf === 27 || pagePdf === 28) {
    return { code: 'B', title: 'B. Profil Guru dan Staf' };
  }
  if (pagePdf >= 29 && pagePdf <= 32) {
    return { code: 'C', title: 'C. Carta Organisasi' };
  }
  if (pagePdf === 20 || pagePdf === 21 || pagePdf === 22) {
    return { code: 'I', title: 'I. Takwim 2027' };
  }
  if (pagePdf <= 24 || pagePdf === 33 || pagePdf === 34) {
    return { code: 'A', title: 'A. Maklumat Sekolah' };
  }
  if (pagePdf >= 35 && pagePdf <= 73) {
    return { code: 'D', title: 'D. Pengurusan Organisasi' };
  }
  if (pagePdf >= 74 && pagePdf <= 136) {
    return { code: 'E', title: 'E. Pengurusan Kurikulum' };
  }
  if (pagePdf >= 137 && pagePdf <= 201) {
    return { code: 'F', title: 'F. Pengurusan Kokurikulum' };
  }
  if (pagePdf >= 202 && pagePdf <= 242) {
    return { code: 'G', title: 'G. Pengurusan Hal Ehwal Murid' };
  }
  if (pagePdf >= 243 && pagePdf <= 251) {
    return { code: 'H', title: 'H. Pengurusan Pendidikan Khas' };
  }
  if (pagePdf >= 252 && pagePdf <= 278) {
    return { code: 'I', title: 'I. Takwim 2027' };
  }
  return { code: 'J', title: 'J. Lampiran dan Dokumen Berkaitan' };
}

export async function extractPdfPagesFromFile(filePath: string): Promise<ExtractedPdfPage[]> {
  const data = fs.readFileSync(filePath);
  const parser = new PDFParse({ data });
  try {
    const result = await parser.getText();
    const pages = result.pages || [];
    return pages.map((p) => ({
      pagePdf: p.num,
      pagePrinted: detectPrintedPage(p.text || '', p.num),
      text: (p.text || '').trim(),
    }));
  } finally {
    await parser.destroy();
  }
}

export async function extractDocumentBuffer(
  buffer: Buffer,
  ext: 'PDF' | 'DOCX' | 'DOC'
): Promise<{ pages: ExtractedPdfPage[]; fullText: string }> {
  if (ext === 'PDF') {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      const pages = (result.pages || []).map((p) => ({
        pagePdf: p.num,
        pagePrinted: detectPrintedPage(p.text || '', p.num),
        text: (p.text || '').trim(),
      }));
      return { pages, fullText: pages.map((p) => p.text).join('\n\n') };
    } finally {
      await parser.destroy();
    }
  }
  if (ext === 'DOCX') {
    const res = await mammoth.extractRawText({ buffer });
    const raw = (res.value || '').trim();
    const chunks = raw.split(/\n{3,}/).filter(Boolean);
    const pages = (chunks.length ? chunks : [raw]).map((txt, idx) => ({
      pagePdf: idx + 1,
      pagePrinted: idx + 1,
      text: txt.trim(),
    }));
    return { pages, fullText: raw };
  }
  // Legacy .doc binary fallback: extract readable UTF-8 / ASCII printable runs
  const stripped = buffer
    .toString('latin1')
    .replace(/[^\x20-\x7E\r\n]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  return {
    pages: [{ pagePdf: 1, pagePrinted: 1, text: stripped.slice(0, 120000) }],
    fullText: stripped.slice(0, 120000),
  };
}

// Strict alias matcher — matches canonical teachers/staff verbatim without merging distinct people
function buildPersonMatchers(): Array<{
  type: 'teacher' | 'staff';
  bil: number;
  canonicalName: string;
  patterns: string[];
}> {
  const list: Array<{
    type: 'teacher' | 'staff';
    bil: number;
    canonicalName: string;
    patterns: string[];
  }> = [];

  for (const t of CANONICAL_TEACHERS as CanonicalTeacher[]) {
    const patterns = Array.from(
      new Set([t.fullName, ...t.aliases].map((p) => normalizeName(p)).filter((p) => p.length >= 6))
    ).sort((a, b) => b.length - a.length);
    list.push({ type: 'teacher', bil: t.bil, canonicalName: t.fullName, patterns });
  }
  for (const s of CANONICAL_STAFF as CanonicalStaff[]) {
    const patterns = Array.from(
      new Set([s.fullName, ...s.aliases].map((p) => normalizeName(p)).filter((p) => p.length >= 6))
    ).sort((a, b) => b.length - a.length);
    list.push({ type: 'staff', bil: s.bil, canonicalName: s.fullName, patterns });
  }
  return list;
}

const PERSON_MATCHERS = buildPersonMatchers();

export interface PersonMatchResult {
  type: 'teacher' | 'staff';
  bil: number;
  canonicalName: string;
  matchedAlias?: string;
}

export function matchPersonInLine(line: string): {
  type: 'teacher' | 'staff' | null;
  bil: number | null;
  canonicalName: string | null;
} {
  const matches = matchAllPersonsInText(line);
  if (matches.length > 0) {
    return matches[0];
  }
  return { type: null, bil: null, canonicalName: null };
}

export function matchAllPersonsInText(text: string): PersonMatchResult[] {
  const norm = normalizeName(text);
  if (!norm) return [];

  const found: Array<{ index: number; len: number; item: PersonMatchResult }> = [];
  let working = norm;

  for (const m of PERSON_MATCHERS) {
    for (const pat of m.patterns) {
      const idx = working.indexOf(pat);
      if (idx >= 0) {
        found.push({
          index: idx,
          len: pat.length,
          item: { type: m.type, bil: m.bil, canonicalName: m.canonicalName, matchedAlias: pat },
        });
        // Mask matched span so shorter aliases don't collide on the exact same person
        working = working.slice(0, idx) + ' '.repeat(pat.length) + working.slice(idx + pat.length);
        break;
      }
    }
  }

  found.sort((a, b) => a.index - b.index);
  const seen = new Set<string>();
  const unique: PersonMatchResult[] = [];
  for (const f of found) {
    const k = `${f.item.type}:${f.item.bil}`;
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(f.item);
    }
  }
  return unique;
}

function inferRoleFromContext(line: string, prevLines: string[]): string {
  const combined = `${prevLines.slice(-1)[0] || ''} ${line}`.trim();
  const roleKeywords: Array<[RegExp, string]> = [
    [/\bEx-?Officio\b/i, 'Ex-Officio'],
    [/\bPenasihat\b/i, 'Penasihat'],
    [/\bTimb\.?\s*Pengerusi\b|\bTimbalan Pengerusi\b/i, 'Timbalan Pengerusi'],
    [/\bNaib Pengerusi\s*II\b/i, 'Naib Pengerusi II'],
    [/\bNaib Pengerusi\s*I\b/i, 'Naib Pengerusi I'],
    [/\bNaib Pengerusi\b/i, 'Naib Pengerusi'],
    [/\bPengerusi\b/i, 'Pengerusi'],
    [/\bPenolong Setiausaha\b|\bPen\.?\s*Setiausaha\b/i, 'Penolong Setiausaha'],
    [/\bSetiausaha\s*I+\b/i, 'Setiausaha'],
    [/\bSetiausaha\b|\bS\/U\b/i, 'Setiausaha'],
    [/\bPenyelaras\b/i, 'Penyelaras'],
    [/\bBendahari\b/i, 'Bendahari'],
    [/\bJuruaudit\b/i, 'Juruaudit Dalaman'],
    [/\bGuru Perpustakaan dan Media\b|\bGPM\b/i, 'Guru Perpustakaan & Media'],
    [/\bGuru Data\b/i, 'Guru Data'],
    [/\bPegawai Aset\b/i, 'Pegawai Aset'],
    [/\bPembantu Pegawai Aset\b/i, 'Pembantu Pegawai Aset'],
    [/\bWarden\b/i, 'Warden Asrama'],
    [/\bKetua Jurulatih\b/i, 'Ketua Jurulatih'],
    [/\bJurulatih\b/i, 'Jurulatih'],
    [/\bPengurus\b/i, 'Pengurus Pasukan'],
    [/\bKetua\b/i, 'Ketua / Penyelaras'],
  ];
  for (const [rx, label] of roleKeywords) {
    if (rx.test(line)) return label;
  }
  for (const [rx, label] of roleKeywords) {
    if (rx.test(combined)) return label;
  }
  return 'Ahli Jawatankuasa';
}

function cleanPageSectionTitle(pageText: string, pagePdf: number): { sectionCode: string; sectionTitle: string } {
  const lines = pageText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && !/^\d{1,3}$/.test(l));

  for (const line of lines.slice(0, 6)) {
    const m = line.match(/^(?:A\s*)?((?:2|3\.[123])(?:\.\d+)+)\s+(.+)$/i);
    if (m) {
      return { sectionCode: m[1].trim(), sectionTitle: `${m[1].trim()} ${m[2].trim()}`.slice(0, 140) };
    }
    if (/^(JAWATANKUASA|CARTA ORGANISASI|KPI|SENARAI|DASAR|PERINCIAN|JADUAL|CUTI|PROFIL|LAGU|TAKWIM|PELAN)/i.test(line)) {
      return { sectionCode: `MS-${pagePdf}`, sectionTitle: line.slice(0, 140) };
    }
  }
  return {
    sectionCode: `PDF-${pagePdf}`,
    sectionTitle: (lines[0] || `Halaman PDF ${pagePdf}`).slice(0, 140),
  };
}

export function buildSectionsFromPages(pages: ExtractedPdfPage[]): ExtractedSection[] {
  return pages.map((p) => {
    const cat = classifyCategory(p.pagePdf);
    const { sectionCode, sectionTitle } = cleanPageSectionTitle(p.text, p.pagePdf);
    return {
      categoryCode: cat.code,
      categoryTitle: cat.title,
      sectionCode,
      sectionTitle,
      contentVerbatim: p.text || `[Halaman PDF ${p.pagePdf} — Paparan grafik / halaman pemisah tanpa teks boleh pilih]`,
      pagePdfStart: p.pagePdf,
      pagePdfEnd: p.pagePdf,
      pagePrintedStart: p.pagePrinted,
      pagePrintedEnd: p.pagePrinted,
    };
  });
}

function pushUniqueMember(
  members: ExtractedCommittee['members'],
  seen: Set<string>,
  person: PersonMatchResult,
  roleTitle: string,
  verbatim?: string,
  notes: string | null = null
) {
  const key = `${person.type}:${person.bil}:${roleTitle}`;
  if (seen.has(key)) return;
  seen.add(key);
  members.push({
    memberNameVerbatim: verbatim || person.canonicalName,
    roleTitle,
    teacherBil: person.type === 'teacher' ? person.bil : null,
    staffBil: person.type === 'staff' ? person.bil : null,
    verificationStatus: 'Disahkan',
    notes,
  });
}

function scanLinesWithWrappedNames(
  lines: string[],
  onMatch: (person: PersonMatchResult, line: string, index: number, isWrapped: boolean) => void
) {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const direct = matchAllPersonsInText(line);
    for (const p of direct) {
      onMatch(p, line, i, false);
    }
    if (i + 1 < lines.length) {
      const joined = `${line} ${lines[i + 1]}`;
      const wrapped = matchAllPersonsInText(joined);
      for (const p of wrapped) {
        if (!direct.some((d) => d.type === p.type && d.bil === p.bil)) {
          const nextDirect = matchAllPersonsInText(lines[i + 1]);
          if (!nextDirect.some((d) => d.type === p.type && d.bil === p.bil)) {
            onMatch(p, joined, i, true);
          }
        }
      }
    }
  }
}

export function extractCommitteesFromPages(pages: ExtractedPdfPage[]): ExtractedCommittee[] {
  const committees: ExtractedCommittee[] = [];
  const seenCodes = new Set<string>();

  for (let idx = 0; idx < pages.length; idx++) {
    const p = pages[idx];
    if (p.pagePdf < 35 || p.pagePdf > 251) continue;

    const lines = p.text
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);

    // Find standard committee headers on this page
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const hdrMatch =
        line.match(/^(?:[aA]\s+)?((?:2|3\.[123])(?:\.\d+)+)\s+(JAWATANKUASA.+)$/i) ||
        line.match(/^(?:[aA]\s+)?(3\.1\.2\.4\.)\s*(JAWATANKUASA.+)$/i) ||
        line.match(/^(JAWATANKUASA\s+(?:NILAM|PROGRAM PENDIDIKAN KHAS INTEGRASI|PPKI SMKTH 2027).*)$/i);

      if (!hdrMatch) continue;

      const code = hdrMatch[2] ? hdrMatch[1].replace(/\.$/, '') : `PPKI-${p.pagePdf}-${li}`;
      const rawName = (hdrMatch[2] ? hdrMatch[2] : hdrMatch[1]).replace(/\s+/g, ' ').trim();
      const uniqueKey = `${code}::${rawName.slice(0, 40)}`;
      if (seenCodes.has(uniqueKey)) continue;
      seenCodes.add(uniqueKey);

      const category =
        p.pagePdf <= 73
          ? 'Pengurusan Organisasi (Standard 2.0)'
          : p.pagePdf <= 136
          ? 'Pengurusan Kurikulum (Standard 3.1)'
          : p.pagePdf <= 201
          ? 'Pengurusan Kokurikulum (Standard 3.2)'
          : p.pagePdf <= 242
          ? 'Pengurusan Hal Ehwal Murid (Standard 3.3)'
          : 'Pengurusan Pendidikan Khas (PPKI)';

      const departmentCode =
        p.pagePdf <= 73
          ? 'PENTADBIRAN'
          : p.pagePdf <= 136
          ? 'BAHASA'
          : p.pagePdf <= 201
          ? 'PENTADBIRAN'
          : p.pagePdf <= 242
          ? 'KAUNSELING'
          : 'PPKI';

      // Collect lines belonging to this committee (stop before next committee OR specialized table page)
      const blockLines: string[] = [];
      for (let k = li + 1; k < lines.length; k++) {
        const cur = lines[k];
        if (/^(?:[aA]\s+)?(?:2|3\.[123])(?:\.\d+)+\s+JAWATANKUASA/i.test(cur)) break;
        blockLines.push(cur);
      }

      if (
        idx + 1 < pages.length &&
        ![157, 161, 165, 171, 174, 204, 205].includes(p.pagePdf)
      ) {
        const nextPage = pages[idx + 1];
        const nextLines = nextPage.text
          .split(/\n+/)
          .map((s) => s.trim())
          .filter(Boolean);
        for (const nl of nextLines) {
          if (/^(?:[aA]\s+)?(?:2|3\.[123])(?:\.\d+)+\s+JAWATANKUASA/i.test(nl)) break;
          if (/^BIL\s+(?:PERSATUAN|BADAN BERUNIFORM|Kelab\s*&\s*Permainan|PANITIA)/i.test(nl)) break;
          if (/^RUMAH\s+(?:KASAWARI|RAJAWALI|CENDERAWASIH|NURI)/i.test(nl)) break;
          if (blockLines.length > 95) break;
          blockLines.push(nl);
        }
      }

      const members: ExtractedCommittee['members'] = [];
      const seenMemberKey = new Set<string>();
      const duties: string[] = [];

      for (let bi = 0; bi < blockLines.length; bi++) {
        const bl = blockLines[bi];
        if (/^(?:[aA]\s+)?(?:2|3\.[123])(?:\.\d+)+\s+JAWATANKUASA/i.test(bl)) break;

        const dutyMatch = bl.match(/^(\d{1,2})\.\s+(.{12,})/);
        if (dutyMatch) {
          duties.push(`${dutyMatch[1]}. ${dutyMatch[2]}`);
        }

        if (/\bMr\.?\s*[XY]\b/i.test(bl)) {
          const ph = bl.match(/\bMr\.?\s*[XY]\b/i)?.[0] || 'Mr. X';
          const k = `${ph}::placeholder`;
          if (!seenMemberKey.has(k)) {
            seenMemberKey.add(k);
            members.push({
              memberNameVerbatim: ph,
              roleTitle: inferRoleFromContext(bl, blockLines.slice(Math.max(0, bi - 2), bi)),
              teacherBil: null,
              staffBil: null,
              verificationStatus: 'PERLU PENGESAHAN',
              notes: 'Placeholder dalam dokumen sumber PDF.',
            });
          }
        }

      }

      scanLinesWithWrappedNames(blockLines, (person, lineText, bi) => {
        const roleTitle = inferRoleFromContext(lineText, blockLines.slice(Math.max(0, bi - 2), bi));
        pushUniqueMember(members, seenMemberKey, person, roleTitle, lineText.length <= 90 ? lineText : person.canonicalName);
      });

      committees.push({
        code,
        name: rawName,
        category,
        standardCode: code,
        departmentCode,
        pagePdf: p.pagePdf,
        pagePrinted: p.pagePrinted,
        section: `${code} ${rawName}`,
        members,
        duties: duties.slice(0, 25),
      });
    }
  }

  // =========================================================================
  // SPECIALIZED TABLE 1: KETUA PANITIA MATA PELAJARAN (PDF p.75, p.83-84)
  // =========================================================================
  const panitiaMembers: ExtractedCommittee['members'] = [];
  const seenPanitia = new Set<string>();
  const seenPanitiaNorm = new Set<string>();
  const addPanitiaMember = (person: PersonMatchResult, subject: string, notes: string) => {
    const cleanSubject = subject.replace(/\s+/g, ' ').trim();
    const normSubj = `${person.type}:${person.bil}:${normalizeName(cleanSubject)}`;
    if (seenPanitiaNorm.has(normSubj)) return;
    seenPanitiaNorm.add(normSubj);
    pushUniqueMember(panitiaMembers, seenPanitia, person, `Ketua Panitia ${cleanSubject}`, notes);
  };

  for (const pNum of [83, 84]) {
    const pg = pages.find((p) => p.pagePdf === pNum);
    if (!pg) continue;
    const pLines = pg.text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    for (let i = 0; i < pLines.length; i++) {
      const mNum = pLines[i].match(/^(\d{1,2})\s+(.+)$/);
      if (!mNum) continue;
      const body = mNum[2].trim();
      if (/^(Memperolehi|Menyediakan|Memilih|Mengkaji|Mengadakan|Mengatur|Bertukar|Mewujudkan|Bekerjasama)/i.test(body)) {
        continue;
      }
      const cand = `${pLines[i]} ${pLines[i + 1] || ''}`;
      const matches = matchAllPersonsInText(cand);
      if (matches[0]) {
        const firstWord = (matches[0].matchedAlias || matches[0].canonicalName).split(/\s+/)[0];
        let subject = body;
        if (firstWord) {
          const idx = body.toLowerCase().indexOf(firstWord.toLowerCase());
          if (idx > 1) subject = body.slice(0, idx).trim();
        }
        if (subject.length >= 2) {
          addPanitiaMember(matches[0], subject, `${subject} — ${matches[0].canonicalName}`);
        }
      }
    }
  }
  const page75 = pages.find((p) => p.pagePdf === 75);
  if (page75) {
    const lines75 = page75.text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    for (let i = 0; i < lines75.length; i++) {
      if (/^KP\s+/i.test(lines75[i])) {
        const subject = lines75[i].replace(/^KP\s+/i, '').trim();
        const combined = `${lines75[i]} ${lines75[i + 1] || ''}`;
        const matches = matchAllPersonsInText(combined);
        for (const m of matches) {
          addPanitiaMember(m, subject, combined.slice(0, 90));
        }
      }
    }
  }
  if (panitiaMembers.length > 0) {
    committees.push({
      code: '3.1.2.1',
      name: 'JAWATANKUASA KETUA-KETUA PANITIA MATA PELAJARAN',
      category: 'Pengurusan Kurikulum (Standard 3.1)',
      standardCode: '3.1.2.1',
      departmentCode: 'BAHASA',
      pagePdf: 83,
      pagePrinted: 77,
      section: '3.1.2.1 Ketua-Ketua Panitia Mata Pelajaran',
      members: panitiaMembers,
      duties: [
        '1. Memperolehi sukatan pelajaran yang terbaharu atau kemas kini untuk kegunaan ahli-ahli panitia.',
        '2. Menyelaras penyediaan rancangan mengajar, pentaksiran, tugasan murid, dan analisis keputusan peperiksaan.',
        '3. Mengadakan mesyuarat panitia secara berkala sekurang-kurangnya empat (4) kali setahun.',
      ],
    });
  }

  // =========================================================================
  // SPECIALIZED TABLE 2: PENGURUSAN BILIK KHAS (PDF p.90, Printed p.84)
  // =========================================================================
  const bilikKhasPage = pages.find((p) => p.pagePdf === 90);
  if (bilikKhasPage) {
    const bLines = bilikKhasPage.text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    const fullBilikText = bLines.join(' ');
    const members: ExtractedCommittee['members'] = [];
    const seen = new Set<string>();
    const bilikItemRx = /\b(\d{1,2})\.\s+([A-Za-z][A-Za-z0-9\s&’'/-]+?)(?=\s+\d{1,2}\.\s+|$)/g;
    let bm: RegExpExecArray | null;
    while ((bm = bilikItemRx.exec(fullBilikText)) !== null) {
      const seg = bm[0];
      const matches = matchAllPersonsInText(seg);
      for (const person of matches) {
        const roomLabel = seg
          .replace(/^\d{1,2}\.\s+/, '')
          .replace(new RegExp(person.canonicalName.split(' ')[0], 'i'), '')
          .trim()
          .split(/\s{2,}/)[0]
          .slice(0, 42);
        pushUniqueMember(
          members,
          seen,
          person,
          roomLabel ? `Penyelaras ${roomLabel}` : 'Penyelaras Bilik Khas',
          seg.slice(0, 90)
        );
      }
    }
    // Fallback multi-line scan to ensure zero names missed
    scanLinesWithWrappedNames(bLines, (person, lineText) => {
      if (!members.some((x) => x.teacherBil === person.bil && person.type === 'teacher')) {
        pushUniqueMember(members, seen, person, 'Penyelaras Bilik Khas', lineText.slice(0, 90));
      }
    });
    committees.push({
      code: '3.1.2.4.2',
      name: 'JAWATANKUASA PENGURUSAN BILIK KHAS',
      category: 'Pengurusan Kurikulum (Standard 3.1)',
      standardCode: '3.1.2.4.2',
      departmentCode: 'PSS',
      pagePdf: 90,
      pagePrinted: 84,
      section: '3.1.2.4.2 Pengurusan Bilik Khas',
      members,
      duties: [
        '1. Memastikan peraturan penggunaan bilik khas dipatuhi oleh guru dan murid.',
        '2. Menyediakan rekod penggunaan, inventori peralatan, dan kunci bilik khas di pejabat.',
      ],
    });
  }

  // =========================================================================
  // SPECIALIZED TABLE 3: PEPERIKSAAN & PENTAKSIRAN (PDF p.99, Printed p.93)
  // =========================================================================
  const examMembers: ExtractedCommittee['members'] = [];
  const seenExam = new Set<string>();
  for (const pNum of [99]) {
    const pg = pages.find((p) => p.pagePdf === pNum);
    if (!pg) continue;
    const eLines = pg.text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    let currentExamUnit = 'Peperiksaan & Pentaksiran';
    let currentRole = 'Ahli Jawatankuasa';
    for (let i = 0; i < eLines.length; i++) {
      const l = eLines[i];
      if (/^(0[1-8])\b/.test(l)) {
        currentExamUnit = `${l} ${eLines[i + 1] && !/^(Penyelaras|Setiausaha|Ahli)/i.test(eLines[i + 1]) ? eLines[i + 1] : ''}`
          .replace(/^0[1-8]\s*/, '')
          .replace(/\s+/g, ' ')
          .trim();
      }
      if (/^Penyelaras$/i.test(l)) currentRole = `Penyelaras (${currentExamUnit})`;
      else if (/^Setiausaha$/i.test(l)) currentRole = `Setiausaha (${currentExamUnit})`;
      else if (/^Ahli Jawatan/i.test(l)) currentRole = `Ahli Jawatankuasa (${currentExamUnit})`;

      const matches = matchAllPersonsInText(l);
      for (const m of matches) {
        pushUniqueMember(examMembers, seenExam, m, currentRole, `${currentExamUnit}: ${m.canonicalName}`);
      }
    }
  }
  if (examMembers.length > 0) {
    committees.push({
      code: '3.1.4.6',
      name: 'JAWATANKUASA PENILAIAN DAN PEPERIKSAAN TAHUN 2027',
      category: 'Pengurusan Kurikulum (Standard 3.1)',
      standardCode: '3.1.4.6',
      departmentCode: 'SAINS_MATEMATIK',
      pagePdf: 99,
      pagePrinted: 93,
      section: '3.1.4 Pengurusan Penilaian Murid & Peperiksaan',
      members: examMembers,
      duties: [
        '1. Mengurus pelaksanaan peperiksaan awam (SPM), peperiksaan dalaman (UPSA/UASA/PPSA/PASA), PBD, PKL/PISA, PAJSK, dan SEGAK.',
      ],
    });
  }

  // =========================================================================
  // SPECIALIZED TABLE 4: KELAB & PERSATUAN (PDF p.158-159)
  // =========================================================================
  const parseUnitGroup = (
    pageNums: number[],
    unitHeaderRx: RegExp,
    codePrefix: string,
    defaultSection: string,
    duties: string[]
  ) => {
    const unitLines: Array<{ line: string; pagePdf: number; pagePrinted: number | null }> = [];
    for (const pNum of pageNums) {
      const pg = pages.find((p) => p.pagePdf === pNum);
      if (!pg) continue;
      for (const raw of pg.text.split(/\n+/)) {
        const t = raw.trim();
        if (t && !/^\d{1,3}$/.test(t)) {
          unitLines.push({ line: t, pagePdf: pg.pagePdf, pagePrinted: pg.pagePrinted });
        }
      }
    }

    let currentUnitName = '';
    let currentUnitPage = pageNums[0];
    let currentUnitPrinted: number | null = null;
    let currentUnitLines: string[] = [];

    const flushUnit = () => {
      if (!currentUnitName || currentUnitLines.length === 0) return;
      const members: ExtractedCommittee['members'] = [];
      const seen = new Set<string>();
      scanLinesWithWrappedNames(currentUnitLines, (person, lineText) => {
        const isKetua = /\(K\)|\(Ketua\)/i.test(lineText);
        const role = isKetua ? 'Ketua Guru Penasihat' : 'Guru Penasihat';
        pushUniqueMember(members, seen, person, role, lineText.slice(0, 90));
      });
      if (members.length > 0) {
        const cleanUnit = currentUnitName.replace(/^\d{1,2}\.?\s*/, '').trim();
        committees.push({
          code: `${codePrefix}-${committees.length + 1}`,
          name: cleanUnit,
          category: 'Pengurusan Kokurikulum (Standard 3.2)',
          standardCode: codePrefix,
          departmentCode: 'PENTADBIRAN',
          pagePdf: currentUnitPage,
          pagePrinted: currentUnitPrinted,
          section: `${defaultSection} — ${cleanUnit}`,
          members,
          duties,
        });
      }
    };

    for (let i = 0; i < unitLines.length; i++) {
      const item = unitLines[i];
      if (unitHeaderRx.test(item.line)) {
        flushUnit();
        currentUnitName = item.line;
        while (
          i + 1 < unitLines.length &&
          (/[&]$|\bDAN$/i.test(currentUnitName) ||
            /^(GEOGRAFI|DAN GEOGRAFI|& TVPSS|KEMASYARAKATAN & GEOGRAFI)$/i.test(unitLines[i + 1].line))
        ) {
          currentUnitName += ` ${unitLines[i + 1].line}`;
          i++;
        }
        currentUnitPage = item.pagePdf;
        currentUnitPrinted = item.pagePrinted;
        currentUnitLines = [];
      } else if (/^(?:\.?2\.4\.2|(?:2|3\.[123])(?:\.\d+)+)\s+JAWATANKUASA/i.test(item.line)) {
        flushUnit();
        currentUnitName = '';
        currentUnitLines = [];
      } else if (currentUnitName) {
        currentUnitLines.push(item.line);
      }
    }
    flushUnit();
  };

  parseUnitGroup(
    [158, 159],
    /^(?:\d{1,2}\.\s*)?(?:PERSATUAN|KELAB)\s+[A-Z]/i,
    '3.2.2',
    '3.2.2 Pengurusan Kelab dan Persatuan',
    ['1. Membentuk jawatankuasa persatuan/kelab serta merancang dan melaksanakan aktiviti tahunan mengikut jadual kokurikulum sekolah.']
  );

  parseUnitGroup(
    [162, 163, 164],
    /^\d{1,2}\.?\s+(?:Kadet Polis|Pandu Puteri|Kadet Remaja Sekolah|Pengakap|Pergerakan Puteri Islam|Bulan Sabit Merah)\b/i,
    '3.2.3',
    '3.2.3 Pengurusan Badan Beruniform',
    ['1. Menguruskan pendaftaran ahli, persiapan uniform lengkap, dan pelaksanaan aktiviti unit beruniform sepanjang tahun.']
  );

  parseUnitGroup(
    [166, 167, 168],
    /^\d{1,2}\.?\s*(?:Bola Sepak|Sofbol|Pingpong|Catur|Olahraga|Bola Baling|Bola Tampar|Sepak Takraw|Bola Jaring|Sukan Stacking)\b/i,
    '3.2.4',
    '3.2.4 Pengurusan Kelab Sukan & Permainan',
    ['1. Menubuhkan pasukan sekolah, menyelia latihan dan peralatan sukan serta mengurus penyertaan pertandingan.']
  );

  // =========================================================================
  // SPECIALIZED TABLE 5: RUMAH SUKAN (PDF p.172-173)
  // =========================================================================
  const rumahLines: Array<{ line: string; pagePdf: number; pagePrinted: number | null }> = [];
  for (const pNum of [172, 173]) {
    const pg = pages.find((p) => p.pagePdf === pNum);
    if (!pg) continue;
    for (const raw of pg.text.split(/\n+/)) {
      const t = raw.trim();
      if (t && !/^\d{1,3}$/.test(t)) {
        rumahLines.push({ line: t, pagePdf: pg.pagePdf, pagePrinted: pg.pagePrinted });
      }
    }
  }
  let curRumah = '';
  let curRumahPage = 172;
  let curRumahPrinted: number | null = 163;
  let curRumahBlock: string[] = [];
  const flushRumah = () => {
    if (!curRumah || curRumahBlock.length === 0) return;
    const members: ExtractedCommittee['members'] = [];
    const seen = new Set<string>();
    scanLinesWithWrappedNames(curRumahBlock, (person, lineText, bi) => {
      const prev = curRumahBlock[bi - 1] || '';
      let role = 'Guru Rumah Sukan';
      if (/PENASIHAT:/i.test(lineText) || /PENASIHAT:/i.test(prev)) role = 'Penasihat Rumah Sukan';
      else if (/\(K\)/i.test(lineText)) role = 'Ketua Rumah Sukan';
      pushUniqueMember(members, seen, person, role, lineText.slice(0, 90));
    });
    if (members.length > 0) {
      committees.push({
        code: `3.2.4.3-${committees.length + 1}`,
        name: curRumah,
        category: 'Pengurusan Kokurikulum (Standard 3.2)',
        standardCode: '3.2.4.3',
        departmentCode: 'PENTADBIRAN',
        pagePdf: curRumahPage,
        pagePrinted: curRumahPrinted,
        section: `3.2.4.3 Jawatankuasa Rumah Sukan — ${curRumah}`,
        members,
        duties: ['1. Mengurus latihan rumah sukan, pemilihan atlet olahraga/permainan dan penyertaan kejohanan antara rumah sukan.'],
      });
    }
  };
  for (const rl of rumahLines) {
    if (/^RUMAH\s+(?:KASAWARI|RAJAWALI|CENDERAWASIH|NURI)/i.test(rl.line)) {
      flushRumah();
      curRumah = rl.line.trim();
      curRumahPage = rl.pagePdf;
      curRumahPrinted = rl.pagePrinted;
      curRumahBlock = [];
    } else if (/^(?:PENASIHAT RUMAH SUKAN|PENOLONG KETUA RUMAH SUKAN)/i.test(rl.line)) {
      flushRumah();
      curRumah = '';
      curRumahBlock = [];
    } else if (curRumah) {
      curRumahBlock.push(rl.line);
    }
  }
  flushRumah();

  // =========================================================================
  // SPECIALIZED TABLE 6: PASUKAN SUKAN ELIT MSSD/MSSN/MSSM (PDF p.174-175)
  // =========================================================================
  const elitLines: Array<{ line: string; pagePdf: number; pagePrinted: number | null }> = [];
  for (const pNum of [174, 175]) {
    const pg = pages.find((p) => p.pagePdf === pNum);
    if (!pg) continue;
    for (const raw of pg.text.split(/\n+/)) {
      const t = raw.trim();
      if (t && !/^\d{1,3}$/.test(t)) {
        elitLines.push({ line: t, pagePdf: pg.pagePdf, pagePrinted: pg.pagePrinted });
      }
    }
  }
  let curSport = '';
  let curSportPage = 174;
  let curSportPrinted: number | null = 165;
  let curSportLines: string[] = [];
  const flushSport = () => {
    if (!curSport || curSportLines.length === 0) return;
    const members: ExtractedCommittee['members'] = [];
    const seen = new Set<string>();
    const nameEntries: PersonMatchResult[] = [];
    scanLinesWithWrappedNames(curSportLines, (person) => {
      if (!nameEntries.some((n) => n.type === person.type && n.bil === person.bil)) {
        nameEntries.push(person);
      }
    });
    nameEntries.forEach((person, idx) => {
      const role =
        idx === 0
          ? 'Pengurus Pasukan 1'
          : idx === 1
          ? 'Pengurus Pasukan 2'
          : idx === 2
          ? 'Ketua Jurulatih'
          : 'Jurulatih';
      pushUniqueMember(members, seen, person, role, `${curSport} — ${person.canonicalName}`);
    });
    if (members.length > 0) {
      committees.push({
        code: `3.2.4.4-${committees.length + 1}`,
        name: `PASUKAN SUKAN ELIT: ${curSport.toUpperCase()}`,
        category: 'Pengurusan Kokurikulum (Standard 3.2)',
        standardCode: '3.2.4.4',
        departmentCode: 'PENTADBIRAN',
        pagePdf: curSportPage,
        pagePrinted: curSportPrinted,
        section: `3.2.4.4 Pasukan Sukan Elit — ${curSport}`,
        members,
        duties: ['1. Melatih, mengurus penyertaan dan menilai prestasi pasukan sekolah ke peringkat MSSD/MSSN/MSSM.'],
      });
    }
  };
  for (let i = 0; i < elitLines.length; i++) {
    const el = elitLines[i];
    const sm = el.line.match(/^(\d{1,2})\s+(Merentas Desa|Bola Sepak|Bola Jaring|Sepak [Tt]akraw|Badminton|Bola Baling|Bola Tampar|Catur|Ping Pong|Boling|Sukan)/i);
    if (sm) {
      flushSport();
      curSport = el.line.replace(/^\d{1,2}\s+/, '').trim();
      while (
        i + 1 < elitLines.length &&
        (/(\(Sukan Elit\)|Perpaduan|Sukan PPKI)/i.test(elitLines[i + 1].line) || /[&]$/.test(curSport))
      ) {
        curSport += ` ${elitLines[i + 1].line}`;
        i++;
      }
      curSportPage = el.pagePdf;
      curSportPrinted = el.pagePrinted;
      curSportLines = [];
    } else if (/^\d{1,2}\.\s+[A-Za-z]/.test(el.line)) {
      // Stop collecting names if duty list begins
      continue;
    } else if (curSport) {
      curSportLines.push(el.line);
    }
  }
  flushSport();

  // =========================================================================
  // SPECIALIZED TABLE 7: ASRAMA SEKOLAH & DORM 1-6 (PDF p.205-206)
  // =========================================================================
  const page206 = pages.find((p) => p.pagePdf === 206);
  if (page206) {
    const lines206 = page206.text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    const dormMembers: ExtractedCommittee['members'] = [];
    const seenDorm = new Set<string>();
    let curRole = 'Ahli Jawatankuasa Asrama';
    for (const l of lines206) {
      if (/^\d{1,2}\.\s+/.test(l)) break;
      if (/^(Kelas Berfokus|Audit Akademik|Kebersihan)/i.test(l)) {
        curRole = l;
        continue;
      }
      const dm = l.match(/^(Dorm\s+\d)\s*:?\s*\(?([A-Z]+)\)?/i);
      if (dm) {
        curRole = `Guru Penasihat Homeroom ${dm[1]} (${dm[2]})`;
        continue;
      }
      if (/^Penasihat\s*:/i.test(l)) continue;
      for (const m of matchAllPersonsInText(l)) {
        pushUniqueMember(dormMembers, seenDorm, m, curRole, `${curRole}: ${m.canonicalName}`);
      }
    }
    if (dormMembers.length > 0) {
      committees.push({
        code: '3.3.1.2-DORM',
        name: 'JAWATANKUASA ASRAMA & HOMEROOM DORM (ASPURA / ASPURI)',
        category: 'Pengurusan Hal Ehwal Murid (Standard 3.3)',
        standardCode: '3.3.1.2',
        departmentCode: 'KAUNSELING',
        pagePdf: 206,
        pagePrinted: 197,
        section: '3.3.1.2 Jawatankuasa Asrama Sekolah & Homeroom Dorm',
        members: dormMembers,
        duties: ['1. Memantau kebajikan, sahsiah, kebersihan, dan akademik murid asrama mengikut jadual homeroom dorm.'],
      });
    }
  }

  // =========================================================================
  // SPECIALIZED TABLE 8: GURU BERTUGAS MINGGUAN (PDF p.233-234, Printed p.224-225)
  // =========================================================================
  const bertugasPages = [233, 234]
    .map((n) => pages.find((p) => p.pagePdf === n))
    .filter((p): p is ExtractedPdfPage => Boolean(p));
  if (bertugasPages.length > 0) {
    const members: ExtractedCommittee['members'] = [];
    const seen = new Set<string>();
    let currentGroup = 'Kumpulan Guru Bertugas 2027';
    for (const bp of bertugasPages) {
      for (const rawLine of bp.text.split(/\n+/)) {
        const line = rawLine.trim();
        const grp = line.match(/KUMPULAN\s+\d/i);
        if (grp) {
          currentGroup = grp[0].toUpperCase();
        } else {
          const inlineGrp = line.match(/^([1-5])(?=\d{2}\.\d{2}\.2027)/) || line.match(/^([1-5])$/);
          if (inlineGrp) {
            currentGroup = `KUMPULAN ${inlineGrp[1]}`;
          }
        }
        for (const m of matchAllPersonsInText(line)) {
          const key = `${m.type}:${m.bil}:${currentGroup}`;
          if (!seen.has(key)) {
            seen.add(key);
            members.push({
              memberNameVerbatim: m.canonicalName,
              roleTitle: line.includes('(K)') ? `${currentGroup} (Ketua)` : currentGroup,
              teacherBil: m.type === 'teacher' ? m.bil : null,
              staffBil: m.type === 'staff' ? m.bil : null,
              verificationStatus: 'Disahkan',
              notes: null,
            });
          }
        }
      }
    }
    committees.push({
      code: '3.3-BERTUGAS',
      name: 'SENARAI GURU BERTUGAS MINGGUAN 2027 (KUMPULAN 1–5)',
      category: 'Pengurusan Hal Ehwal Murid (Standard 3.3)',
      standardCode: 'LAMPIRAN B',
      departmentCode: 'KAUNSELING',
      pagePdf: 233,
      pagePrinted: 224,
      section: 'Lampiran B Senarai Guru Bertugas 2027',
      members,
      duties: [
        '1. Guru bertugas di pintu 1 dan 2 mesti berada di sekolah sebelum atau pada pukul 7.00 pagi.',
        '2. Memastikan Laporan Guru Bertugas ditulis dalam sistem laporan buku bertugas untuk semakan Pengetua/GPK.',
        '3. Menguruskan pelajar sakit mengikut prosedur serta bertugas di kantin semasa rehat.',
      ],
    });
  }

  // =========================================================================
  // SPECIALIZED TABLE 9: SUB-JAWATANKUASA PPKI (PDF p.247-251)
  // =========================================================================
  const ppkiSpecs: Array<{ pagePdf: number; code: string; name: string; category: string }> = [
    { pagePdf: 247, code: 'PPKI-KUR-1', name: 'PENGURUSAN KURIKULUM PPKI SMKTH 2027', category: 'Pengurusan Kurikulum (Standard 3.1)' },
    { pagePdf: 248, code: 'PPKI-KUR-2', name: 'PENGURUSAN PENTAKSIRAN & PROGRAM KHAS PPKI 2027', category: 'Pengurusan Kurikulum (Standard 3.1)' },
    { pagePdf: 249, code: 'PPKI-HEM', name: 'PENGURUSAN HAL EHWAL MURID PPKI SMKTH 2027', category: 'Pengurusan Hal Ehwal Murid (Standard 3.3)' },
    { pagePdf: 250, code: 'PPKI-KOKO', name: 'PENGURUSAN KOKURIKULUM PPKI SMKTH 2027', category: 'Pengurusan Kokurikulum (Standard 3.2)' },
    { pagePdf: 251, code: 'PPKI-PIBG', name: 'BADAN KEBAJIKAN / PERMUAFAKATAN IBUBAPA PPKI 2027', category: 'Pengurusan Hal Ehwal Murid (Standard 3.3)' },
  ];
  for (const spec of ppkiSpecs) {
    const pg = pages.find((p) => p.pagePdf === spec.pagePdf);
    if (!pg) continue;
    const pLines = pg.text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    const members: ExtractedCommittee['members'] = [];
    const seen = new Set<string>();
    let curRole = 'Penyelaras / AJK PPKI';
    for (const l of pLines) {
      const matches = matchAllPersonsInText(l);
      if (matches.length === 0) {
        if (!/^\d{1,3}$/.test(l) && l.length > 2 && !/\b(?:bin|binti|a\/p|a\/l)\b/i.test(l) && !/SMKTH 2027$/i.test(l)) {
          curRole = l;
        }
        continue;
      }

      // Extract clean inline prefix before the first matched person name (e.g. "NILAM Siti Aisyah..." -> "NILAM")
      const firstMatch = matches[0];
      const firstWord = (firstMatch.matchedAlias || firstMatch.canonicalName).split(/\s+/)[0];
      let prefix = '';
      if (firstWord) {
        const idx = l.toLowerCase().indexOf(firstWord.toLowerCase());
        if (idx > 0) {
          prefix = l
            .slice(0, idx)
            .replace(/[:\s]+$/g, '')
            .replace(/\b(Cik|En|Encik|Pn|Puan|Ustaz|Ustazah)$/i, '')
            .trim();
        }
      }

      let roleLabel = curRole;
      if (prefix && !/\b(?:bin|binti|a\/p|a\/l)\b/i.test(prefix)) {
        if (/GURU RUMAH SUKAN|GURU KELAS|PAJSK/i.test(curRole) && prefix.length <= 24) {
          roleLabel = `${curRole} (${prefix})`;
        } else {
          roleLabel = prefix;
          curRole = prefix;
        }
      }

      for (const m of matches) {
        pushUniqueMember(members, seen, m, roleLabel, l.slice(0, 90));
      }
    }
    if (members.length > 0) {
      committees.push({
        code: spec.code,
        name: spec.name,
        category: spec.category,
        standardCode: 'PPKI',
        departmentCode: 'PPKI',
        pagePdf: spec.pagePdf,
        pagePrinted: pg.pagePrinted,
        section: spec.name,
        members,
        duties: ['1. Melaksanakan pengurusan pendidikan khas integrasi mengikut ketetapan manual PPKI SMKTH 2027.'],
      });
    }
  }

  return committees;
}

const MONTH_MAP: Array<{ match: RegExp; monthNum: number; label: string }> = [
  { match: /\bJAN(?:UARI)?\b/i, monthNum: 1, label: 'JANUARI' },
  { match: /\bFEB(?:RUARI)?\b/i, monthNum: 2, label: 'FEBRUARI' },
  { match: /\bMAC\b/i, monthNum: 3, label: 'MAC' },
  { match: /\bAPR(?:IL)?\b/i, monthNum: 4, label: 'APRIL' },
  { match: /\bMEI\b/i, monthNum: 5, label: 'MEI' },
  { match: /\bJUN\b/i, monthNum: 6, label: 'JUN' },
  { match: /\bJUL(?:AI)?\b/i, monthNum: 7, label: 'JULAI' },
  { match: /\bOGOS\b|\bOGS\b/i, monthNum: 8, label: 'OGOS' },
  { match: /\bSEPT?(?:EMBER)?\b/i, monthNum: 9, label: 'SEPTEMBER' },
  { match: /\bOKT(?:OBER)?\b/i, monthNum: 10, label: 'OKTOBER' },
  { match: /\bNOV(?:EMBER)?\b/i, monthNum: 11, label: 'NOVEMBER' },
  { match: /\bDIS(?:EMBER)?\b/i, monthNum: 12, label: 'DISEMBER' },
];

export function extractDailyTakwimEvents(pages: ExtractedPdfPage[]): ExtractedDailyEvent[] {
  const results: ExtractedDailyEvent[] = [];
  let currentMonth = 1;
  let currentMonthLabel = 'JANUARI';

  for (const p of pages) {
    if (p.pagePdf < 252 || p.pagePdf > 278) continue;

    for (const m of MONTH_MAP) {
      if (m.match.test(p.text.slice(0, 120))) {
        currentMonth = m.monthNum;
        currentMonthLabel = m.label;
        break;
      }
    }

    const lines = p.text
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const dm = line.match(/^(\d{1,2})\s+(ISNIN|SELASA|RABU|KHAMIS|JUMAAT|SABTU|AHAD)\s+(.+)$/i);
      if (!dm) continue;
      const day = parseInt(dm[1], 10);
      if (day < 1 || day > 31) continue;
      const dayName = dm[2].toUpperCase();
      const body = dm[3].trim();
      if (body.length < 4) continue;

      const iso = `2027-${String(currentMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const hasAnomaly =
        /\b(2025|2026)\b/.test(body) || (p.pagePdf === 252 && day === 1 && dayName === 'KHAMIS');

      results.push({
        title: body.slice(0, 160),
        eventType: 'TAKWIM_HARIAN',
        unitCategory: /KURIKULUM|PANITIA|PLC|UJIAN|PEPERIKSAAN|SPM|UASA/i.test(body)
          ? 'KURIKULUM'
          : /KOKURIKULUM|SUKAN|BERUNIFORM|1M1S|MERENTAS/i.test(body)
          ? 'KOKURIKULUM'
          : /HEM|ASRAMA|DISIPLIN|ORIENTASI|BAP/i.test(body)
          ? 'HEM'
          : 'PENTADBIRAN',
        startDate: iso,
        endDate: iso,
        dateLabelVerbatim: `${day} ${currentMonthLabel} 2027 (${dayName})`,
        pagePdf: p.pagePdf,
        pagePrinted: p.pagePrinted,
        section: `Takwim Persekolahan ${currentMonthLabel} 2027`,
        status: hasAnomaly ? 'PERLU PENGESAHAN' : 'Disahkan',
      });
    }
  }

  return results;
}

export function comparePdfAgainstVerificationDoc(
  canonicalPages: ExtractedPdfPage[],
  verificationText: string
): Array<{
  recordName: string;
  roleOrCategory: string;
  pagePdf: number;
  pagePrinted: number | null;
  pdfValue: string;
  wordValue: string;
  reason: string;
}> {
  const conflicts: Array<{
    recordName: string;
    roleOrCategory: string;
    pagePdf: number;
    pagePrinted: number | null;
    pdfValue: string;
    wordValue: string;
    reason: string;
  }> = [];

  const normWord = normalizeName(verificationText);

  // Check each canonical teacher presence & spelling differences against uploaded Word document
  for (const t of CANONICAL_TEACHERS) {
    const normFull = normalizeName(t.fullName);
    const inWordExact = normWord.includes(normFull);
    if (!inWordExact) {
      const matchedAlias = t.aliases.find((a) => normWord.includes(normalizeName(a)));
      if (matchedAlias) {
        conflicts.push({
          recordName: t.fullName,
          roleOrCategory: `Semakan Silang Guru · ${t.jawatanHakiki}`,
          pagePdf: t.pagePdf,
          pagePrinted: t.pagePrinted,
          pdfValue: t.fullName,
          wordValue: matchedAlias,
          reason: 'Perbezaan ejaan antara PDF kanonik dan dokumen Word semakan.',
        });
      } else {
        conflicts.push({
          recordName: t.fullName,
          roleOrCategory: `Semakan Silang Guru · ${t.jawatanHakiki}`,
          pagePdf: t.pagePdf,
          pagePrinted: t.pagePrinted,
          pdfValue: `${t.fullName} (${t.jawatanHakiki}, ${t.gred})`,
          wordValue: 'Tidak ditemui dengan padanan tepat dalam fail Word yang dimuat naik.',
          reason: 'Rekod wujud dalam PDF kanonik tetapi tidak dijumpai dalam dokumen semakan Word.',
        });
      }
    }
    if (conflicts.length >= 25) break;
  }

  // Also compare key school identifiers
  const keyCodes = [
    { label: 'Kod Sekolah (NEE 0028)', needle: 'NEE 0028', pagePdf: 24, pagePrinted: 18 },
    { label: 'No. Telefon (06-4914411)', needle: '06-4914411', pagePdf: 24, pagePrinted: 18 },
    { label: 'E-mel Rasmi (nee0028@moe.edu.my)', needle: 'nee0028@moe.edu.my', pagePdf: 24, pagePrinted: 18 },
  ];
  for (const kc of keyCodes) {
    const pdfHas = canonicalPages.some((p) => p.text.includes(kc.needle));
    const wordHas = verificationText.toLowerCase().includes(kc.needle.toLowerCase());
    if (pdfHas && !wordHas) {
      conflicts.push({
        recordName: kc.label,
        roleOrCategory: 'Semakan Silang Profil Sekolah',
        pagePdf: kc.pagePdf,
        pagePrinted: kc.pagePrinted,
        pdfValue: kc.needle,
        wordValue: 'Tiada padanan tepat dalam dokumen semakan Word.',
        reason: 'Maklumat asas sekolah berbeza atau tiada dalam fail Word.',
      });
    }
  }

  return conflicts;
}

export function getCanonicalPdfPath(): string {
  return path.resolve(process.cwd(), 'public/assets/aistudio/BUKU_MANUAL_PENGURUSAN_2027_V4.1_735020f2.pdf');
}
