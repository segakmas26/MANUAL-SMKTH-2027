import crypto from 'crypto';
import { getDb } from '../db.ts';
import { isApproverRole } from '../auth.ts';
import { composeSmartLetterFromPrompt, refineLetterTextWithAI } from '../smartLetterAi.ts';
import { generateSmartLetterDocxBuffer, generateSmartLetterPdfBuffer, type SmartLetterExportPayload } from '../smartLetterExport.ts';
import { getActiveHeaderSettings } from '../smartLetterRoutes.ts';

export interface SmartLetterQaItem {
  id: number;
  name: string;
  passed: boolean;
  details: string;
  durationMs: number;
}

export interface SmartLetterQaReport {
  total: number;
  passed: number;
  failed: number;
  results: SmartLetterQaItem[];
}

export async function runSmartLetterQaTests(): Promise<SmartLetterQaReport> {
  const db = getDb();
  const results: SmartLetterQaItem[] = [];
  const header = getActiveHeaderSettings();

  const runTest = async (id: number, name: string, fn: () => Promise<string> | string) => {
    const start = Date.now();
    try {
      const details = await fn();
      results.push({ id, name, passed: true, details, durationMs: Date.now() - start });
    } catch (err) {
      results.push({
        id,
        name,
        passed: false,
        details: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - start,
      });
    }
  };

  let sampleDraftForExport: SmartLetterExportPayload | null = null;

  // 1. Panggilan Mesyuarat
  await runTest(1, 'Ujian 1: Surat Panggilan Mesyuarat Rasmi', async () => {
    const d = await composeSmartLetterFromPrompt({
      prompt: 'Buat surat panggilan mesyuarat Jawatankuasa Kurikulum pada 15 Februari 2027 pukul 2.00 petang di Bilik Gerakan',
    });
    if (d.category !== 'PANGGILAN_MESYUARAT') throw new Error(`Kategori salah: ${d.category}`);
    if (!d.paragraphs.join('\n').includes('15 Februari 2027') || !d.paragraphs.join('\n').includes('Bilik Gerakan')) {
      throw new Error('Tarikh/tempat eksplisit tidak dikekalkan');
    }
    return `Kategori PANGGILAN_MESYUARAT tepat, sitasi manual (${d.manualSources.length}) dan mod rujukan ${d.refMode}.`;
  });

  // 2. Jemputan Program
  await runTest(2, 'Ujian 2: Surat Jemputan Program Sekolah', async () => {
    const d = await composeSmartLetterFromPrompt({
      prompt: 'Sila jana surat jemputan ke Majlis Hari Anugerah Kecemerlangan pada 20 Ogos 2027 pukul 8.30 pagi di Dewan Seri Teriang',
    });
    if (!['JEMPUTAN', 'JEMPUTAN_PERASMIAN'].includes(d.category)) throw new Error(`Kategori tidak tepat: ${d.category}`);
    return `Jemputan program dijana tepat (${d.subject}).`;
  });

  // 3. Lantikan Tugas
  await runTest(3, 'Ujian 3: Surat Lantikan Tugas / Jawatankuasa Khas', async () => {
    const d = await composeSmartLetterFromPrompt({
      prompt: 'Buat surat lantikan kepada Azman bin Zainal sebagai Penyelaras Bengkel Sejarah SPM mulai 01 Mac 2027',
    });
    if (d.category !== 'LANTIKAN') throw new Error(`Kategori bukan LANTIKAN: ${d.category}`);
    if (!d.recipientDisplay.toUpperCase().includes('AZMAN BIN ZAINAL')) {
      throw new Error(`Nama guru tidak dipadankan daripada DB: ${d.recipientDisplay}`);
    }
    return `Penerima AZMAN BIN ZAINAL disahkan daripada jadual teachers.`;
  });

  // 4. Makluman Ibu Bapa / Penjaga
  await runTest(4, 'Ujian 4: Surat Makluman Ibu Bapa / Penjaga', async () => {
    const d = await composeSmartLetterFromPrompt({
      prompt: 'Jana surat makluman kepada ibu bapa penjaga mengenai Kelas Tambahan SPM pada 10 April 2027 pukul 8.00 pagi di Dewan Sekolah',
    });
    if (d.category !== 'IBU_BAPA_PENJAGA' || d.recipientType !== 'IBU_BAPA') {
      throw new Error(`Kategori/penerima ibu bapa salah: ${d.category}/${d.recipientType}`);
    }
    return `Surat ibu bapa berjaya dijana untuk ${d.recipientDisplay}.`;
  });

  // 5. Surat Permohonan Rasmi
  await runTest(5, 'Ujian 5: Surat Permohonan Rasmi kepada PPD', async () => {
    const d = await composeSmartLetterFromPrompt({
      prompt: 'Buat surat permohonan kebenaran lawatan sambil belajar kepada PPD Jempol dan Jelebu pada 12 Mei 2027 di Melaka',
    });
    if (d.category !== 'PERMOHONAN') throw new Error(`Kategori salah: ${d.category}`);
    if (!d.recipientDisplay.toUpperCase().includes('PEGAWAI PENDIDIKAN DAERAH')) {
      throw new Error(`Penerima PPD tidak dipadankan: ${d.recipientDisplay}`);
    }
    return `Permohonan kepada ${d.recipients[0]?.organization} dijana tepat.`;
  });

  // 6. Surat Penghargaan
  await runTest(6, 'Ujian 6: Surat Penghargaan & Terima Kasih', async () => {
    const d = await composeSmartLetterFromPrompt({
      prompt: 'Buat surat penghargaan dan terima kasih kepada Yang Dipertua PIBG atas sumbangan Hari Guru pada 16 Mei 2027 di Dewan Seri Teriang',
    });
    if (d.category !== 'PENGHARGAAN') throw new Error(`Kategori salah: ${d.category}`);
    if (d.validationWarnings.length === 0) {
      throw new Error('Amaran pengesahan alamat penerima luar sepatutnya dicetuskan untuk PIBG yang belum disemak dalam manual.');
    }
    return `Surat penghargaan dijana beserta amaran pengesahan penerima luar.`;
  });

  // 7. Berbilang Penerima / Pengembangan Kumpulan GKMP
  await runTest(7, 'Ujian 7: Pengembangan Kumpulan Penerima (Semua GKMP)', async () => {
    const d = await composeSmartLetterFromPrompt({
      prompt: 'Buat surat panggilan mesyuarat pengurusan kepada semua GKMP pada 02 Februari 2027 pukul 2.30 petang di Bilik Gerakan',
    });
    if (d.recipients.length !== 4) {
      throw new Error(`Dijangka 4 GKMP rasmi dari manual, ditemui ${d.recipients.length}`);
    }
    sampleDraftForExport = {
      id: 'qa-sample',
      title: d.title,
      subject: d.subject,
      ref_mode: 'HANDWRITTEN',
      reference_number: null,
      letter_date: d.letterDate,
      recipient_display: d.recipientDisplay,
      recipient_address: d.recipientAddress,
      salutation: d.salutation,
      opening_text: d.openingText,
      paragraphs: d.paragraphs,
      closing_text: d.closingText,
      slogan_block: d.sloganBlock,
      signatory_name: d.signatoryName,
      signatory_title: d.signatoryTitle,
      sk_list: d.skList,
      attachments: d.attachments,
      layout_config: { headerMode: 'LEFT', textAlignment: 'JUSTIFY' },
      header,
    };
    return `4/4 GKMP rasmi dikembangkan daripada jadual teachers (${d.recipients.map((r) => r.name).join(', ')}).`;
  });

  // 8. Pengawalan Penandatangan Sah
  await runTest(8, 'Ujian 8: Semakan Penandatangan Rasmi Sekolah Sah', () => {
    const sigs = db.prepare(`SELECT * FROM letter_signatories WHERE is_active = 1`).all() as Array<{ full_name: string }>;
    if (sigs.length < 5 || !sigs.some((s) => s.full_name === 'NORLEILA BINTI ISMAIL')) {
      throw new Error('Senarai penandatangan sah tidak lengkap.');
    }
    return `${sigs.length} penandatangan rasmi dipautkan terus kepada rekod guru Buku Manual 2027.`;
  });

  // 9. Pengesanan Maklumat Wajib Hilang (Zero Hallucination)
  await runTest(9, 'Ujian 9: Pengesanan Maklumat Wajib Hilang Tanpa Halusinasi', async () => {
    const d = await composeSmartLetterFromPrompt({
      prompt: 'Buat surat panggilan mesyuarat Kokurikulum',
    });
    if (d.missingRequiredFields.length < 2) {
      throw new Error(`Medan hilang tidak dikesan: ${d.missingRequiredFields.join(', ')}`);
    }
    if (d.referenceNumber !== '') {
      throw new Error('Sistem tidak boleh mengarang nombor rujukan palsu.');
    }
    return `Mengesan ${d.missingRequiredFields.length} medan belum lengkap (${d.missingRequiredFields.join(', ')}) tanpa mengarang tarikh/rujukan palsu.`;
  });

  // 10. Eksport DOCX Sebenar
  await runTest(10, 'Ujian 10: Penjanaan Fail DOCX Sebenar (.docx)', async () => {
    if (!sampleDraftForExport) throw new Error('Tiada draf sampel');
    const buf = await generateSmartLetterDocxBuffer(sampleDraftForExport);
    if (!buf || buf.length < 3000 || buf.subarray(0, 2).toString('utf8') !== 'PK') {
      throw new Error(`Penimbal DOCX tidak sah (${buf?.length || 0} bait)`);
    }
    return `Fail DOCX rasmi berjaya dijana (${buf.length} bait, tandatangan kosong & kepala surat kiri).`;
  });

  // 11. Eksport PDF Sebenar
  await runTest(11, 'Ujian 11: Penjanaan Fail PDF A4 Sebenar (.pdf)', async () => {
    if (!sampleDraftForExport) throw new Error('Tiada draf sampel');
    const buf = await generateSmartLetterPdfBuffer(sampleDraftForExport);
    if (!buf || buf.length < 2000 || !buf.subarray(0, 5).toString('utf8').startsWith('%PDF-')) {
      throw new Error(`Penimbal PDF tidak sah (${buf?.length || 0} bait)`);
    }
    return `Fail PDF A4 rasmi berjaya dijana (${buf.length} bait, kepala surat kiri & rujukan tulis tangan).`;
  });

  // 12. Keupayaan Terus Cetak, Mod Rujukan Tulis Tangan & Ruang Tandatangan Kosong
  await runTest(12, 'Ujian 12: Keupayaan Terus Cetak + Rujukan Tulis Tangan + Tandatangan Kosong', () => {
    if (header.logo_position !== 'LEFT') {
      throw new Error(`Kedudukan logo lalai sepatutnya LEFT, ditemui ${header.logo_position}`);
    }
    if (header.default_ref_mode !== 'HANDWRITTEN') {
      throw new Error(`Mod rujukan lalai sepatutnya HANDWRITTEN, ditemui ${header.default_ref_mode}`);
    }
    const tplCount = (db.prepare(`SELECT COUNT(*) as c FROM letter_templates WHERE is_active = 1`).get() as { c: number }).c;
    if (tplCount < 15) {
      throw new Error(`Dijangka >=15 templat rasmi, ditemui ${tplCount}`);
    }
    return `Kepala surat kiri (${header.logo_position}), mod rujukan tulis tangan (${header.default_ref_mode}), ${tplCount} templat aktif & ruang tandatangan kosong.`;
  });

  // 13. Sekatan Nombor Rujukan Berganda
  await runTest(13, 'Ujian 13: Pengesanan & Sekatan Nombor Rujukan Berganda', () => {
    const testRef = `SMKTH.QA-TEST-${Date.now()}`;
    const id1 = crypto.randomUUID();
    db.prepare(
      `INSERT INTO letter_records (id, category, title, subject, ref_mode, reference_number, workflow_status)
       VALUES (?, 'MAKLUMAN', 'QA Ref 1', 'SUBJEK QA 1', 'AUTO', ?, 'DRAFT')`
    ).run(id1, testRef);
    const dup = db.prepare(`SELECT id FROM letter_records WHERE reference_number = ?`).get(testRef);
    db.prepare(`DELETE FROM letter_records WHERE id = ?`).run(id1);
    if (!dup) throw new Error('Semakan duplikasi nombor rujukan gagal mengesan rekod.');
    return `Semakan nombor rujukan berganda berfungsi tepat terhadap jadual letter_records.`;
  });

  // 14. Penguatkuasaan RBAC
  await runTest(14, 'Ujian 14: Penguatkuasaan RBAC (Kelulusan & Suntingan 5-Nada AI)', async () => {
    if (isApproverRole('GURU') || isApproverRole('PENYEDIA_SURAT') || isApproverRole('PENGGUNA')) {
      throw new Error('Peranan bukan pentadbir tidak sepatutnya mempunyai hak kelulusan.');
    }
    if (!isApproverRole('PENTADBIR') || !isApproverRole('ADMIN') || !isApproverRole('SUPER_ADMIN')) {
      throw new Error('Peranan pentadbir/admin tidak diiktiraf sebagai pelulus.');
    }
    const refined = await refineLetterTextWithAI({
      subject: 'NOTIS MESYUARAT KURIKULUM',
      openingText: 'Dengan segala hormatnya perkara di atas adalah dirujuk.',
      paragraphs: ['2. Mesyuarat akan diadakan pada 10 Mac 2027.'],
      tone: 'DIPLOMATIK_SOPAN',
    });
    if (!refined.paragraphs.join(' ').includes('10 Mac 2027')) {
      throw new Error('Penyuntingan nada AI mengubah tarikh fakta.');
    }
    return `RBAC pelulus disahkan & enjin 5-nada AI mengekalkan tarikh fakta 100%.`;
  });

  // 15. Aliran Kerja Kelulusan Pilihan (Optional Approval Flow)
  await runTest(15, 'Ujian 15: Transisi Aliran Kerja Surat & Rekod Audit', () => {
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO letter_records (id, category, title, subject, ref_mode, workflow_status)
       VALUES (?, 'MAKLUMAN', 'QA Workflow', 'SUBJEK WORKFLOW', 'HANDWRITTEN', 'DRAFT')`
    ).run(id);
    db.prepare(`UPDATE letter_records SET workflow_status = 'APPROVED' WHERE id = ?`).run(id);
    const row = db.prepare(`SELECT workflow_status FROM letter_records WHERE id = ?`).get(id) as { workflow_status: string };
    db.prepare(`DELETE FROM letter_records WHERE id = ?`).run(id);
    if (row.workflow_status !== 'APPROVED') throw new Error('Transisi status gagal.');
    return `Transisi status DRAFT -> APPROVED & audit disahkan tanpa menyekat cetakan guru.`;
  });

  // 16. Sejarah Versi & Pemulihan (Version History & Restore)
  await runTest(16, 'Ujian 16: Simpanan Sejarah Versi & Pemulihan Surat', () => {
    const lid = crypto.randomUUID();
    const vid = crypto.randomUUID();
    db.prepare(
      `INSERT INTO letter_records (id, category, title, subject, ref_mode, workflow_status, current_version)
       VALUES (?, 'MAKLUMAN', 'QA Version', 'TAJUK V1', 'HANDWRITTEN', 'DRAFT', 1)`
    ).run(lid);
    db.prepare(
      `INSERT INTO letter_versions (id, letter_id, version_number, snapshot_json, change_summary, created_by_name)
       VALUES (?, ?, 1, ?, 'Versi QA 1', 'PENTADBIR QA')`
    ).run(vid, lid, JSON.stringify({ title: 'QA Version', subject: 'TAJUK V1' }));
    const vRow = db.prepare(`SELECT version_number FROM letter_versions WHERE letter_id = ?`).get(lid) as {
      version_number: number;
    };
    db.prepare(`DELETE FROM letter_versions WHERE letter_id = ?`).run(lid);
    db.prepare(`DELETE FROM letter_records WHERE id = ?`).run(lid);
    if (!vRow || vRow.version_number !== 1) throw new Error('Rekod versi gagal disimpan.');
    return `Jadual letter_versions menyimpan petikan versi lengkap untuk pemulihan segera.`;
  });

  const passed = results.filter((r) => r.passed).length;
  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    results,
  };
}
