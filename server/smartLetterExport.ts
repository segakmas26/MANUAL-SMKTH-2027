import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

export interface SmartLetterHeaderExportConfig {
  school_name: string;
  school_code: string;
  address_line_1: string;
  address_line_2: string;
  phone: string;
  email: string;
  website: string;
  slogan_text: string;
  logo_left_path: string;
  logo_right_path: string | null;
  logo_position: 'LEFT' | 'CENTER' | 'DUAL';
  default_ref_mode: 'HANDWRITTEN' | 'AUTO';
  default_font_family: string;
  default_font_size: number;
  default_line_spacing: number;
  margin_top_mm: number;
  margin_bottom_mm: number;
  margin_left_mm: number;
  margin_right_mm: number;
  footer_text: string | null;
}

export interface SmartLetterLayoutConfig {
  headerMode?: 'LEFT' | 'CENTER' | 'DUAL';
  fontFamily?: string;
  fontSize?: number;
  lineSpacing?: number;
  marginTopMm?: number;
  marginBottomMm?: number;
  marginLeftMm?: number;
  marginRightMm?: number;
  textAlignment?: 'LEFT' | 'JUSTIFY';
  showFooter?: boolean;
}

export interface SmartLetterExportPayload {
  id: string;
  title: string;
  subject: string;
  ref_mode: 'HANDWRITTEN' | 'AUTO';
  reference_number: string | null;
  letter_date: string | null;
  recipient_display: string;
  recipient_address: string | null;
  salutation: string;
  opening_text: string;
  paragraphs: string[];
  closing_text: string;
  slogan_block: string;
  signatory_name: string;
  signatory_title: string;
  sk_list: string[];
  attachments: string[];
  layout_config: SmartLetterLayoutConfig;
  header: SmartLetterHeaderExportConfig;
}

function resolvePublicAsset(assetPath?: string | null): Buffer | null {
  const clean = (assetPath || '/assets/letter/img_p0_1.png').replace(/^\/+/, '');
  const abs = path.resolve(process.cwd(), 'public', clean);
  if (fs.existsSync(abs)) return fs.readFileSync(abs);
  const fallback = path.resolve(process.cwd(), 'public/assets/letter/img_p0_1.png');
  return fs.existsSync(fallback) ? fs.readFileSync(fallback) : null;
}

function mmToPt(mm: number): number {
  return Math.round(mm * 2.83465);
}

function mmToTwips(mm: number): number {
  return Math.round(mm * 56.6929);
}

function resolvePdfFont(fontFamily: string): { normal: string; bold: string } {
  const f = (fontFamily || '').toLowerCase();
  if (f.includes('times') || f.includes('georgia') || f.includes('serif')) {
    return { normal: 'Times-Roman', bold: 'Times-Bold' };
  }
  return { normal: 'Helvetica', bold: 'Helvetica-Bold' };
}

export async function generateSmartLetterPdfBuffer(
  letter: SmartLetterExportPayload
): Promise<Buffer> {
  const h = letter.header;
  const lc = letter.layout_config || {};
  const headerMode = lc.headerMode || h.logo_position || 'LEFT';
  const fontSize = Number(lc.fontSize || h.default_font_size || 11);
  const lineSpacing = Number(lc.lineSpacing || h.default_line_spacing || 1.25);
  const lineGap = Math.max(2, Math.round((lineSpacing - 1) * fontSize * 1.4));
  const alignMode = lc.textAlignment === 'LEFT' ? 'left' : 'justify';

  const mTop = mmToPt(Number(lc.marginTopMm || h.margin_top_mm || 18));
  const mBottom = mmToPt(Number(lc.marginBottomMm || h.margin_bottom_mm || 18));
  const mLeft = mmToPt(Number(lc.marginLeftMm || h.margin_left_mm || 22));
  const mRight = mmToPt(Number(lc.marginRightMm || h.margin_right_mm || 20));
  const fonts = resolvePdfFont(lc.fontFamily || h.default_font_family || 'Arial');

  const logoLeftBuf = resolvePublicAsset(h.logo_left_path || '/assets/letter/img_p0_1.png');
  const logoRightBuf = resolvePublicAsset(h.logo_right_path || '/assets/letter/img_p0_2.png');

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: mTop, bottom: mBottom, left: mLeft, right: mRight },
      info: {
        Title: letter.subject,
        Author: h.school_name,
        Subject: letter.title,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const contentWidth = doc.page.width - mLeft - mRight;
    const startY = mTop;

    // 1. Letterhead (LEFT default, CENTER, or DUAL)
    if (headerMode === 'CENTER') {
      let curY = startY;
      if (logoLeftBuf) {
        doc.image(logoLeftBuf, mLeft + contentWidth / 2 - 24, curY, { width: 48 });
        curY += 54;
      }
      doc.font(fonts.bold).fontSize(12).fillColor('#0B1F3A');
      doc.text(h.school_name, mLeft, curY, { width: contentWidth, align: 'center' });
      doc.font(fonts.normal).fontSize(9).fillColor('#1E293B');
      doc.text(`${h.address_line_1}, ${h.address_line_2}`, { width: contentWidth, align: 'center' });
      doc.text(`Tel: ${h.phone}  |  E-mel: ${h.email}  |  ${h.website}`, { width: contentWidth, align: 'center' });
      curY = doc.y + 6;
      doc.moveTo(mLeft, curY).lineTo(mLeft + contentWidth, curY).lineWidth(1.5).strokeColor('#0B1F3A').stroke();
      doc.moveTo(mLeft, curY + 2.5).lineTo(mLeft + contentWidth, curY + 2.5).lineWidth(0.8).strokeColor('#C69214').stroke();
      doc.y = curY + 14;
    } else if (headerMode === 'DUAL') {
      if (logoRightBuf) doc.image(logoRightBuf, mLeft, startY, { width: 50 });
      if (logoLeftBuf) doc.image(logoLeftBuf, mLeft + contentWidth - 46, startY, { width: 46 });
      const textX = mLeft + 58;
      const textW = contentWidth - 116;
      doc.font(fonts.bold).fontSize(11.5).fillColor('#0B1F3A');
      doc.text(h.school_name, textX, startY + 2, { width: textW, align: 'center' });
      doc.font(fonts.normal).fontSize(8.8).fillColor('#1E293B');
      doc.text(`${h.address_line_1}, ${h.address_line_2}`, textX, doc.y + 1, { width: textW, align: 'center' });
      doc.text(`Tel: ${h.phone}  |  E-mel: ${h.email}`, textX, doc.y + 1, { width: textW, align: 'center' });
      const ruleY = Math.max(doc.y + 8, startY + 56);
      doc.moveTo(mLeft, ruleY).lineTo(mLeft + contentWidth, ruleY).lineWidth(1.5).strokeColor('#0B1F3A').stroke();
      doc.moveTo(mLeft, ruleY + 2.5).lineTo(mLeft + contentWidth, ruleY + 2.5).lineWidth(0.8).strokeColor('#C69214').stroke();
      doc.y = ruleY + 14;
    } else {
      // LEFT-aligned crest (Default approved standard Malaysian official letter layout)
      if (logoLeftBuf) {
        doc.image(logoLeftBuf, mLeft, startY, { width: 48 });
      }
      const textX = logoLeftBuf ? mLeft + 58 : mLeft;
      const textW = contentWidth - (logoLeftBuf ? 58 : 0);
      doc.font(fonts.bold).fontSize(12).fillColor('#0B1F3A');
      doc.text(h.school_name, textX, startY + 2, { width: textW, align: 'left' });
      doc.font(fonts.normal).fontSize(9).fillColor('#1E293B');
      doc.text(`${h.address_line_1}, ${h.address_line_2}`, textX, doc.y + 2, { width: textW, align: 'left' });
      doc.text(`Tel: ${h.phone}   |   E-mel: ${h.email}   |   ${h.website}`, textX, doc.y + 1, { width: textW, align: 'left' });
      const ruleY = Math.max(doc.y + 8, startY + 56);
      doc.moveTo(mLeft, ruleY).lineTo(mLeft + contentWidth, ruleY).lineWidth(1.5).strokeColor('#0B1F3A').stroke();
      doc.moveTo(mLeft, ruleY + 2.5).lineTo(mLeft + contentWidth, ruleY + 2.5).lineWidth(0.8).strokeColor('#C69214').stroke();
      doc.y = ruleY + 14;
    }

    // 2. Reference No. & Date (Right-aligned block; Handwritten blank dotted line if empty)
    const refText =
      letter.reference_number && letter.reference_number.trim()
        ? letter.reference_number.trim()
        : '........................................';
    const dateText =
      letter.letter_date && letter.letter_date.trim()
        ? letter.letter_date.trim()
        : '........................................';

    const refBoxX = mLeft + contentWidth - 220;
    doc.font(fonts.normal).fontSize(fontSize - 0.5).fillColor('#0F172A');
    doc.text(`Ruj. Kami : ${refText}`, refBoxX, doc.y, { width: 220, align: 'left' });
    doc.text(`Tarikh       : ${dateText}`, refBoxX, doc.y + 2, { width: 220, align: 'left' });
    doc.y += 14;

    // 3. Recipient Block
    doc.font(fonts.normal).fontSize(fontSize).fillColor('#0F172A');
    const recipientLines = (letter.recipient_display || '').split('\n').filter(Boolean);
    for (const rl of recipientLines) {
      doc.text(rl, mLeft, doc.y, { width: contentWidth, lineGap });
    }
    if (letter.recipient_address && letter.recipient_address.trim()) {
      for (const al of letter.recipient_address.split('\n').filter(Boolean)) {
        if (!recipientLines.some((r) => r.trim() === al.trim())) {
          doc.text(al, mLeft, doc.y, { width: contentWidth, lineGap });
        }
      }
    }
    doc.y += 10;

    // 4. Salutation
    doc.text(letter.salutation || 'Tuan / Puan,', mLeft, doc.y, { width: contentWidth });
    doc.y += 8;

    // 5. Bold Uppercase Subject
    doc.font(fonts.bold).fontSize(fontSize).fillColor('#0B1F3A');
    doc.text((letter.subject || '').toUpperCase(), mLeft, doc.y, {
      width: contentWidth,
      lineGap,
      underline: true,
    });
    doc.y += 10;

    // 6. Opening + Paragraphs (supports [PAGE_BREAK] token)
    doc.font(fonts.normal).fontSize(fontSize).fillColor('#0F172A');
    if (letter.opening_text) {
      doc.text(letter.opening_text, mLeft, doc.y, {
        width: contentWidth,
        align: alignMode,
        lineGap,
      });
      doc.y += 8;
    }

    for (const rawPara of letter.paragraphs) {
      const p = (rawPara || '').trim();
      if (!p) continue;
      if (p === '[PAGE_BREAK]') {
        doc.addPage();
        continue;
      }
      doc.text(p, mLeft, doc.y, {
        width: contentWidth,
        align: alignMode,
        lineGap,
      });
      doc.y += 8;
    }

    // 7. Closing & Official Slogan & Clean Blank Signature Space (Name & Title only!)
    doc.text(letter.closing_text || 'Sekian, terima kasih.', mLeft, doc.y, { width: contentWidth, lineGap });
    doc.y += 10;

    if (letter.slogan_block) {
      doc.font(fonts.bold).fontSize(fontSize).fillColor('#0F172A');
      doc.text(letter.slogan_block, mLeft, doc.y, { width: contentWidth, lineGap });
      doc.y += 8;
    }

    // Prevent orphan signature block at bottom
    if (doc.y > doc.page.height - mBottom - 125) {
      doc.addPage();
    }

    doc.font(fonts.normal).fontSize(fontSize).fillColor('#0F172A');
    doc.text('Saya yang menjalankan amanah,', mLeft, doc.y, { width: contentWidth });

    // Clean blank signature space (Ruang tandatangan rasmi kosong dengan nama dan jawatan sahaja)
    doc.y += 42;

    doc.font(fonts.bold).fontSize(fontSize).fillColor('#0F172A');
    doc.text(`(${(letter.signatory_name || 'NORLEILA BINTI ISMAIL').toUpperCase()})`, mLeft, doc.y, {
      width: contentWidth,
    });
    doc.font(fonts.normal).fontSize(fontSize - 0.5).fillColor('#1E293B');
    doc.text(letter.signatory_title || 'Pengetua, SMK Teriang Hilir', mLeft, doc.y + 1, { width: contentWidth });
    if (!(letter.signatory_title || '').toLowerCase().includes('teriang hilir')) {
      doc.text('Sekolah Menengah Kebangsaan Teriang Hilir', mLeft, doc.y + 1, { width: contentWidth });
    }

    // 8. s.k. & Lampiran
    if (letter.sk_list && letter.sk_list.length > 0) {
      doc.y += 14;
      doc.font(fonts.bold).fontSize(fontSize - 1).text('s.k.', mLeft, doc.y);
      doc.font(fonts.normal).fontSize(fontSize - 1);
      for (const sk of letter.sk_list) {
        doc.text(sk, mLeft + 16, doc.y + 1, { width: contentWidth - 16 });
      }
    }
    if (letter.attachments && letter.attachments.length > 0) {
      doc.y += 10;
      doc.font(fonts.bold).fontSize(fontSize - 1).text('Lampiran:', mLeft, doc.y);
      doc.font(fonts.normal).fontSize(fontSize - 1);
      for (const att of letter.attachments) {
        doc.text(`- ${att}`, mLeft + 16, doc.y + 1, { width: contentWidth - 16 });
      }
    }

    if (lc.showFooter !== false && h.footer_text) {
      doc.font(fonts.normal).fontSize(8).fillColor('#64748B');
      doc.text(h.footer_text, mLeft, doc.page.height - mBottom + 4, {
        width: contentWidth,
        align: 'center',
      });
    }

    doc.end();
  });
}

export async function generateSmartLetterDocxBuffer(
  letter: SmartLetterExportPayload
): Promise<Buffer> {
  const h = letter.header;
  const lc = letter.layout_config || {};
  const headerMode = lc.headerMode || h.logo_position || 'LEFT';
  const fontFamily = lc.fontFamily || h.default_font_family || 'Arial';
  const fontSizeHalfPt = Number(lc.fontSize || h.default_font_size || 11) * 2;
  const lineTwips = Math.round(Number(lc.lineSpacing || h.default_line_spacing || 1.25) * 240);
  const alignMode = lc.textAlignment === 'LEFT' ? AlignmentType.LEFT : AlignmentType.JUSTIFIED;

  const logoLeftBuf = resolvePublicAsset(h.logo_left_path || '/assets/letter/img_p0_1.png');
  const logoRightBuf = resolvePublicAsset(h.logo_right_path || '/assets/letter/img_p0_2.png');

  const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const NAVY_RULE = { style: BorderStyle.DOUBLE, size: 12, color: '0B1F3A' };

  const headerChildren: Array<Table | Paragraph> = [];

  if (headerMode === 'CENTER') {
    if (logoLeftBuf) {
      headerChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 80 },
          children: [new ImageRun({ data: logoLeftBuf, transformation: { width: 54, height: 64 }, type: 'png' })],
        })
      );
    }
    headerChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        border: { bottom: NAVY_RULE },
        spacing: { after: 180 },
        children: [
          new TextRun({ text: `${h.school_name}\n`, bold: true, size: 24, font: fontFamily, color: '0B1F3A' }),
          new TextRun({ text: `${h.address_line_1}, ${h.address_line_2}\n`, size: 18, font: fontFamily }),
          new TextRun({ text: `Tel: ${h.phone}  |  E-mel: ${h.email}  |  ${h.website}`, size: 18, font: fontFamily }),
        ],
      })
    );
  } else if (headerMode === 'DUAL') {
    headerChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 16, type: WidthType.PERCENTAGE },
                borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: NAVY_RULE },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: logoRightBuf
                      ? [new ImageRun({ data: logoRightBuf, transformation: { width: 58, height: 48 }, type: 'png' })]
                      : [],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 68, type: WidthType.PERCENTAGE },
                borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: NAVY_RULE },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 60 },
                    children: [
                      new TextRun({ text: `${h.school_name}\n`, bold: true, size: 22, font: fontFamily, color: '0B1F3A' }),
                      new TextRun({ text: `${h.address_line_1}, ${h.address_line_2}\n`, size: 17, font: fontFamily }),
                      new TextRun({ text: `Tel: ${h.phone}  |  E-mel: ${h.email}`, size: 17, font: fontFamily }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 16, type: WidthType.PERCENTAGE },
                borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: NAVY_RULE },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: logoLeftBuf
                      ? [new ImageRun({ data: logoLeftBuf, transformation: { width: 48, height: 56 }, type: 'png' })]
                      : [],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  } else {
    // LEFT default letterhead
    headerChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 16, type: WidthType.PERCENTAGE },
                borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: NAVY_RULE },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.LEFT,
                    children: logoLeftBuf
                      ? [new ImageRun({ data: logoLeftBuf, transformation: { width: 52, height: 60 }, type: 'png' })]
                      : [],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 84, type: WidthType.PERCENTAGE },
                borders: { top: NO_BORDER, left: NO_BORDER, right: NO_BORDER, bottom: NAVY_RULE },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.LEFT,
                    spacing: { after: 80 },
                    children: [
                      new TextRun({ text: `${h.school_name}\n`, bold: true, size: 24, font: fontFamily, color: '0B1F3A' }),
                      new TextRun({ text: `${h.address_line_1}, ${h.address_line_2}\n`, size: 18, font: fontFamily }),
                      new TextRun({ text: `Tel: ${h.phone}   |   E-mel: ${h.email}   |   ${h.website}`, size: 18, font: fontFamily }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  const refText =
    letter.reference_number && letter.reference_number.trim()
      ? letter.reference_number.trim()
      : '........................................';
  const dateText =
    letter.letter_date && letter.letter_date.trim()
      ? letter.letter_date.trim()
      : '........................................';

  const bodyChildren: Array<Paragraph | Table> = [
    ...headerChildren,
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 180, after: 40 },
      children: [new TextRun({ text: `Ruj. Kami : ${refText}`, size: fontSizeHalfPt - 2, font: fontFamily })],
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 200 },
      children: [new TextRun({ text: `Tarikh : ${dateText}`, size: fontSizeHalfPt - 2, font: fontFamily })],
    }),
  ];

  // Recipient block
  const recLines = (letter.recipient_display || '').split('\n').filter(Boolean);
  for (const rl of recLines) {
    bodyChildren.push(
      new Paragraph({
        spacing: { after: 40, line: lineTwips },
        children: [new TextRun({ text: rl, size: fontSizeHalfPt, font: fontFamily })],
      })
    );
  }
  if (letter.recipient_address && letter.recipient_address.trim()) {
    for (const al of letter.recipient_address.split('\n').filter(Boolean)) {
      if (!recLines.some((r) => r.trim() === al.trim())) {
        bodyChildren.push(
          new Paragraph({
            spacing: { after: 40, line: lineTwips },
            children: [new TextRun({ text: al, size: fontSizeHalfPt, font: fontFamily })],
          })
        );
      }
    }
  }

  // Salutation & Subject
  bodyChildren.push(
    new Paragraph({
      spacing: { before: 160, after: 120 },
      children: [new TextRun({ text: letter.salutation || 'Tuan / Puan,', size: fontSizeHalfPt, font: fontFamily })],
    }),
    new Paragraph({
      spacing: { after: 160, line: lineTwips },
      children: [
        new TextRun({
          text: (letter.subject || '').toUpperCase(),
          bold: true,
          underline: {},
          size: fontSizeHalfPt,
          font: fontFamily,
          color: '0B1F3A',
        }),
      ],
    })
  );

  if (letter.opening_text) {
    bodyChildren.push(
      new Paragraph({
        alignment: alignMode,
        spacing: { after: 140, line: lineTwips },
        children: [new TextRun({ text: letter.opening_text, size: fontSizeHalfPt, font: fontFamily })],
      })
    );
  }

  for (const rawPara of letter.paragraphs) {
    const p = (rawPara || '').trim();
    if (!p) continue;
    if (p === '[PAGE_BREAK]') {
      bodyChildren.push(new Paragraph({ children: [new PageBreak()] }));
      continue;
    }
    const subLines = p.split('\n');
    bodyChildren.push(
      new Paragraph({
        alignment: alignMode,
        spacing: { after: 140, line: lineTwips },
        children: subLines.flatMap((line, i) => [
          new TextRun({
            text: line,
            size: fontSizeHalfPt,
            font: fontFamily,
            break: i > 0 ? 1 : 0,
          }),
        ]),
      })
    );
  }

  bodyChildren.push(
    new Paragraph({
      spacing: { before: 80, after: 160 },
      children: [new TextRun({ text: letter.closing_text || 'Sekian, terima kasih.', size: fontSizeHalfPt, font: fontFamily })],
    }),
    new Paragraph({
      spacing: { after: 140 },
      children: [
        new TextRun({
          text: letter.slogan_block || '“BERKHIDMAT UNTUK NEGARA”',
          bold: true,
          size: fontSizeHalfPt,
          font: fontFamily,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 540 }, // Clean blank signature space
      children: [new TextRun({ text: 'Saya yang menjalankan amanah,', size: fontSizeHalfPt, font: fontFamily })],
    }),
    new Paragraph({
      spacing: { after: 30 },
      children: [
        new TextRun({
          text: `(${(letter.signatory_name || 'NORLEILA BINTI ISMAIL').toUpperCase()})`,
          bold: true,
          size: fontSizeHalfPt,
          font: fontFamily,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: `${letter.signatory_title || 'Pengetua, SMK Teriang Hilir'}`,
          size: fontSizeHalfPt - 1,
          font: fontFamily,
        }),
      ],
    })
  );

  if (letter.sk_list && letter.sk_list.length > 0) {
    bodyChildren.push(
      new Paragraph({
        spacing: { before: 160, after: 40 },
        children: [new TextRun({ text: 's.k.', bold: true, size: fontSizeHalfPt - 2, font: fontFamily })],
      })
    );
    for (const sk of letter.sk_list) {
      bodyChildren.push(
        new Paragraph({
          indent: { left: 280 },
          spacing: { after: 30 },
          children: [new TextRun({ text: sk, size: fontSizeHalfPt - 2, font: fontFamily })],
        })
      );
    }
  }

  if (letter.attachments && letter.attachments.length > 0) {
    bodyChildren.push(
      new Paragraph({
        spacing: { before: 120, after: 40 },
        children: [new TextRun({ text: 'Lampiran:', bold: true, size: fontSizeHalfPt - 2, font: fontFamily })],
      })
    );
    for (const att of letter.attachments) {
      bodyChildren.push(
        new Paragraph({
          indent: { left: 280 },
          spacing: { after: 30 },
          children: [new TextRun({ text: `- ${att}`, size: fontSizeHalfPt - 2, font: fontFamily })],
        })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 twips
            margin: {
              top: mmToTwips(Number(lc.marginTopMm || h.margin_top_mm || 18)),
              bottom: mmToTwips(Number(lc.marginBottomMm || h.margin_bottom_mm || 18)),
              left: mmToTwips(Number(lc.marginLeftMm || h.margin_left_mm || 22)),
              right: mmToTwips(Number(lc.marginRightMm || h.margin_right_mm || 20)),
            },
          },
        },
        children: bodyChildren,
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}
