import ExcelJS from 'exceljs';
import { getDb } from './db.ts';

export type ExportCategory =
  | 'teachers'
  | 'staff'
  | 'committees'
  | 'portfolios'
  | 'duties'
  | 'events'
  | 'orgchart';

export type ExportFormat = 'xlsx' | 'csv' | 'json';

interface ExportDataset {
  sheetName: string;
  filePrefix: string;
  columns: Array<{ header: string; key: string; width?: number }>;
  rows: Array<Record<string, unknown>>;
}

export function buildExportDataset(category: ExportCategory): ExportDataset {
  const db = getDb();

  switch (category) {
    case 'teachers': {
      const rows = db
        .prepare(
          `SELECT bil_manual, full_name, COALESCE(original_name, full_name) as original_name,
                  verified_name, jawatan_hakiki, gred, opsyen, unit_bidang, panitia_list,
                  verification_status, source_page_pdf, source_page_printed, source_section
           FROM teachers ORDER BY bil_manual ASC`
        )
        .all() as Array<Record<string, unknown>>;
      return {
        sheetName: 'Senarai Guru 2027',
        filePrefix: 'SMKTH2027_Guru',
        columns: [
          { header: 'Bil', key: 'bil_manual', width: 8 },
          { header: 'Nama Penuh', key: 'full_name', width: 38 },
          { header: 'original_name', key: 'original_name', width: 38 },
          { header: 'verified_name', key: 'verified_name', width: 38 },
          { header: 'Jawatan Hakiki', key: 'jawatan_hakiki', width: 30 },
          { header: 'Gred', key: 'gred', width: 12 },
          { header: 'Opsyen', key: 'opsyen', width: 26 },
          { header: 'Unit/Bidang', key: 'unit_bidang', width: 24 },
          { header: 'Panitia', key: 'panitia_list', width: 28 },
          { header: 'Status Pengesahan', key: 'verification_status', width: 20 },
          { header: 'Halaman PDF', key: 'source_page_pdf', width: 14 },
          { header: 'Halaman Bercetak', key: 'source_page_printed', width: 16 },
          { header: 'Seksyen Sumber', key: 'source_section', width: 32 },
        ],
        rows,
      };
    }

    case 'staff': {
      const rows = db
        .prepare(
          `SELECT bil_manual, full_name, COALESCE(original_name, full_name) as original_name,
                  verified_name, jawatan, gred, unit, verification_status,
                  source_page_pdf, source_page_printed, source_section
           FROM staff ORDER BY bil_manual ASC`
        )
        .all() as Array<Record<string, unknown>>;
      return {
        sheetName: 'Staf Sokongan AKP',
        filePrefix: 'SMKTH2027_Staf_AKP',
        columns: [
          { header: 'Bil', key: 'bil_manual', width: 8 },
          { header: 'Nama Penuh', key: 'full_name', width: 38 },
          { header: 'original_name', key: 'original_name', width: 38 },
          { header: 'verified_name', key: 'verified_name', width: 38 },
          { header: 'Jawatan', key: 'jawatan', width: 34 },
          { header: 'Gred', key: 'gred', width: 14 },
          { header: 'Unit', key: 'unit', width: 22 },
          { header: 'Status Pengesahan', key: 'verification_status', width: 20 },
          { header: 'Halaman PDF', key: 'source_page_pdf', width: 14 },
          { header: 'Halaman Bercetak', key: 'source_page_printed', width: 16 },
          { header: 'Seksyen Sumber', key: 'source_section', width: 34 },
        ],
        rows,
      };
    }

    case 'committees': {
      const rows = db
        .prepare(
          `SELECT c.code, c.name, c.category, c.standard_code,
                  cm.role_title, cm.member_name_verbatim,
                  COALESCE(cm.original_name, cm.member_name_verbatim) as original_name,
                  cm.verified_name, cm.verification_status,
                  c.source_page_pdf, c.source_page_printed, c.source_section
           FROM committees c
           LEFT JOIN committee_members cm ON cm.committee_id = c.id
           ORDER BY c.source_page_pdf ASC, c.code ASC`
        )
        .all() as Array<Record<string, unknown>>;
      return {
        sheetName: 'Jawatankuasa & Ahli',
        filePrefix: 'SMKTH2027_Jawatankuasa',
        columns: [
          { header: 'Kod', key: 'code', width: 14 },
          { header: 'Nama Jawatankuasa', key: 'name', width: 42 },
          { header: 'Kategori', key: 'category', width: 24 },
          { header: 'Peranan Ahli', key: 'role_title', width: 24 },
          { header: 'Nama Ahli Verbatim', key: 'member_name_verbatim', width: 38 },
          { header: 'original_name', key: 'original_name', width: 38 },
          { header: 'verified_name', key: 'verified_name', width: 38 },
          { header: 'Status Pengesahan', key: 'verification_status', width: 20 },
          { header: 'Halaman PDF', key: 'source_page_pdf', width: 14 },
          { header: 'Halaman Bercetak', key: 'source_page_printed', width: 16 },
          { header: 'Seksyen Sumber', key: 'source_section', width: 34 },
        ],
        rows,
      };
    }

    case 'portfolios': {
      const rows = db
        .prepare(
          `SELECT COALESCE(t.full_name, s.full_name, '-') as holder_name,
                  COALESCE(t.original_name, s.original_name, t.full_name, s.full_name, '-') as original_name,
                  COALESCE(t.verified_name, s.verified_name) as verified_name,
                  tp.portfolio_title, tp.category, tp.unit_name,
                  tp.verification_status, tp.source_page_pdf, tp.source_page_printed, tp.source_section
           FROM teacher_portfolios tp
           LEFT JOIN teachers t ON t.id = tp.teacher_id
           LEFT JOIN staff s ON s.id = tp.staff_id
           ORDER BY tp.source_page_pdf ASC`
        )
        .all() as Array<Record<string, unknown>>;
      return {
        sheetName: 'Portfolio Guru',
        filePrefix: 'SMKTH2027_Portfolio',
        columns: [
          { header: 'Pemegang Portfolio', key: 'holder_name', width: 38 },
          { header: 'original_name', key: 'original_name', width: 38 },
          { header: 'verified_name', key: 'verified_name', width: 38 },
          { header: 'Portfolio / Jawatan', key: 'portfolio_title', width: 44 },
          { header: 'Kategori', key: 'category', width: 24 },
          { header: 'Unit', key: 'unit_name', width: 20 },
          { header: 'Status Pengesahan', key: 'verification_status', width: 20 },
          { header: 'Halaman PDF', key: 'source_page_pdf', width: 14 },
          { header: 'Halaman Bercetak', key: 'source_page_printed', width: 16 },
          { header: 'Seksyen Sumber', key: 'source_section', width: 34 },
        ],
        rows,
      };
    }

    case 'duties': {
      const rows = db
        .prepare(
          `SELECT c.code as committee_code, c.name as committee_name,
                  COALESCE(t.original_name, t.full_name) as original_name,
                  t.verified_name,
                  td.duty_order, td.duty_text, td.verification_status,
                  td.source_page_pdf, td.source_page_printed, td.source_section
           FROM teacher_duties td
           LEFT JOIN committees c ON c.id = td.committee_id
           LEFT JOIN teachers t ON t.id = td.teacher_id
           ORDER BY td.source_page_pdf ASC, td.duty_order ASC`
        )
        .all() as Array<Record<string, unknown>>;
      return {
        sheetName: 'Senarai Tugas Rasmi',
        filePrefix: 'SMKTH2027_Senarai_Tugas',
        columns: [
          { header: 'Kod Jawatankuasa', key: 'committee_code', width: 16 },
          { header: 'Nama Jawatankuasa', key: 'committee_name', width: 38 },
          { header: 'original_name', key: 'original_name', width: 30 },
          { header: 'verified_name', key: 'verified_name', width: 30 },
          { header: 'Bil Tugas', key: 'duty_order', width: 10 },
          { header: 'Keterangan Tugas', key: 'duty_text', width: 65 },
          { header: 'Status Pengesahan', key: 'verification_status', width: 20 },
          { header: 'Halaman PDF', key: 'source_page_pdf', width: 14 },
          { header: 'Halaman Bercetak', key: 'source_page_printed', width: 16 },
          { header: 'Seksyen Sumber', key: 'source_section', width: 32 },
        ],
        rows,
      };
    }

    case 'events': {
      const rows = db
        .prepare(
          `SELECT title, event_type, unit_category, start_date, end_date, date_label_verbatim,
                  coordinator as original_name,
                  CASE WHEN verification_status = 'Disahkan' THEN coordinator ELSE NULL END as verified_name,
                  secretary, notes, verification_status,
                  source_page_pdf, source_page_printed, source_section
           FROM school_events
           ORDER BY COALESCE(start_date, '2027-12-31') ASC, source_page_pdf ASC`
        )
        .all() as Array<Record<string, unknown>>;
      return {
        sheetName: 'Takwim Sekolah 2027',
        filePrefix: 'SMKTH2027_Takwim',
        columns: [
          { header: 'Aktiviti / Acara', key: 'title', width: 42 },
          { header: 'Jenis', key: 'event_type', width: 18 },
          { header: 'Unit', key: 'unit_category', width: 18 },
          { header: 'Tarikh Mula', key: 'start_date', width: 14 },
          { header: 'Tarikh Tamat', key: 'end_date', width: 14 },
          { header: 'Tarikh Verbatim', key: 'date_label_verbatim', width: 26 },
          { header: 'original_name (Penyelaras)', key: 'original_name', width: 30 },
          { header: 'verified_name', key: 'verified_name', width: 30 },
          { header: 'Setiausaha', key: 'secretary', width: 28 },
          { header: 'Status Pengesahan', key: 'verification_status', width: 20 },
          { header: 'Halaman PDF', key: 'source_page_pdf', width: 14 },
          { header: 'Halaman Bercetak', key: 'source_page_printed', width: 16 },
          { header: 'Seksyen Sumber', key: 'source_section', width: 32 },
        ],
        rows,
      };
    }

    case 'orgchart': {
      const rows = db
        .prepare(
          `SELECT op.chart_type, op.tier_level, op.sort_order, op.position_title,
                  op.holder_name, COALESCE(op.original_name, op.holder_name) as original_name,
                  op.verified_name, parent.position_title as parent_position,
                  op.verification_status, op.source_page_pdf, op.source_page_printed, op.source_section
           FROM organizational_positions op
           LEFT JOIN organizational_positions parent ON parent.id = op.parent_id
           ORDER BY op.chart_type ASC, op.tier_level ASC, op.sort_order ASC`
        )
        .all() as Array<Record<string, unknown>>;
      return {
        sheetName: 'Carta Organisasi 2027',
        filePrefix: 'SMKTH2027_Carta_Organisasi',
        columns: [
          { header: 'Jenis Carta', key: 'chart_type', width: 16 },
          { header: 'Aras Hierarki', key: 'tier_level', width: 14 },
          { header: 'Jawatan', key: 'position_title', width: 36 },
          { header: 'Melapor Kepada', key: 'parent_position', width: 30 },
          { header: 'Nama Pemegang Jawatan', key: 'holder_name', width: 38 },
          { header: 'original_name', key: 'original_name', width: 38 },
          { header: 'verified_name', key: 'verified_name', width: 38 },
          { header: 'Status Pengesahan', key: 'verification_status', width: 20 },
          { header: 'Halaman PDF', key: 'source_page_pdf', width: 14 },
          { header: 'Halaman Bercetak', key: 'source_page_printed', width: 16 },
          { header: 'Seksyen Sumber', key: 'source_section', width: 34 },
        ],
        rows,
      };
    }
  }
}

function escapeCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function generateExportFile(
  category: ExportCategory,
  format: ExportFormat
): Promise<{
  buffer: Buffer;
  contentType: string;
  filename: string;
  rowCount: number;
}> {
  const dataset = buildExportDataset(category);

  if (format === 'json') {
    const payload = {
      school: 'SMK TERIANG HILIR (NEE0028)',
      year: 2027,
      category,
      exportedAt: new Date().toISOString(),
      totalRows: dataset.rows.length,
      records: dataset.rows,
    };
    return {
      buffer: Buffer.from(JSON.stringify(payload, null, 2), 'utf8'),
      contentType: 'application/json; charset=utf-8',
      filename: `${dataset.filePrefix}.json`,
      rowCount: dataset.rows.length,
    };
  }

  if (format === 'csv') {
    const headerLine = dataset.columns.map((c) => escapeCsvCell(c.header)).join(',');
    const bodyLines = dataset.rows.map((row) =>
      dataset.columns.map((c) => escapeCsvCell(row[c.key])).join(',')
    );
    const csvContent = `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
    return {
      buffer: Buffer.from(csvContent, 'utf8'),
      contentType: 'text/csv; charset=utf-8',
      filename: `${dataset.filePrefix}.csv`,
      rowCount: dataset.rows.length,
    };
  }

  // XLSX via ExcelJS
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'e-MANUAL360 AI — SMK Teriang Hilir 2027';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(dataset.sheetName);

  sheet.columns = dataset.columns.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width || 24,
  }));

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0C1F44' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };

  for (const row of dataset.rows) {
    sheet.addRow(row);
  }

  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  const arrayBuf = await workbook.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(arrayBuf),
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename: `${dataset.filePrefix}.xlsx`,
    rowCount: dataset.rows.length,
  };
}
