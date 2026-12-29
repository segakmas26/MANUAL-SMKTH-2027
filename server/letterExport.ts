import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import JSZip from 'jszip';
import type { OfficialLetterData } from './officialLetter.ts';

export interface LetterRecordForExport {
  id: string;
  recipient_name: string;
  recipient_jawatan: string;
  portfolio_title: string;
  reference_number: string | null;
  letter_date: string | null;
  subject: string;
  official_duties: string;
  ai_suggested_duties: string | null;
  rendered_body: string;
  status: string;
  source_page_pdf: number | null;
  source_page_printed: number | null;
  source_section: string | null;
}

function resolveAssetPath(fileName: string): string | null {
  const p = path.resolve(process.cwd(), 'public/assets/letter', fileName);
  if (fs.existsSync(p)) return p;
  return null;
}

function loadAssetBuffer(fileName: string): Buffer | null {
  const p = resolveAssetPath(fileName);
  if (p) return fs.readFileSync(p);
  return null;
}

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const CELL_BORDER = { style: BorderStyle.SINGLE, size: 8, color: '000000' };

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;

// Official letter static wording (matching SMK Teriang Hilir template)
const LETTER_PARA_1 = 'Dengan segala hormatnya perkara di atas adalah dirujuk.';
const LETTER_PARA_2 =
  'Dimaklumkan bahawa dengan kuasa yang diperuntukkan kepada saya melalui perkara-perkara berkaitan di bawah Akta Pendidikan 1996, Surat-surat pekeliling (SPI) berkaitan, serta arahan-arahan dan garis panduan semasa, maka saya dengan ini melantik tuan/puan menjalankan tugas-tugas bagi jawatankuasa-jawatankuasa di bawah';
const LETTER_PARA_3 =
  'Dengan ini bermakna tuan/puan secara rasmi bertanggungjawab membantu sekolah untuk merancang, melaksana, menilai dan mendokumentasikan segala kegiatan ke arah mencapai visi dan misi sekolah';
const LETTER_PARA_4 =
  'Perlu diingatkan juga bahawa tuan/ puan dikehendaki akur terhadap segala Peraturan, Surat Pekeliling Ikhtisas (SPI), Prosedur Operasi Standard (SOP) dan garis panduan yang ditetapkan Kementerian Pendidikan Malaysia. Sebarang kecuaian dan ketidakakuran tuan/ puan dalam menjalankan tugas-tugas tersebut, tuan/puan boleh dikenakan Tindakan di bawah Peraturan-peraturan Pegawai Awam (Kelakuan dan Tatatertib) 1993.';

export type OfficialLetterDensityTier = 'comfort' | 'standard' | 'compact' | 'ultra';

export function getOfficialLetterDensityTier(data: OfficialLetterData): OfficialLetterDensityTier {
  const topMax = Math.max(data.pengurusan.length, data.kurikulum.length);
  const botMax = Math.max(data.hem.length, data.kokurikulum.length);
  const maxRows = topMax + botMax;
  const totalChars = [
    ...data.pengurusan,
    ...data.kurikulum,
    ...data.hem,
    ...data.kokurikulum,
  ].join('').length;

  if (maxRows <= 12 && totalChars <= 1050) return 'comfort';
  if (maxRows <= 20 && totalChars <= 1750) return 'standard';
  if (maxRows <= 28 && totalChars <= 2600) return 'compact';
  return 'ultra';
}

function normalizeQuadrantItems(items: string[]): string[] {
  const cleaned = items.map((s) => String(s || '').trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned : ['-'];
}

function formatInlineNumberedText(items: string[]): string {
  const norm = normalizeQuadrantItems(items);
  if (norm.length === 1 && norm[0] === '-') return '-';
  return norm.map((item, idx) => `${idx + 1}. ${item}`).join(';  ');
}

// =========================================================================
// PDF GENERATOR (Strictly 1 A4 Page with Measurement-Based Auto-Fit)
// =========================================================================

interface PdfFitProfile {
  marginX: number;
  marginTop: number;
  marginBottom: number;
  headerLogoH: number;
  headerTitleSize: number;
  headerSubSize: number;
  headerLineGap: number;
  headerPadBottom: number;
  bodySize: number;
  bodyLineGap: number;
  blockGap: number;
  tableHeadingSize: number;
  tableFontSize: number;
  tableLineGap: number;
  tablePadX: number;
  tablePadY: number;
  tableItemGap: number;
  tableHeadingGap: number;
  sigH: number;
  skGap: number;
  inlineItems: boolean;
}

function buildPdfCandidateProfiles(): PdfFitProfile[] {
  const verticalProfiles: PdfFitProfile[] = [
    {
      marginX: 48,
      marginTop: 34,
      marginBottom: 28,
      headerLogoH: 50,
      headerTitleSize: 12,
      headerSubSize: 10,
      headerLineGap: 1.5,
      headerPadBottom: 8,
      bodySize: 10,
      bodyLineGap: 2,
      blockGap: 11,
      tableHeadingSize: 9.2,
      tableFontSize: 9,
      tableLineGap: 1.6,
      tablePadX: 8,
      tablePadY: 6.5,
      tableItemGap: 3,
      tableHeadingGap: 4.5,
      sigH: 48,
      skGap: 14,
      inlineItems: false,
    },
    {
      marginX: 44,
      marginTop: 30,
      marginBottom: 26,
      headerLogoH: 46,
      headerTitleSize: 11.5,
      headerSubSize: 9.5,
      headerLineGap: 1.2,
      headerPadBottom: 7,
      bodySize: 9.5,
      bodyLineGap: 1.6,
      blockGap: 9.5,
      tableHeadingSize: 8.8,
      tableFontSize: 8.5,
      tableLineGap: 1.3,
      tablePadX: 7,
      tablePadY: 5.5,
      tableItemGap: 2.3,
      tableHeadingGap: 4,
      sigH: 44,
      skGap: 11,
      inlineItems: false,
    },
    {
      marginX: 40,
      marginTop: 26,
      marginBottom: 22,
      headerLogoH: 42,
      headerTitleSize: 11,
      headerSubSize: 9,
      headerLineGap: 1,
      headerPadBottom: 6,
      bodySize: 9,
      bodyLineGap: 1.3,
      blockGap: 8,
      tableHeadingSize: 8.4,
      tableFontSize: 7.8,
      tableLineGap: 1.1,
      tablePadX: 6.5,
      tablePadY: 5,
      tableItemGap: 1.8,
      tableHeadingGap: 3.5,
      sigH: 40,
      skGap: 9,
      inlineItems: false,
    },
    {
      marginX: 34,
      marginTop: 22,
      marginBottom: 20,
      headerLogoH: 38,
      headerTitleSize: 10.5,
      headerSubSize: 8.5,
      headerLineGap: 0.8,
      headerPadBottom: 5,
      bodySize: 8.5,
      bodyLineGap: 1.1,
      blockGap: 6.8,
      tableHeadingSize: 8,
      tableFontSize: 7.2,
      tableLineGap: 0.9,
      tablePadX: 6,
      tablePadY: 4.5,
      tableItemGap: 1.4,
      tableHeadingGap: 3,
      sigH: 36,
      skGap: 8,
      inlineItems: false,
    },
    {
      marginX: 30,
      marginTop: 20,
      marginBottom: 18,
      headerLogoH: 35,
      headerTitleSize: 10,
      headerSubSize: 8,
      headerLineGap: 0.6,
      headerPadBottom: 4.5,
      bodySize: 8.2,
      bodyLineGap: 0.9,
      blockGap: 6,
      tableHeadingSize: 7.6,
      tableFontSize: 6.6,
      tableLineGap: 0.7,
      tablePadX: 5.5,
      tablePadY: 4,
      tableItemGap: 1.1,
      tableHeadingGap: 2.5,
      sigH: 32,
      skGap: 6.5,
      inlineItems: false,
    },
    {
      marginX: 28,
      marginTop: 18,
      marginBottom: 16,
      headerLogoH: 33,
      headerTitleSize: 9.8,
      headerSubSize: 7.8,
      headerLineGap: 0.5,
      headerPadBottom: 4,
      bodySize: 8,
      bodyLineGap: 0.8,
      blockGap: 5.5,
      tableHeadingSize: 7.4,
      tableFontSize: 6.1,
      tableLineGap: 0.6,
      tablePadX: 5,
      tablePadY: 3.5,
      tableItemGap: 0.9,
      tableHeadingGap: 2.2,
      sigH: 30,
      skGap: 5.5,
      inlineItems: false,
    },
  ];

  // Fallback for ultra-dense letters (e.g., Pentadbir with 40–47 combined items):
  // flowing inline numbered paragraphs keep the font far larger & crisper than micro vertical rows.
  const inlineProfiles: PdfFitProfile[] = [];
  for (let tableFs = 8.4; tableFs >= 4.4; tableFs = Number((tableFs - 0.3).toFixed(1))) {
    const tight = tableFs <= 6.2;
    inlineProfiles.push({
      marginX: tight ? 24 : 30,
      marginTop: tight ? 18 : 22,
      marginBottom: tight ? 16 : 18,
      headerLogoH: tight ? 32 : 38,
      headerTitleSize: tight ? 10 : 10.8,
      headerSubSize: tight ? 7.8 : 8.5,
      headerLineGap: tight ? 0.5 : 0.8,
      headerPadBottom: tight ? 4 : 5,
      bodySize: Math.max(7.2, Math.min(8.8, tableFs + 0.9)),
      bodyLineGap: tight ? 0.7 : 1.0,
      blockGap: tight ? 5.5 : 7,
      tableHeadingSize: Math.max(6.8, tableFs + 0.6),
      tableFontSize: tableFs,
      tableLineGap: tight ? 0.8 : 1.1,
      tablePadX: tight ? 5 : 6,
      tablePadY: tight ? 4 : 5,
      tableItemGap: 0,
      tableHeadingGap: tight ? 2.5 : 3.5,
      sigH: tight ? 30 : 36,
      skGap: tight ? 6 : 8,
      inlineItems: true,
    });
  }

  return [...verticalProfiles, ...inlineProfiles];
}

function measureQuadrantCellHeight(
  doc: PDFKit.PDFDocument,
  heading: string,
  rawItems: string[],
  cellW: number,
  p: PdfFitProfile
): number {
  const items = normalizeQuadrantItems(rawItems);
  const innerW = cellW - p.tablePadX * 2;
  doc.font('Helvetica-Bold').fontSize(p.tableHeadingSize);
  let h = p.tablePadY + doc.heightOfString(heading, { width: innerW, lineGap: 0.4 }) + p.tableHeadingGap;

  if (p.inlineItems) {
    // Measure using bold conservatively so mixed bold-number + regular-text drawing never exceeds height.
    const fullText = formatInlineNumberedText(items);
    doc.font('Helvetica-Bold').fontSize(p.tableFontSize);
    h += doc.heightOfString(fullText, { width: innerW, lineGap: p.tableLineGap });
  } else if (items.length === 1 && items[0] === '-') {
    doc.font('Helvetica').fontSize(p.tableFontSize);
    h += doc.heightOfString('-', { width: innerW, lineGap: p.tableLineGap });
  } else {
    doc.font('Helvetica').fontSize(p.tableFontSize);
    const numColW = doc.widthOfString(`${items.length}. `) + 2;
    const textW = innerW - numColW;
    items.forEach((item, idx) => {
      h += doc.heightOfString(item, { width: textW, lineGap: p.tableLineGap });
      if (idx < items.length - 1) h += p.tableItemGap;
    });
  }

  return h + p.tablePadY;
}

function measurePdfLetterHeight(
  doc: PDFKit.PDFDocument,
  data: OfficialLetterData,
  p: PdfFitProfile
): {
  totalH: number;
  headerBlockH: number;
  row1H: number;
  row2H: number;
  numIndentW: number;
} {
  const contentW = A4_WIDTH_PT - p.marginX * 2;
  const colW = contentW / 2;

  // 1. Letterhead height
  doc.font('Times-Bold').fontSize(p.headerTitleSize);
  const titleH = doc.heightOfString('SEKOLAH MENENGAH KEBANGSAAN TERIANG HILIR', {
    width: contentW * 0.64,
    lineGap: p.headerLineGap,
  });
  doc.font('Times-Roman').fontSize(p.headerSubSize);
  const subH = doc.heightOfString(
    'Simpang Durian 72400 Jelebu, N. Sembilan\nKod Sekolah : NEE0028\nTEL : 06-4914411',
    { width: contentW * 0.64, lineGap: p.headerLineGap }
  );
  const headerTextH = titleH + 1 + subH;
  const headerBlockH = Math.max(p.headerLogoH, headerTextH) + p.headerPadBottom;

  // 2. Ref & Date block
  doc.font('Helvetica').fontSize(p.bodySize);
  const refBlockW = Math.min(240, contentW * 0.45);
  const refValW = refBlockW - 60;
  const refH =
    doc.heightOfString(data.rujKami || ' ', { width: refValW, lineGap: p.bodyLineGap }) +
    doc.heightOfString(data.tarikh || ' ', { width: refValW, lineGap: p.bodyLineGap }) +
    1.5;

  // 3. Recipient Address
  doc.font('Helvetica-Bold').fontSize(p.bodySize);
  const nameH = doc.heightOfString(data.teacherName, { width: contentW, lineGap: 0.8 });
  doc.font('Helvetica').fontSize(p.bodySize);
  const addrLinesH = doc.heightOfString(
    'SMK TERIANG HILIR,\nJalan Kg Sg Buloh Simpang Durian,\n72400 Jelebu,\nNegeri Sembilan.',
    { width: contentW, lineGap: 0.8 }
  );
  const addrH = nameH + addrLinesH + 1;

  // 4. Salutation & Subject
  doc.font('Helvetica').fontSize(p.bodySize);
  const salH = doc.heightOfString('Tuan / Puan,', { width: contentW, lineGap: p.bodyLineGap });
  doc.font('Helvetica-Bold').fontSize(p.bodySize);
  const subjH = doc.heightOfString('PELANTIKAN TUGAS TUGAS RASMI BAGI TAHUN 2027', {
    width: contentW,
    lineGap: p.bodyLineGap,
  });

  // 5. Paragraphs 1–4
  const numIndentW = 24;
  doc.font('Helvetica').fontSize(p.bodySize);
  const p1H = doc.heightOfString(LETTER_PARA_1, { width: contentW, lineGap: p.bodyLineGap });
  const p2H = doc.heightOfString(LETTER_PARA_2, {
    width: contentW - numIndentW,
    lineGap: p.bodyLineGap,
  });
  const p3H = doc.heightOfString(LETTER_PARA_3, {
    width: contentW - numIndentW,
    lineGap: p.bodyLineGap,
  });
  const p4H = doc.heightOfString(LETTER_PARA_4, {
    width: contentW - numIndentW,
    lineGap: p.bodyLineGap,
  });

  // 6. Quadrant Table rows
  const row1H = Math.max(
    measureQuadrantCellHeight(doc, 'PENGURUSAN DAN PENTADBIRAN', data.pengurusan, colW, p),
    measureQuadrantCellHeight(doc, 'KURIKULUM', data.kurikulum, colW, p)
  );
  const row2H = Math.max(
    measureQuadrantCellHeight(doc, 'HAL EHWAL MURID', data.hem, colW, p),
    measureQuadrantCellHeight(doc, 'KOKURIKULUM', data.kokurikulum, colW, p)
  );

  // 7. Closing & Signature
  doc.font('Helvetica').fontSize(p.bodySize);
  const lineH = doc.currentLineHeight(true);
  const closingTextH = lineH * 3 + 1.5; // Sekian, Berkhidmat, Saya yang menjalankan amanah
  const signerTextH = lineH * 3 + 1; // Name, Pengetua, SMK Teriang Hilir
  const skH = lineH;
  const sigAreaH = p.sigH - 4; // slight visual overlap matching template

  const totalH =
    headerBlockH +
    p.blockGap +
    refH +
    p.blockGap +
    addrH +
    p.blockGap * 0.85 +
    salH +
    1.5 +
    subjH +
    p.blockGap * 0.85 +
    p1H +
    p.blockGap * 0.75 +
    p2H +
    p.blockGap * 0.85 +
    row1H +
    row2H +
    p.blockGap * 0.85 +
    p3H +
    p.blockGap * 0.75 +
    p4H +
    p.blockGap * 0.9 +
    closingTextH +
    sigAreaH +
    signerTextH +
    p.skGap +
    skH;

  return { totalH, headerBlockH, row1H, row2H, numIndentW };
}

function drawQuadrantCell(
  doc: PDFKit.PDFDocument,
  heading: string,
  rawItems: string[],
  x: number,
  y: number,
  w: number,
  h: number,
  p: PdfFitProfile
) {
  const items = normalizeQuadrantItems(rawItems);
  const innerW = w - p.tablePadX * 2;
  doc.lineWidth(0.75).strokeColor('#000000').rect(x, y, w, h).stroke();

  let cy = y + p.tablePadY;
  doc.fillColor('#000000').font('Helvetica-Bold').fontSize(p.tableHeadingSize);
  doc.text(heading, x + p.tablePadX, cy, { width: innerW, lineGap: 0.4 });
  cy += doc.heightOfString(heading, { width: innerW, lineGap: 0.4 }) + p.tableHeadingGap;

  if (p.inlineItems) {
    if (items.length === 1 && items[0] === '-') {
      doc.font('Helvetica').fontSize(p.tableFontSize).text('-', x + p.tablePadX, cy, {
        width: innerW,
        lineGap: p.tableLineGap,
      });
    } else {
      doc.fontSize(p.tableFontSize);
      items.forEach((item, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === items.length - 1;
        doc.font('Helvetica-Bold');
        if (isFirst) {
          doc.text(`${idx + 1}. `, x + p.tablePadX, cy, {
            width: innerW,
            lineGap: p.tableLineGap,
            continued: true,
          });
        } else {
          doc.text(`${idx + 1}. `, {
            lineGap: p.tableLineGap,
            continued: true,
          });
        }
        doc.font('Helvetica').text(isLast ? item : `${item};  `, {
          lineGap: p.tableLineGap,
          continued: !isLast,
        });
      });
    }
    return;
  }

  if (items.length === 1 && items[0] === '-') {
    doc.font('Helvetica').fontSize(p.tableFontSize).text('-', x + p.tablePadX, cy, {
      width: innerW,
      lineGap: p.tableLineGap,
    });
    return;
  }

  doc.font('Helvetica').fontSize(p.tableFontSize);
  const numColW = doc.widthOfString(`${items.length}. `) + 2;
  const textW = innerW - numColW;

  items.forEach((item, idx) => {
    doc.text(`${idx + 1}.`, x + p.tablePadX, cy, { width: numColW, lineGap: p.tableLineGap });
    doc.text(item, x + p.tablePadX + numColW, cy, { width: textW, lineGap: p.tableLineGap });
    const itemH = doc.heightOfString(item, { width: textW, lineGap: p.tableLineGap });
    cy += itemH;
    if (idx < items.length - 1) cy += p.tableItemGap;
  });
}

interface LetterAssets {
  jataPath: string | null;
  smkthPath: string | null;
  sigPath: string | null;
}

function renderOfficialLetterOnCurrentPdfPage(
  doc: PDFKit.PDFDocument,
  data: OfficialLetterData,
  assets: LetterAssets
) {
  const { jataPath, smkthPath, sigPath } = assets;
  const candidates = buildPdfCandidateProfiles();
  let chosenProfile = candidates[candidates.length - 1];
  let chosenMetrics = measurePdfLetterHeight(doc, data, chosenProfile);

  for (const candidate of candidates) {
    const availH = A4_HEIGHT_PT - candidate.marginTop - candidate.marginBottom;
    const metrics = measurePdfLetterHeight(doc, data, candidate);
    if (metrics.totalH <= availH) {
      chosenProfile = candidate;
      chosenMetrics = metrics;
      break;
    }
    chosenProfile = candidate;
    chosenMetrics = metrics;
  }

  const p = chosenProfile;
  const { headerBlockH, row1H, row2H, numIndentW } = chosenMetrics;
  const contentW = A4_WIDTH_PT - p.marginX * 2;
  const colW = contentW / 2;

  let y = p.marginTop;

  // 1. Official Letterhead (Jata left | School info center | SMKTH crest right)
  const sideW = contentW * 0.18;
  const centerW = contentW * 0.64;
  const centerX = p.marginX + sideW;

  if (jataPath) {
    doc.image(jataPath, p.marginX + (sideW - p.headerLogoH * 1.23) / 2, y, {
      height: p.headerLogoH,
    });
  }
  if (smkthPath) {
    doc.image(smkthPath, p.marginX + sideW + centerW + (sideW - p.headerLogoH) / 2, y, {
      height: p.headerLogoH,
    });
  }

  doc.fillColor('#000000').font('Times-Bold').fontSize(p.headerTitleSize);
  const titleH = doc.heightOfString('SEKOLAH MENENGAH KEBANGSAAN TERIANG HILIR', {
    width: centerW,
    lineGap: p.headerLineGap,
  });
  doc.font('Times-Roman').fontSize(p.headerSubSize);
  const subText =
    'Simpang Durian 72400 Jelebu, N. Sembilan\nKod Sekolah : NEE0028\nTEL : 06-4914411';
  const subH = doc.heightOfString(subText, { width: centerW, lineGap: p.headerLineGap });
  const textTopY = y + Math.max(0, (p.headerLogoH - (titleH + 1 + subH)) / 2);

  doc.font('Times-Bold').fontSize(p.headerTitleSize).text(
    'SEKOLAH MENENGAH KEBANGSAAN TERIANG HILIR',
    centerX,
    textTopY,
    { width: centerW, align: 'center', lineGap: p.headerLineGap }
  );
  doc.font('Times-Roman').fontSize(p.headerSubSize).text(
    subText,
    centerX,
    textTopY + titleH + 1,
    { width: centerW, align: 'center', lineGap: p.headerLineGap }
  );

  const ruleY = y + headerBlockH;
  doc.lineWidth(1.1).strokeColor('#000000').moveTo(p.marginX, ruleY).lineTo(p.marginX + contentW, ruleY).stroke();
  y = ruleY + p.blockGap;

  // 2. Reference Number & Date block (right-aligned column)
  const refBlockW = Math.min(240, contentW * 0.45);
  const refX = p.marginX + contentW - refBlockW;
  const colonX = refX + 52;
  const valX = colonX + 8;
  const valW = refBlockW - 60;

  doc.font('Helvetica').fontSize(p.bodySize);
  doc.text('Ruj. Kami', refX, y, { width: 52, lineGap: p.bodyLineGap });
  doc.text(':', colonX, y, { width: 8, lineGap: p.bodyLineGap });
  if (data.rujKami) doc.text(data.rujKami, valX, y, { width: valW, lineGap: p.bodyLineGap });
  y += doc.heightOfString(data.rujKami || ' ', { width: valW, lineGap: p.bodyLineGap }) + 1.5;

  doc.text('Tarikh', refX, y, { width: 52, lineGap: p.bodyLineGap });
  doc.text(':', colonX, y, { width: 8, lineGap: p.bodyLineGap });
  if (data.tarikh) doc.text(data.tarikh, valX, y, { width: valW, lineGap: p.bodyLineGap });
  y += doc.heightOfString(data.tarikh || ' ', { width: valW, lineGap: p.bodyLineGap }) + p.blockGap;

  // 3. Recipient Address
  doc.font('Helvetica-Bold').fontSize(p.bodySize);
  doc.text(data.teacherName, p.marginX, y, { width: contentW, lineGap: 0.8 });
  y += doc.heightOfString(data.teacherName, { width: contentW, lineGap: 0.8 });
  const addrText =
    'SMK TERIANG HILIR,\nJalan Kg Sg Buloh Simpang Durian,\n72400 Jelebu,\nNegeri Sembilan.';
  doc.font('Helvetica').fontSize(p.bodySize).text(addrText, p.marginX, y, {
    width: contentW,
    lineGap: 0.8,
  });
  y += doc.heightOfString(addrText, { width: contentW, lineGap: 0.8 }) + 1 + p.blockGap * 0.85;

  // 4. Salutation & Subject
  doc.font('Helvetica').fontSize(p.bodySize).text('Tuan / Puan,', p.marginX, y, {
    width: contentW,
    lineGap: p.bodyLineGap,
  });
  y += doc.heightOfString('Tuan / Puan,', { width: contentW, lineGap: p.bodyLineGap }) + 1.5;
  doc.font('Helvetica-Bold').fontSize(p.bodySize).text(
    'PELANTIKAN TUGAS TUGAS RASMI BAGI TAHUN 2027',
    p.marginX,
    y,
    { width: contentW, lineGap: p.bodyLineGap }
  );
  y +=
    doc.heightOfString('PELANTIKAN TUGAS TUGAS RASMI BAGI TAHUN 2027', {
      width: contentW,
      lineGap: p.bodyLineGap,
    }) +
    p.blockGap * 0.85;

  // 5. Paragraph 1
  doc.font('Helvetica').fontSize(p.bodySize).text(LETTER_PARA_1, p.marginX, y, {
    width: contentW,
    lineGap: p.bodyLineGap,
  });
  y += doc.heightOfString(LETTER_PARA_1, { width: contentW, lineGap: p.bodyLineGap }) + p.blockGap * 0.75;

  // 6. Paragraph 2
  doc.text('2.', p.marginX, y, { width: numIndentW, lineGap: p.bodyLineGap });
  doc.text(LETTER_PARA_2, p.marginX + numIndentW, y, {
    width: contentW - numIndentW,
    align: 'justify',
    lineGap: p.bodyLineGap,
  });
  y +=
    doc.heightOfString(LETTER_PARA_2, {
      width: contentW - numIndentW,
      lineGap: p.bodyLineGap,
    }) +
    p.blockGap * 0.85;

  // 7. 2x2 Quadrant Table
  drawQuadrantCell(doc, 'PENGURUSAN DAN PENTADBIRAN', data.pengurusan, p.marginX, y, colW, row1H, p);
  drawQuadrantCell(doc, 'KURIKULUM', data.kurikulum, p.marginX + colW, y, colW, row1H, p);
  y += row1H;
  drawQuadrantCell(doc, 'HAL EHWAL MURID', data.hem, p.marginX, y, colW, row2H, p);
  drawQuadrantCell(doc, 'KOKURIKULUM', data.kokurikulum, p.marginX + colW, y, colW, row2H, p);
  y += row2H + p.blockGap * 0.85;

  // 8. Paragraph 3
  doc.fillColor('#000000').font('Helvetica').fontSize(p.bodySize);
  doc.text('3.', p.marginX, y, { width: numIndentW, lineGap: p.bodyLineGap });
  doc.text(LETTER_PARA_3, p.marginX + numIndentW, y, {
    width: contentW - numIndentW,
    align: 'justify',
    lineGap: p.bodyLineGap,
  });
  y +=
    doc.heightOfString(LETTER_PARA_3, {
      width: contentW - numIndentW,
      lineGap: p.bodyLineGap,
    }) +
    p.blockGap * 0.75;

  // 9. Paragraph 4
  doc.text('4.', p.marginX, y, { width: numIndentW, lineGap: p.bodyLineGap });
  doc.text(LETTER_PARA_4, p.marginX + numIndentW, y, {
    width: contentW - numIndentW,
    align: 'justify',
    lineGap: p.bodyLineGap,
  });
  y +=
    doc.heightOfString(LETTER_PARA_4, {
      width: contentW - numIndentW,
      lineGap: p.bodyLineGap,
    }) +
    p.blockGap * 0.9;

  // 10. Closing & Signature
  const lineH = doc.currentLineHeight(true);
  doc.text('Sekian, terima kasih.', p.marginX, y, { width: contentW });
  y += lineH + 0.5;
  doc.font('Helvetica-Bold').text('“BERKHIDMAT UNTUK NEGARA”', p.marginX, y, { width: contentW });
  y += lineH + 0.5;
  doc.font('Helvetica').text('Saya yang menjalankan amanah,', p.marginX, y, { width: contentW });
  y += lineH + 0.5;

  if (sigPath) {
    doc.image(sigPath, p.marginX, y, { height: p.sigH });
  }
  y += p.sigH - 4;

  doc.font('Helvetica-Bold').text('NORLEILA BINTI ISMAIL', p.marginX, y, { width: contentW });
  y += lineH + 0.3;
  doc.font('Helvetica').text('Pengetua', p.marginX, y, { width: contentW });
  y += lineH + 0.3;
  doc.text('SMK Teriang Hilir', p.marginX, y, { width: contentW });
  y += lineH + p.skGap;

  doc.text('Sk.', p.marginX, y, { width: numIndentW });
  doc.text('Fail Peribadi', p.marginX + numIndentW, y, { width: contentW - numIndentW });
}

export async function generateOfficialLetterPdfBuffer(
  data: OfficialLetterData
): Promise<Buffer> {
  const assets: LetterAssets = {
    jataPath: resolveAssetPath('img_p0_2.png'),
    smkthPath: resolveAssetPath('img_p0_1.png'),
    sigPath: resolveAssetPath('img_p0_4.png'),
  };

  return new Promise<Buffer>((resolve, reject) => {
    // Setting margins to 0 ensures PDFKit never auto-adds a blank page 2 near bottom edge.
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      autoFirstPage: true,
      info: {
        Title: `Surat Lantikan Tugas Rasmi 2027 - ${data.teacherName}`,
        Author: 'SMK Teriang Hilir (NEE0028)',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    renderOfficialLetterOnCurrentPdfPage(doc, data, assets);
    doc.end();
  });
}

export async function generateMergedOfficialLettersPdfBuffer(
  letters: OfficialLetterData[]
): Promise<Buffer> {
  const assets: LetterAssets = {
    jataPath: resolveAssetPath('img_p0_2.png'),
    smkthPath: resolveAssetPath('img_p0_1.png'),
    sigPath: resolveAssetPath('img_p0_4.png'),
  };

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      autoFirstPage: false,
      info: {
        Title: `Surat Lantikan Tugas Rasmi 2027 (${letters.length} Guru)`,
        Author: 'SMK Teriang Hilir (NEE0028)',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    for (const item of letters) {
      doc.addPage({ size: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 } });
      renderOfficialLetterOnCurrentPdfPage(doc, item, assets);
    }

    doc.end();
  });
}

// =========================================================================
// DOCX GENERATOR (Adaptive 1-Page A4 Layout)
// =========================================================================

interface DocxDensityConfig {
  marginTop: number;
  marginBottom: number;
  marginSide: number;
  bodySizeHalfPt: number;
  tableHeadingHalfPt: number;
  tableTextHalfPt: number;
  cellPadV: number;
  cellPadH: number;
  itemAfter: number;
  blockAfter: number;
  logoH: number;
  sigH: number;
  inlineItems: boolean;
}

function getDocxDensityConfig(tier: OfficialLetterDensityTier): DocxDensityConfig {
  switch (tier) {
    case 'comfort':
      return {
        marginTop: 680,
        marginBottom: 620,
        marginSide: 960,
        bodySizeHalfPt: 20,
        tableHeadingHalfPt: 19,
        tableTextHalfPt: 18,
        cellPadV: 100,
        cellPadH: 130,
        itemAfter: 40,
        blockAfter: 160,
        logoH: 60,
        sigH: 56,
        inlineItems: false,
      };
    case 'standard':
      return {
        marginTop: 520,
        marginBottom: 480,
        marginSide: 800,
        bodySizeHalfPt: 19,
        tableHeadingHalfPt: 17,
        tableTextHalfPt: 16,
        cellPadV: 80,
        cellPadH: 110,
        itemAfter: 25,
        blockAfter: 120,
        logoH: 52,
        sigH: 48,
        inlineItems: false,
      };
    case 'compact':
      return {
        marginTop: 400,
        marginBottom: 380,
        marginSide: 620,
        bodySizeHalfPt: 17,
        tableHeadingHalfPt: 15,
        tableTextHalfPt: 14,
        cellPadV: 60,
        cellPadH: 90,
        itemAfter: 15,
        blockAfter: 90,
        logoH: 46,
        sigH: 42,
        inlineItems: false,
      };
    case 'ultra':
      return {
        marginTop: 320,
        marginBottom: 300,
        marginSide: 460,
        bodySizeHalfPt: 16,
        tableHeadingHalfPt: 14,
        tableTextHalfPt: 13,
        cellPadV: 55,
        cellPadH: 85,
        itemAfter: 0,
        blockAfter: 75,
        logoH: 42,
        sigH: 38,
        inlineItems: true,
      };
  }
}

function makeQuadrantParagraphs(
  heading: string,
  rawItems: string[],
  cfg: DocxDensityConfig
): Paragraph[] {
  const items = normalizeQuadrantItems(rawItems);
  const paras: Paragraph[] = [
    new Paragraph({
      spacing: { before: 10, after: cfg.inlineItems ? 45 : 65 },
      children: [
        new TextRun({
          text: heading,
          bold: true,
          size: cfg.tableHeadingHalfPt,
          font: 'Arial',
        }),
      ],
    }),
  ];

  if (cfg.inlineItems && !(items.length === 1 && items[0] === '-')) {
    const runs: TextRun[] = [];
    items.forEach((item, idx) => {
      runs.push(
        new TextRun({
          text: `${idx + 1}. `,
          bold: true,
          size: cfg.tableTextHalfPt,
          font: 'Arial',
        })
      );
      runs.push(
        new TextRun({
          text: idx === items.length - 1 ? item : `${item};  `,
          size: cfg.tableTextHalfPt,
          font: 'Arial',
        })
      );
    });
    paras.push(
      new Paragraph({
        spacing: { after: 20, line: 230 },
        children: runs,
      })
    );
    return paras;
  }

  items.forEach((item, idx) => {
    const prefix = item === '-' ? '' : `${idx + 1}. `;
    paras.push(
      new Paragraph({
        spacing: { after: cfg.itemAfter },
        children: [
          new TextRun({
            text: `${prefix}${item}`,
            size: cfg.tableTextHalfPt,
            font: 'Arial',
          }),
        ],
      })
    );
  });

  return paras;
}

export async function generateOfficialLetterDocxBuffer(
  data: OfficialLetterData
): Promise<Buffer> {
  const jataBuf = loadAssetBuffer('img_p0_2.png');
  const smkthBuf = loadAssetBuffer('img_p0_1.png');
  const sigBuf = loadAssetBuffer('img_p0_4.png');

  const tier = getOfficialLetterDensityTier(data);
  const cfg = getDocxDensityConfig(tier);

  const headerRow = new TableRow({
    children: [
      new TableCell({
        width: { size: 18, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: CELL_BORDER },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: jataBuf
              ? [
                  new ImageRun({
                    data: jataBuf,
                    transformation: { width: Math.round(cfg.logoH * 1.23), height: cfg.logoH },
                    type: 'png',
                  }),
                ]
              : [],
          }),
        ],
      }),
      new TableCell({
        width: { size: 64, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: CELL_BORDER },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'SEKOLAH MENENGAH KEBANGSAAN TERIANG HILIR',
                bold: true,
                size: cfg.bodySizeHalfPt + 3,
                font: 'Times New Roman',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'Simpang Durian 72400 Jelebu, N. Sembilan',
                size: cfg.bodySizeHalfPt,
                font: 'Times New Roman',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'Kod Sekolah : NEE0028',
                size: cfg.bodySizeHalfPt,
                font: 'Times New Roman',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: 'TEL : 06-4914411',
                size: cfg.bodySizeHalfPt,
                font: 'Times New Roman',
              }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: 18, type: WidthType.PERCENTAGE },
        borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: CELL_BORDER },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: smkthBuf
              ? [
                  new ImageRun({
                    data: smkthBuf,
                    transformation: { width: cfg.logoH, height: cfg.logoH },
                    type: 'png',
                  }),
                ]
              : [],
          }),
        ],
      }),
    ],
  });

  const letterHeaderTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow],
  });

  const quadrantTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: {
              top: CELL_BORDER,
              bottom: CELL_BORDER,
              left: CELL_BORDER,
              right: CELL_BORDER,
            },
            margins: {
              top: cfg.cellPadV,
              bottom: cfg.cellPadV,
              left: cfg.cellPadH,
              right: cfg.cellPadH,
            },
            children: makeQuadrantParagraphs('PENGURUSAN DAN PENTADBIRAN', data.pengurusan, cfg),
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: {
              top: CELL_BORDER,
              bottom: CELL_BORDER,
              left: CELL_BORDER,
              right: CELL_BORDER,
            },
            margins: {
              top: cfg.cellPadV,
              bottom: cfg.cellPadV,
              left: cfg.cellPadH,
              right: cfg.cellPadH,
            },
            children: makeQuadrantParagraphs('KURIKULUM', data.kurikulum, cfg),
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: {
              top: CELL_BORDER,
              bottom: CELL_BORDER,
              left: CELL_BORDER,
              right: CELL_BORDER,
            },
            margins: {
              top: cfg.cellPadV,
              bottom: cfg.cellPadV,
              left: cfg.cellPadH,
              right: cfg.cellPadH,
            },
            children: makeQuadrantParagraphs('HAL EHWAL MURID', data.hem, cfg),
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: {
              top: CELL_BORDER,
              bottom: CELL_BORDER,
              left: CELL_BORDER,
              right: CELL_BORDER,
            },
            margins: {
              top: cfg.cellPadV,
              bottom: cfg.cellPadV,
              left: cfg.cellPadH,
              right: cfg.cellPadH,
            },
            children: makeQuadrantParagraphs('KOKURIKULUM', data.kokurikulum, cfg),
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 width (210mm) in twips
              height: 16838, // A4 height (297mm) in twips
            },
            margin: {
              top: cfg.marginTop,
              bottom: cfg.marginBottom,
              left: cfg.marginSide,
              right: cfg.marginSide,
            },
          },
        },
        children: [
          letterHeaderTable,

          // Ruj. Kami & Tarikh right-offset block
          new Paragraph({
            spacing: { before: cfg.blockAfter },
            indent: { left: 5200 },
            children: [
              new TextRun({ text: `Ruj. Kami   : ${data.rujKami}`, size: cfg.bodySizeHalfPt, font: 'Arial' }),
            ],
          }),
          new Paragraph({
            spacing: { after: cfg.blockAfter },
            indent: { left: 5200 },
            children: [
              new TextRun({ text: `Tarikh        : ${data.tarikh}`, size: cfg.bodySizeHalfPt, font: 'Arial' }),
            ],
          }),

          // Recipient Address
          new Paragraph({
            children: [
              new TextRun({ text: data.teacherName, bold: true, size: cfg.bodySizeHalfPt, font: 'Arial' }),
            ],
          }),
          new Paragraph({
            children: [new TextRun({ text: 'SMK TERIANG HILIR,', size: cfg.bodySizeHalfPt, font: 'Arial' })],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: 'Jalan Kg Sg Buloh Simpang Durian,', size: cfg.bodySizeHalfPt, font: 'Arial' }),
            ],
          }),
          new Paragraph({
            children: [new TextRun({ text: '72400 Jelebu,', size: cfg.bodySizeHalfPt, font: 'Arial' })],
          }),
          new Paragraph({
            spacing: { after: cfg.blockAfter },
            children: [new TextRun({ text: 'Negeri Sembilan.', size: cfg.bodySizeHalfPt, font: 'Arial' })],
          }),

          // Salutation & Subject
          new Paragraph({
            children: [new TextRun({ text: 'Tuan / Puan,', size: cfg.bodySizeHalfPt, font: 'Arial' })],
          }),
          new Paragraph({
            spacing: { after: cfg.blockAfter },
            children: [
              new TextRun({
                text: 'PELANTIKAN TUGAS TUGAS RASMI BAGI TAHUN 2027',
                bold: true,
                size: cfg.bodySizeHalfPt,
                font: 'Arial',
              }),
            ],
          }),

          // Paragraph 1
          new Paragraph({
            spacing: { after: Math.round(cfg.blockAfter * 0.85) },
            children: [
              new TextRun({
                text: LETTER_PARA_1,
                size: cfg.bodySizeHalfPt,
                font: 'Arial',
              }),
            ],
          }),

          // Paragraph 2
          new Paragraph({
            spacing: { after: cfg.blockAfter },
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: `2.       ${LETTER_PARA_2}`,
                size: cfg.bodySizeHalfPt,
                font: 'Arial',
              }),
            ],
          }),

          quadrantTable,

          // Paragraph 3
          new Paragraph({
            spacing: { before: cfg.blockAfter, after: Math.round(cfg.blockAfter * 0.85) },
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: `3.       ${LETTER_PARA_3}`,
                size: cfg.bodySizeHalfPt,
                font: 'Arial',
              }),
            ],
          }),

          // Paragraph 4
          new Paragraph({
            spacing: { after: cfg.blockAfter },
            alignment: AlignmentType.JUSTIFIED,
            children: [
              new TextRun({
                text: `4.       ${LETTER_PARA_4}`,
                size: cfg.bodySizeHalfPt,
                font: 'Arial',
              }),
            ],
          }),

          // Closing
          new Paragraph({
            children: [new TextRun({ text: 'Sekian, terima kasih.', size: cfg.bodySizeHalfPt, font: 'Arial' })],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: '“BERKHIDMAT UNTUK NEGARA”',
                bold: true,
                size: cfg.bodySizeHalfPt,
                font: 'Arial',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 20 },
            children: [
              new TextRun({ text: 'Saya yang menjalankan amanah,', size: cfg.bodySizeHalfPt, font: 'Arial' }),
            ],
          }),

          // Signature Image
          new Paragraph({
            children: sigBuf
              ? [
                  new ImageRun({
                    data: sigBuf,
                    transformation: { width: Math.round(cfg.sigH * 1.75), height: cfg.sigH },
                    type: 'png',
                  }),
                ]
              : [],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'NORLEILA BINTI ISMAIL',
                bold: true,
                size: cfg.bodySizeHalfPt,
                font: 'Arial',
              }),
            ],
          }),
          new Paragraph({
            children: [new TextRun({ text: 'Pengetua', size: cfg.bodySizeHalfPt, font: 'Arial' })],
          }),
          new Paragraph({
            spacing: { after: Math.max(80, cfg.blockAfter) },
            children: [new TextRun({ text: 'SMK Teriang Hilir', size: cfg.bodySizeHalfPt, font: 'Arial' })],
          }),
          new Paragraph({
            children: [new TextRun({ text: 'Sk.      Fail Peribadi', size: cfg.bodySizeHalfPt, font: 'Arial' })],
          }),
        ],
      },
    ],
  });

  return await Packer.toBuffer(doc);
}

export async function generateOfficialLettersZipBuffer(
  letters: OfficialLetterData[]
): Promise<Buffer> {
  const zip = new JSZip();
  for (let i = 0; i < letters.length; i++) {
    const item = letters[i];
    const buf = await generateOfficialLetterDocxBuffer(item);
    const safeName = item.teacherName
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    zip.file(`${String(item.bilManual).padStart(2, '0')}_Surat_Lantikan_${safeName}_2027.docx`, buf);
  }
  return await zip.generateAsync({ type: 'nodebuffer' });
}

export async function generateOfficialLettersPdfZipBuffer(
  letters: OfficialLetterData[]
): Promise<Buffer> {
  const zip = new JSZip();
  for (let i = 0; i < letters.length; i++) {
    const item = letters[i];
    const buf = await generateOfficialLetterPdfBuffer(item);
    const safeName = item.teacherName
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    zip.file(`${String(item.bilManual).padStart(2, '0')}_Surat_Lantikan_${safeName}_2027.pdf`, buf);
  }
  return await zip.generateAsync({ type: 'nodebuffer' });
}

// Legacy compatibility wrapper for acceptance test suite & saved draft downloads
export async function generateLetterDocxBuffer(letter: LetterRecordForExport): Promise<Buffer> {
  const bodyLines = (letter.rendered_body || '').split(/\n+/).filter(Boolean);
  return generateOfficialLetterDocxBuffer({
    teacherId: letter.id,
    bilManual: 1,
    teacherName: letter.recipient_name,
    jawatanHakiki: letter.recipient_jawatan,
    gred: '',
    rujKami: letter.reference_number || 'SMKTH. 800-1/9/1(   )',
    tarikh: letter.letter_date || '',
    pengurusan: [letter.portfolio_title],
    kurikulum: bodyLines.slice(0, 1),
    hem: ['-'],
    kokurikulum: ['-'],
  });
}

export async function generateLetterPdfBuffer(letter: LetterRecordForExport): Promise<Buffer> {
  const bodyLines = (letter.rendered_body || '').split(/\n+/).filter(Boolean);
  return generateOfficialLetterPdfBuffer({
    teacherId: letter.id,
    bilManual: 1,
    teacherName: letter.recipient_name,
    jawatanHakiki: letter.recipient_jawatan,
    gred: '',
    rujKami: letter.reference_number || 'SMKTH. 800-1/9/1(   )',
    tarikh: letter.letter_date || '',
    pengurusan: [letter.portfolio_title],
    kurikulum: bodyLines.slice(0, 1),
    hem: ['-'],
    kokurikulum: ['-'],
  });
}

export async function generateLettersZipBuffer(letters: LetterRecordForExport[]): Promise<Buffer> {
  const zip = new JSZip();
  for (let i = 0; i < letters.length; i++) {
    const letter = letters[i];
    const buf = await generateLetterDocxBuffer(letter);
    const safeName = letter.recipient_name
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40);
    zip.file(`${String(i + 1).padStart(2, '0')}_${safeName}.docx`, buf);
  }
  return await zip.generateAsync({ type: 'nodebuffer' });
}
