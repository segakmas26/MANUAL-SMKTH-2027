import React from 'react';
import type { OfficialLetterData } from '../types';

interface OfficialLetterDocumentProps {
  letter: OfficialLetterData;
}

type DensityTier = 'comfort' | 'standard' | 'compact' | 'ultra';

function getDensityTier(letter: OfficialLetterData): DensityTier {
  const topMax = Math.max(letter.pengurusan.length, letter.kurikulum.length);
  const botMax = Math.max(letter.hem.length, letter.kokurikulum.length);
  const maxRows = topMax + botMax;
  const totalChars = [
    ...letter.pengurusan,
    ...letter.kurikulum,
    ...letter.hem,
    ...letter.kokurikulum,
  ].join('').length;

  if (maxRows <= 12 && totalChars <= 1050) return 'comfort';
  if (maxRows <= 20 && totalChars <= 1750) return 'standard';
  if (maxRows <= 28 && totalChars <= 2600) return 'compact';
  return 'ultra';
}

const TIER_STYLES: Record<
  DensityTier,
  {
    sheetPad: string;
    headerGrid: string;
    logoLeft: string;
    logoRight: string;
    schoolTitle: string;
    schoolSub: string;
    headerPadBottom: string;
    bodyText: string;
    sectionMt: string;
    paraMt: string;
    tableHeading: string;
    tableText: string;
    cellPad: string;
    listSpace: string;
    sigImg: string;
    skMt: string;
    inlineItems: boolean;
  }
> = {
  comfort: {
    sheetPad: 'px-10 py-8 sm:px-14 sm:py-9',
    headerGrid: 'grid-cols-[78px_1fr_78px]',
    logoLeft: 'h-[62px]',
    logoRight: 'h-[64px]',
    schoolTitle: 'text-[15px]',
    schoolSub: 'text-[12.5px]',
    headerPadBottom: 'pb-2.5',
    bodyText: 'text-[13px] leading-[1.38]',
    sectionMt: 'mt-4',
    paraMt: 'mt-3',
    tableHeading: 'text-[12px]',
    tableText: 'text-[11.5px] leading-[1.32]',
    cellPad: 'px-3 py-2',
    listSpace: 'mt-1.5 space-y-1',
    sigImg: '-mb-2 h-[56px]',
    skMt: 'mt-3.5',
    inlineItems: false,
  },
  standard: {
    sheetPad: 'px-9 py-6 sm:px-12 sm:py-7',
    headerGrid: 'grid-cols-[68px_1fr_68px]',
    logoLeft: 'h-[54px]',
    logoRight: 'h-[56px]',
    schoolTitle: 'text-[14px]',
    schoolSub: 'text-[11.5px]',
    headerPadBottom: 'pb-2',
    bodyText: 'text-[12px] leading-[1.32]',
    sectionMt: 'mt-3',
    paraMt: 'mt-2.5',
    tableHeading: 'text-[11px]',
    tableText: 'text-[10.2px] leading-[1.26]',
    cellPad: 'px-2.5 py-1.5',
    listSpace: 'mt-1 space-y-0.5',
    sigImg: '-mb-2 h-[48px]',
    skMt: 'mt-2.5',
    inlineItems: false,
  },
  compact: {
    sheetPad: 'px-8 py-5 sm:px-10 sm:py-6',
    headerGrid: 'grid-cols-[60px_1fr_60px]',
    logoLeft: 'h-[48px]',
    logoRight: 'h-[50px]',
    schoolTitle: 'text-[13.5px]',
    schoolSub: 'text-[11px]',
    headerPadBottom: 'pb-1.5',
    bodyText: 'text-[11px] leading-[1.28]',
    sectionMt: 'mt-2.5',
    paraMt: 'mt-2',
    tableHeading: 'text-[10.2px]',
    tableText: 'text-[9.2px] leading-[1.22]',
    cellPad: 'px-2 py-1.5',
    listSpace: 'mt-1 space-y-0.5',
    sigImg: '-mb-1.5 h-[42px]',
    skMt: 'mt-2',
    inlineItems: false,
  },
  ultra: {
    sheetPad: 'px-7 py-4 sm:px-8 sm:py-5',
    headerGrid: 'grid-cols-[54px_1fr_54px]',
    logoLeft: 'h-[44px]',
    logoRight: 'h-[44px]',
    schoolTitle: 'text-[13px]',
    schoolSub: 'text-[10.5px]',
    headerPadBottom: 'pb-1.5',
    bodyText: 'text-[10.5px] leading-[1.25]',
    sectionMt: 'mt-2',
    paraMt: 'mt-1.5',
    tableHeading: 'text-[9.8px]',
    tableText: 'text-[8.8px] leading-[1.24]',
    cellPad: 'px-2 py-1.5',
    listSpace: 'mt-1',
    sigImg: '-mb-1.5 h-[38px]',
    skMt: 'mt-1.5',
    inlineItems: true,
  },
};

function renderQuadrantItems(
  items: string[],
  tierCfg: (typeof TIER_STYLES)[DensityTier]
) {
  const cleaned = items.map((s) => s.trim()).filter(Boolean);
  const list = cleaned.length > 0 ? cleaned : ['-'];

  if (list.length === 1 && list[0] === '-') {
    return <p className={`mt-1 ${tierCfg.tableText}`}>-</p>;
  }

  if (tierCfg.inlineItems) {
    return (
      <p className={`mt-1 text-left ${tierCfg.tableText}`}>
        {list.map((item, idx) => (
          <React.Fragment key={idx}>
            <strong className="font-bold">{idx + 1}.</strong> {item}
            {idx < list.length - 1 ? ';  ' : ''}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return (
    <ol className={`${tierCfg.listSpace} ${tierCfg.tableText}`}>
      {list.map((item, idx) => (
        <li key={idx} className="flex items-start gap-1">
          <span className="shrink-0">{idx + 1}.</span>
          <span>{item}</span>
        </li>
      ))}
    </ol>
  );
}

export const OfficialLetterDocument: React.FC<OfficialLetterDocumentProps> = ({ letter }) => {
  const tier = getDensityTier(letter);
  const cfg = TIER_STYLES[tier];

  return (
    <article
      data-density={tier}
      className={`print-sheet mx-auto max-w-[794px] border border-slate-300 bg-white text-black shadow-sm ${cfg.sheetPad}`}
      style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      {/* Official Letterhead matching Surat Lantikan Tugas SMKTH 2027 */}
      <div className={`grid ${cfg.headerGrid} items-center gap-3 border-b-[1.5px] border-black ${cfg.headerPadBottom}`}>
        <div className="flex justify-center">
          <img
            src="/assets/letter/img_p0_2.png"
            alt="Jata Negara Malaysia"
            className={`${cfg.logoLeft} w-auto object-contain`}
          />
        </div>
        <div
          className="text-center text-black leading-[1.22]"
          style={{ fontFamily: '"Times New Roman", Times, Georgia, serif' }}
        >
          <div className={`${cfg.schoolTitle} font-bold tracking-[0.01em]`}>
            SEKOLAH MENENGAH KEBANGSAAN TERIANG HILIR
          </div>
          <div className={cfg.schoolSub}>Simpang Durian 72400 Jelebu, N. Sembilan</div>
          <div className={cfg.schoolSub}>Kod Sekolah : NEE0028</div>
          <div className={cfg.schoolSub}>TEL : 06-4914411</div>
        </div>
        <div className="flex justify-center">
          <img
            src="/assets/letter/img_p0_1.png"
            alt="Lencana SMK Teriang Hilir"
            className={`${cfg.logoRight} w-auto object-contain`}
          />
        </div>
      </div>

      {/* Reference Number & Date block */}
      <div className={`${cfg.sectionMt} ml-auto w-[44%] min-w-[225px] text-black ${cfg.bodyText}`}>
        <div className="grid grid-cols-[72px_10px_1fr]">
          <span>Ruj. Kami</span>
          <span>:</span>
          <span>{letter.rujKami}</span>
        </div>
        <div className="grid grid-cols-[72px_10px_1fr]">
          <span>Tarikh</span>
          <span>:</span>
          <span>{letter.tarikh || '\u00A0'}</span>
        </div>
      </div>

      {/* Recipient Address */}
      <div className={`${cfg.sectionMt} text-black ${cfg.bodyText}`}>
        <div className="font-bold">{letter.teacherName}</div>
        <div>SMK TERIANG HILIR,</div>
        <div>Jalan Kg Sg Buloh Simpang Durian,</div>
        <div>72400 Jelebu,</div>
        <div>Negeri Sembilan.</div>
      </div>

      {/* Salutation & Subject */}
      <div className={`${cfg.paraMt} text-black ${cfg.bodyText}`}>
        <p>Tuan / Puan,</p>
        <p className="mt-0.5 font-bold">PELANTIKAN TUGAS TUGAS RASMI BAGI TAHUN 2027</p>
      </div>

      {/* Paragraph 1 */}
      <p className={`${cfg.paraMt} text-black ${cfg.bodyText}`}>
        Dengan segala hormatnya perkara di atas adalah dirujuk.
      </p>

      {/* Paragraph 2 */}
      <p className={`${cfg.paraMt} text-justify text-black ${cfg.bodyText}`}>
        <span className="inline-block w-8">2.</span>
        Dimaklumkan bahawa dengan kuasa yang diperuntukkan kepada saya melalui perkara-perkara
        berkaitan di bawah Akta Pendidikan 1996, Surat-surat pekeliling (SPI) berkaitan, serta
        arahan-arahan dan garis panduan semasa, maka saya dengan ini melantik tuan/puan menjalankan
        tugas-tugas bagi jawatankuasa-jawatankuasa di bawah
      </p>

      {/* 2x2 Quadrant Table */}
      <table className={`${cfg.sectionMt} w-full border-collapse border border-black text-black`}>
        <tbody>
          <tr>
            <td className={`w-1/2 border border-black align-top ${cfg.cellPad}`}>
              <div className={`${cfg.tableHeading} font-bold`}>PENGURUSAN DAN PENTADBIRAN</div>
              {renderQuadrantItems(letter.pengurusan, cfg)}
            </td>
            <td className={`w-1/2 border border-black align-top ${cfg.cellPad}`}>
              <div className={`${cfg.tableHeading} font-bold`}>KURIKULUM</div>
              {renderQuadrantItems(letter.kurikulum, cfg)}
            </td>
          </tr>
          <tr>
            <td className={`w-1/2 border border-black align-top ${cfg.cellPad}`}>
              <div className={`${cfg.tableHeading} font-bold`}>HAL EHWAL MURID</div>
              {renderQuadrantItems(letter.hem, cfg)}
            </td>
            <td className={`w-1/2 border border-black align-top ${cfg.cellPad}`}>
              <div className={`${cfg.tableHeading} font-bold`}>KOKURIKULUM</div>
              {renderQuadrantItems(letter.kokurikulum, cfg)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Paragraph 3 */}
      <p className={`${cfg.sectionMt} text-justify text-black ${cfg.bodyText}`}>
        <span className="inline-block w-8">3.</span>
        Dengan ini bermakna tuan/puan secara rasmi bertanggungjawab membantu sekolah untuk
        merancang, melaksana, menilai dan mendokumentasikan segala kegiatan ke arah mencapai visi
        dan misi sekolah
      </p>

      {/* Paragraph 4 */}
      <p className={`${cfg.paraMt} text-justify text-black ${cfg.bodyText}`}>
        <span className="inline-block w-8">4.</span>
        Perlu diingatkan juga bahawa tuan/ puan dikehendaki akur terhadap segala Peraturan, Surat
        Pekeliling Ikhtisas (SPI), Prosedur Operasi Standard (SOP) dan garis panduan yang ditetapkan
        Kementerian Pendidikan Malaysia. Sebarang kecuaian dan ketidakakuran tuan/ puan dalam
        menjalankan tugas-tugas tersebut, tuan/puan boleh dikenakan Tindakan di bawah
        Peraturan-peraturan Pegawai Awam (Kelakuan dan Tatatertib) 1993.
      </p>

      {/* Closing & Signature */}
      <div className={`${cfg.sectionMt} text-black ${cfg.bodyText}`}>
        <p>Sekian, terima kasih.</p>
        <p className="font-bold">“BERKHIDMAT UNTUK NEGARA”</p>
        <p>Saya yang menjalankan amanah,</p>
        <div className="mt-0.5">
          <img
            src="/assets/letter/img_p0_4.png"
            alt="Tandatangan Pengetua"
            className={`${cfg.sigImg} w-auto object-contain`}
          />
        </div>
        <div className="font-bold">NORLEILA BINTI ISMAIL</div>
        <div>Pengetua</div>
        <div>SMK Teriang Hilir</div>
        <div className={cfg.skMt}>
          <span className="inline-block w-8">Sk.</span>Fail Peribadi
        </div>
      </div>
    </article>
  );
};
