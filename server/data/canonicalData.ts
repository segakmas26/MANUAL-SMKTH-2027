export interface CanonicalTeacher {
  bil: number;
  fullName: string;
  jawatanHakiki: string;
  gred: string;
  opsyen: string;
  phone?: string;
  unitBidang: string;
  panitiaList: string[];
  isPentadbir: boolean;
  pagePdf: number;
  pagePrinted: number;
  aliases: string[];
}

export interface CanonicalStaff {
  bil: number;
  fullName: string;
  jawatan: string;
  gred: string;
  phone?: string;
  unit: string;
  pagePdf: number;
  pagePrinted: number;
  aliases: string[];
}

export interface CanonicalSchoolProfile {
  namaSekolah: string;
  kodSekolah: string;
  gredSekolah: string;
  kategoriSekolah: string;
  alamat: string;
  ppd: string;
  sidang: string;
  jenisBantuan: string;
  tingkatanTertinggi: string;
  noTelefon: string;
  keluasanSekolah: string;
  emel: string;
  portal: string;
  slogan: string;
  taglineApp: string;
  statistikStaf: {
    guruJumlahTercatat: number;
    guruLelaki: number;
    guruPerempuan: number;
    melayu: number;
    cina: number;
    india: number;
    akp: number;
    jumlahKeseluruhanTercatat: number;
  };
  statistikMurid: Array<{ tingkatan: string; bilanganKelas: number; bilanganPelajar: number }>;
  kpiPengurusan: Array<{ bil: number; sasaran: string; pagePdf: number; pagePrinted: number }>;
  kpiKurikulum: Array<{ bil: number; item: string; tov: string; kpi: string; tindakan: string; pagePdf: number; pagePrinted: number }>;
}

export const SCHOOL_PROFILE: CanonicalSchoolProfile = {
  namaSekolah: 'SMK TERIANG HILIR',
  kodSekolah: 'NEE0028',
  gredSekolah: 'B',
  kategoriSekolah: 'LUAR BANDAR',
  alamat: 'KM 1 JALAN SUNGAI BULOH, 72400 SIMPANG DURIAN, NEGERI SEMBILAN',
  ppd: 'JEMPOL DAN JELEBU',
  sidang: '1 SESI (PAGI)',
  jenisBantuan: 'BANTUAN GERAN PER KAPITA (PCG)',
  tingkatanTertinggi: '5',
  noTelefon: '06-4914411',
  keluasanSekolah: '18.4 EKAR',
  emel: 'nee0028@moe.edu.my',
  portal: 'www.smkterianghilir1.edu.my',
  slogan: 'KEBERSAMAAN THRIANS MEMACU KECEMERLANGAN',
  taglineApp: 'SATU MANUAL, SEMUA MAKLUMAT, SATU PUSAT RUJUKAN.',
  statistikStaf: {
    guruJumlahTercatat: 51,
    guruLelaki: 13,
    guruPerempuan: 39,
    melayu: 48,
    cina: 2,
    india: 1,
    akp: 10,
    jumlahKeseluruhanTercatat: 62,
  },
  statistikMurid: [
    { tingkatan: 'TINGKATAN 1', bilanganKelas: 4, bilanganPelajar: 110 },
    { tingkatan: 'TINGKATAN 2', bilanganKelas: 4, bilanganPelajar: 114 },
    { tingkatan: 'TINGKATAN 3', bilanganKelas: 4, bilanganPelajar: 109 },
    { tingkatan: 'TINGKATAN 4', bilanganKelas: 5, bilanganPelajar: 90 },
    { tingkatan: 'TINGKATAN 5', bilanganKelas: 5, bilanganPelajar: 114 },
    { tingkatan: 'PPKI', bilanganKelas: 2, bilanganPelajar: 19 },
  ],
  kpiPengurusan: [
    { bil: 1, sasaran: 'Mencapai prestasi 85 % perbelanjaan PCG sekolah pada bulan September.', pagePdf: 34, pagePrinted: 28 },
    { bil: 2, sasaran: 'Mengurangkan 2 % kakitangan yang hadir lewat ke sekolah.', pagePdf: 34, pagePrinted: 28 },
    { bil: 3, sasaran: 'Mencapai sijil audit cemerlang dalam pengurusan kewangan', pagePdf: 34, pagePrinted: 28 },
    { bil: 4, sasaran: 'Memastikan 100% maklumat guru di dalam HRMIS pada tahap berintegriti.', pagePdf: 34, pagePrinted: 28 },
    { bil: 5, sasaran: 'Memastikan 95 % guru dan AKP mencapai tahap cemerlang dalam penilaian PBPPP', pagePdf: 34, pagePrinted: 28 },
    { bil: 6, sasaran: 'Mencapai 100 % guru menghantar e-rph kepada pentadbir', pagePdf: 34, pagePrinted: 28 },
    { bil: 7, sasaran: 'Mencapai 80% peratus guru yang melindungi masa instruksional.', pagePdf: 34, pagePrinted: 28 },
    { bil: 8, sasaran: 'Memastikan sekurang-kurangnya 2 PLC dan LADAP dilaksanakan di bawah pengurusan', pagePdf: 34, pagePrinted: 28 },
    { bil: 9, sasaran: 'Memastikan 3 orang guru yang mengambil Cuti Rehat Khas (CRK) dalam sehari sahaja kecuali kes-kes kecemasan atas budi bicara Ketua Jabatan', pagePdf: 34, pagePrinted: 28 },
    { bil: 10, sasaran: 'Memastikan 100 % guru dapat mencapai Kompetensi 40 JAM mata kredit untuk guru dan AKP sebelum bulan Oktober.', pagePdf: 34, pagePrinted: 28 },
  ],
  kpiKurikulum: [
    { bil: 1, item: 'Peratus lulus/ layak sijil SPM', tov: '67%', kpi: '80%', tindakan: 'SUP SPM', pagePdf: 79, pagePrinted: 73 },
    { bil: 2, item: 'Peratus lulus semua mata pelajaran bagi SPM', tov: '6.67%', kpi: '50%', tindakan: 'SUP SPM', pagePdf: 79, pagePrinted: 73 },
    { bil: 3, item: "Bilangan Straight 'A'", tov: '0 orang', kpi: '3 orang', tindakan: 'SUP SPM', pagePdf: 79, pagePrinted: 73 },
    { bil: 4, item: 'Gred Purata Sekolah untuk SPM', tov: '6.70', kpi: '4.85', tindakan: 'SUP SPM', pagePdf: 79, pagePrinted: 73 },
    { bil: 5, item: 'Pencapaian TP PBD setiap matapelajaran', tov: '95 % >= TP 3', kpi: '100 % >= TP3', tindakan: 'SU PBD', pagePdf: 79, pagePrinted: 73 },
  ],
};

export const CANONICAL_DEPARTMENTS = [
  { code: 'PENTADBIRAN', name: 'Pengurusan & Pentadbiran', category: 'Pengurusan Tertinggi', headName: 'NORLEILA BINTI ISMAIL', pagePdf: 24, pagePrinted: 18 },
  { code: 'BAHASA', name: 'Bidang Bahasa', category: 'Bidang Akademik', headName: 'MUSLIHA BINTI ALI MUSA', pagePdf: 25, pagePrinted: 19 },
  { code: 'SAINS_MATEMATIK', name: 'Bidang Sains dan Matematik', category: 'Bidang Akademik', headName: 'NORALIZA BINTI MOHD ALI', pagePdf: 25, pagePrinted: 19 },
  { code: 'TEKNIK_VOKASIONAL', name: 'Bidang Teknik & Vokasional', category: 'Bidang Akademik', headName: 'KHAIRULAZHAR BIN MOHD', pagePdf: 25, pagePrinted: 19 },
  { code: 'KEMANUSIAAN', name: 'Bidang Kemanusiaan', category: 'Bidang Akademik', headName: 'HAJI MOHD ZULKHAIRI BIN MAT HASSAN @ RODIN', pagePdf: 25, pagePrinted: 19 },
  { code: 'PPKI', name: 'Program Pendidikan Khas Integrasi (PPKI)', category: 'Pendidikan Khas', headName: 'UMMU HABIBAH BINTI WAN ABDULLAH', pagePdf: 244, pagePrinted: 235 },
  { code: 'KAUNSELING', name: 'Unit Bimbingan & Kaunseling', category: 'Hal Ehwal Murid', headName: 'ZATI IWANI BINTI MOHD JOHARI', pagePdf: 229, pagePrinted: 220 },
  { code: 'PSS', name: 'Pusat Sumber Sekolah (PSS)', category: 'Kurikulum', headName: 'ROSILAWATI BINTI MD YUNUS', pagePdf: 88, pagePrinted: 82 },
  { code: 'AKP', name: 'Anggota Kumpulan Pelaksana (AKP)', category: 'Pentadbiran Pejabat & Makmal', headName: 'SITI ZAHARIAH BINTI KILAN', pagePdf: 27, pagePrinted: 21 },
];

export const CANONICAL_TEACHERS: CanonicalTeacher[] = [
  { bil: 1, fullName: 'NORLEILA BINTI ISMAIL', jawatanHakiki: 'PENGETUA', gred: 'DG14', opsyen: 'BAHASA MELAYU', phone: '013-3993168', unitBidang: 'PENTADBIRAN', panitiaList: ['Bahasa Melayu'], isPentadbir: true, pagePdf: 25, pagePrinted: 19, aliases: ['Norleila binti Ismail', 'Pn. Norleila bt Ismail', 'Puan Norleila binti Ismail'] },
  { bil: 2, fullName: 'RUSLAN BIN MD ISA', jawatanHakiki: 'PENOLONG KANAN PENTADBIRAN', gred: 'DG12', opsyen: 'SAINS', phone: '010-3086491', unitBidang: 'PENTADBIRAN', panitiaList: ['Sains'], isPentadbir: true, pagePdf: 25, pagePrinted: 19, aliases: ['Ruslan bin Md Isa'] },
  { bil: 3, fullName: 'ROZITA BINTI OTHMAN', jawatanHakiki: 'PENOLONG KANAN HEM', gred: 'DG13', opsyen: 'SAINS RUMAH TANGGA', phone: '013-2397652', unitBidang: 'PENTADBIRAN', panitiaList: ['Sains Rumah Tangga'], isPentadbir: true, pagePdf: 25, pagePrinted: 19, aliases: ['Rozita binti Othman', 'Pn. Rozita binti Othman', 'Puan Rozita binti Othman'] },
  { bil: 4, fullName: 'HAJAH SARINA BINTI NIK HASSAN', jawatanHakiki: 'PENOLONG KANAN KOKURIKULUM', gred: 'DG13', opsyen: 'KESUSASTERAAN MELAYU', phone: '019-6585449', unitBidang: 'PENTADBIRAN', panitiaList: ['Kesusasteraan Melayu Komunikatif'], isPentadbir: true, pagePdf: 25, pagePrinted: 19, aliases: ['Hajah Sarina binti Nik Hassan', 'Pn. Hjh Sarina binti Nik Hassan', 'Hjh Sarina binti Nik Hassan', 'Sarina binti Nik Hassan'] },
  { bil: 5, fullName: 'HAJI MOHD ZULKHAIRI BIN MAT HASSAN @ RODIN', jawatanHakiki: 'GKMP KEMANUSIAAN', gred: 'DG12', opsyen: 'PENDIDIKAN AGAMA ISLAM', phone: '011-10872603', unitBidang: 'KEMANUSIAAN', panitiaList: ['Pendidikan Islam'], isPentadbir: true, pagePdf: 25, pagePrinted: 19, aliases: ['Mohd Zulkhairi Bin Mat Hassan @ Rodin', 'Mohd Zulkhairi Bin Mat Hassan @ Radin', 'Mohd Zulkhairi bin Mat Hassan', 'Hj. Mohd Zulkhairi Bin Mat Hassan'] },
  { bil: 6, fullName: 'MUSLIHA BINTI ALI MUSA', jawatanHakiki: 'GKMP BAHASA', gred: 'DG12', opsyen: 'BAHASA MELAYU', phone: '013-6452792', unitBidang: 'BAHASA', panitiaList: ['Bahasa Melayu'], isPentadbir: true, pagePdf: 25, pagePrinted: 19, aliases: ['Musliha binti Ali Musa'] },
  { bil: 7, fullName: 'KHAIRULAZHAR BIN MOHD', jawatanHakiki: 'GKMP TEKNIK & VOKASIONAL', gred: 'DG12', opsyen: 'REKACIPTA', phone: '013-6437555', unitBidang: 'TEKNIK_VOKASIONAL', panitiaList: ['Reka Bentuk & Teknologi'], isPentadbir: true, pagePdf: 25, pagePrinted: 19, aliases: ['Khairulazhar Bin Mohd'] },
  { bil: 8, fullName: 'NORALIZA BINTI MOHD ALI', jawatanHakiki: 'GKMP SAINS MATEMATIK', gred: 'DG10', opsyen: 'SAINS DENGAN PENDIDIKAN (BIOLOGI)', phone: '013-5305581', unitBidang: 'SAINS_MATEMATIK', panitiaList: ['Biologi', 'Sains'], isPentadbir: true, pagePdf: 25, pagePrinted: 19, aliases: ['Noraliza Binti Mohd Ali'] },
  { bil: 9, fullName: 'AHMAD ROIYAN BIN MOHD SHAIKHUDIN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG9', opsyen: 'PENGKHUSUSAN PENDIDIKAN AL QURAN', phone: '014-5456807', unitBidang: 'KEMANUSIAAN', panitiaList: ['Pendidikan Islam'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Ahmad Roiyan Bin Mohd Shaikhudin', 'Ahmad Roiyan Bin Mohd Shaikhudun', 'Ahmad Roiyan Mohd Shaikhudin', 'Ahmad Royani Bin Mohd Shaikhudin', 'Ahmad Roiyan'] },
  { bil: 10, fullName: 'ANIS SYAZWANI BINTI MOHD ROSLY', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG9', opsyen: 'P. MORAL/SASTERA', phone: '013-4356277', unitBidang: 'KEMANUSIAAN', panitiaList: ['Pendidikan Moral', 'Kesusasteraan Melayu Komunikatif'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Anis Syazwani Binti Mohd Rosly', 'Anis Syazwani binti Rosly', 'Anis Syazwani'] },
  { bil: 11, fullName: 'AZMAN BIN ZAINAL', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG12', opsyen: 'KESUSASTERAAN MELAYU', phone: '011-12138517', unitBidang: 'BAHASA', panitiaList: ['Bahasa Melayu', 'Kesusasteraan Melayu Komunikatif'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Azman Bin Zainal'] },
  { bil: 12, fullName: 'JAMES THONG WAI MENG', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG13', opsyen: 'TESL', phone: '019-6588963', unitBidang: 'BAHASA', panitiaList: ['Bahasa Inggeris'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['James Thong Wai Meng'] },
  { bil: 13, fullName: 'KAMARUDIN BIN RAZAK', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG13', opsyen: 'MATEMATIK', phone: '016-2186556', unitBidang: 'SAINS_MATEMATIK', panitiaList: ['Matematik'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Kamarudin Bin Razak', 'Kamaruddin Bin Razak'] },
  { bil: 14, fullName: 'MARZIANA BINTI MD SARI', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG10', opsyen: 'KEUSAHAWANAN & PERDAGANGAN', phone: '019-6258078', unitBidang: 'TEKNIK_VOKASIONAL', panitiaList: ['Perniagaan', 'Perakaunan'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Marziana Binti Md Sari'] },
  { bil: 15, fullName: 'MISMAH BINTI SALMAN', jawatanHakiki: 'GURU PPKI', gred: 'DG12', opsyen: 'PENDIDIKAN (PENDIDIKAN KHAS)', phone: '011-11071353', unitBidang: 'PPKI', panitiaList: ['PPKI'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Mismah binti Salman', 'Puan Mismah binti Salman'] },
  { bil: 16, fullName: 'MOHD SYAHRUDDIN BIN MOHD SALLEH', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG9', opsyen: 'PENDIDIKAN JASMANI & KESIHATAN', phone: '012-9391685', unitBidang: 'KEMANUSIAAN', panitiaList: ['Pendidikan Jasmani & Kesihatan'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Mohamad Syahruddin bin Mohd Salleh', 'Mohd Syahruddin Bin Mohd Salleh', 'Mohd Syahruddin Bin Mohd Sallaeh', 'Syahrudin bin Mohd Salleh', 'Mohd Syahruddin'] },
  { bil: 17, fullName: 'MOHD ZARUL AZHAM BIN NORDIN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG9', opsyen: 'SAINS', phone: '011-11827167', unitBidang: 'SAINS_MATEMATIK', panitiaList: ['Sains'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Mohd Zarul Azham bin Nordin', 'Mohd Zarul Azham Bin Norrdin', 'Mohd Zarul'] },
  { bil: 18, fullName: 'MUHAMAD RIDWAN BIN SAPIAN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG9', opsyen: 'GEOGRAFI', phone: '013-5494351', unitBidang: 'KEMANUSIAAN', panitiaList: ['Geografi'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Mohamad Ridwan bin Sapian', 'Mohamad Ridhwan bin Sapian', 'Mohamad Ridhwan bin Sapin', 'Muhamad Ridwan bin Sapian', 'Muhammad Ridwan'] },
  { bil: 19, fullName: 'MUHAMMAD ALIF EZHAM BIN OSMAN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG9', opsyen: 'BAHASA MELAYU', phone: '019-3459972', unitBidang: 'BAHASA', panitiaList: ['Bahasa Melayu'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Muhammad Alif Ezham bin Osman', 'Muhammad Alif Izham Bin Osman', 'Muhammad Aliff Ezham Bin Osman', 'Muhammad Alif Fezham Bin Osman', 'Muhammad Alif Ezham Osman', 'Aliff Ezham'] },
  { bil: 20, fullName: 'MUHAMMAD FADHLI AZIM BIN AHMAD', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG9', opsyen: 'REKA CIPTA & RBT', phone: '014-5025426', unitBidang: 'TEKNIK_VOKASIONAL', panitiaList: ['Reka Bentuk & Teknologi', 'Produksi Reka Tanda'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Muhammad Fadhli Azim Bin Ahmad', 'Mohd Fadzhli Azim Bin Ahmad', 'Muhammad Fadhli Azim Ahmad', 'Muhamad Fahdli Azim'] },
  { bil: 21, fullName: 'MUHAMMAD IBRAHIM AZFAR BIN HARUN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG9', opsyen: 'PENDIDIKAN JASMANI & KESIHATAN', phone: '011-11489143', unitBidang: 'KEMANUSIAAN', panitiaList: ['Pendidikan Jasmani & Kesihatan'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Muhammad Ibrahim Azfar Bin Harun', 'Muhamad Ibrahim Azfar Bin Harun', 'Muhammad Ibrahim Azfar Harun', 'Mohd Ibrahim Azfar', 'Ibrahim Azfar'] },
  { bil: 22, fullName: 'MUHAMMAD SYAFIQ BIN MADZAILI', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG10', opsyen: 'TESL', phone: '019-3799549', unitBidang: 'BAHASA', panitiaList: ['Bahasa Inggeris'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Muhammad Syafiq Bin Mad Zaili', 'Mohamad Syafiq Bin Madzaili', 'Muhammad Syafiq bin Madzaili', 'Muhamad Syafiq', 'Muhammad Syafiq'] },
  { bil: 23, fullName: 'NAJAT BINTI MD MUHTAR', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG 9', opsyen: 'BIOLOGI', phone: '013-4353206', unitBidang: 'SAINS_MATEMATIK', panitiaList: ['Biologi', 'Sains'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Najat binti Md Muhtar', 'Najat Binti Md Mohtar', 'Najat Binti Md Muktar'] },
  { bil: 24, fullName: 'NIK NUR NADIA SHAHERA BINTI NIK MUHD NUR AZRI', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG9', opsyen: 'REKA BENTUK & TEKNOLOGI', phone: '011-26935404', unitBidang: 'TEKNIK_VOKASIONAL', panitiaList: ['Reka Bentuk & Teknologi'], isPentadbir: false, pagePdf: 25, pagePrinted: 19, aliases: ['Nik Nur Nadia Syahera Binti Nik Nur', 'Nik Nur Nadia Shahera Binti Nik Muhd Nur', 'Nik Nur Nadia Shahera BT Mohd Nor Azri', 'Nik Nadia Shahera bt Mohd Nor Azri', 'Nik Nadia Shahera binti Nik Nur Mohd Azri', 'Nik Nur Nadia Syahera', 'Nik Nur Nadia Shahera'] },
  { bil: 25, fullName: 'NOOR HAIZAWAR BINTI ZULKFLY', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG10', opsyen: 'BAHASA ARAB', phone: '019-6693925', unitBidang: 'BAHASA', panitiaList: ['Bahasa Arab'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Noor Haizawar binti Zulkfly', 'Noor Haizawar binti Zulkefly', 'Noor Haizawar Binti Zulkifly', 'Norhaizawar Binti Zulkfly', 'Noor Haizawar Binti Zulkefly', 'Noor Haizwar Binti Zulkefly', 'Noor Haizawar Binti Zulkifli', 'Noor Haizawar'] },
  { bil: 26, fullName: 'NOR ATIQAH BINTI HARUN', jawatanHakiki: 'GURU KAUNSELING', gred: 'DG9', opsyen: 'GURU KAUNSELING', phone: '011-11955339', unitBidang: 'KAUNSELING', panitiaList: ['Bimbingan & Kaunseling'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Nor Atiqah binti Harun', 'Pn. Nur Atiqah binti Harun'] },
  { bil: 27, fullName: 'NOR AZIAN BINTI MAALEH', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG13', opsyen: 'BAHASA MELAYU', phone: '013-6077213', unitBidang: 'BAHASA', panitiaList: ['Bahasa Melayu'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Nor Azian binti Maaleh', "Nor Azian Binti Maa'leh", "Nor Azian Binti Ma'aleh", 'Nor Azian bin Maaleh'] },
  { bil: 28, fullName: 'NOR AZIELA BINTI OTHMAN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG10', opsyen: 'PERDAGANGAN', phone: '019-6665719', unitBidang: 'TEKNIK_VOKASIONAL', panitiaList: ['Perniagaan'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Nor Aziela Binti Othman', 'Nor Aziela'] },
  { bil: 29, fullName: 'NORFAIZA BINTI MOHSIN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG12', opsyen: 'MATEMATIK', phone: '013-6378667', unitBidang: 'SAINS_MATEMATIK', panitiaList: ['Matematik', 'Matematik Tambahan'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Norfaiza binti Mohsin', 'Nor Faiza binti Mohsin', 'Norfaiza bt Mohsin', 'Nor Faiza bt Mohsin', 'Norfaiza'] },
  { bil: 30, fullName: 'NURFAZIRA BINTI DENAN@ADNAN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG 9', opsyen: 'REKA BENTUK & TEKNOLOGI', phone: '016-9879326', unitBidang: 'TEKNIK_VOKASIONAL', panitiaList: ['Reka Bentuk & Teknologi'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Nurfazira binti Denan@Adnan', 'Nurfazira Binti Denan @ Adnan', 'Nurfazira Binti Denan(Adnan)', 'Nor Fazira Binti Denan@Adnan', 'Nor Fazira Binti Adnan ( Denan )', 'Nor Fazira Binti Adnan', 'Norfazira Denan', 'Nor Fazira'] },
  { bil: 31, fullName: 'NUR’ ALIMAH BINTI KAMALUDIN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG10', opsyen: 'ELEKTRIK', phone: '012-3858463', unitBidang: 'TEKNIK_VOKASIONAL', panitiaList: ['Menservis Peralatan Elektrik Domestik'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Nur Alimah binti kamaludin', "Nur'Alimah Binti Kamaludin", 'Nur Alimah Binti Kamalludin', 'Nur Alimah'] },
  { bil: 32, fullName: 'NUR AISYAH BINTI BADRON', jawatanHakiki: 'GURU PENDIDIKAN ISLAM', gred: 'DG 9', opsyen: 'PENDIDIKAN ISLAM', phone: '014-2938308', unitBidang: 'KEMANUSIAAN', panitiaList: ['Pendidikan Islam'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Nur Aisyah Binti Badron', 'Nur Aisyah'] },
  { bil: 33, fullName: 'HJH NUR ALYANI FARHANA BINTI GHAZALI', jawatanHakiki: 'GURU PENDIDIKAN ISLAM', gred: 'DG 9', opsyen: 'PENDIDIKAN ISLAM', phone: '014-5070814', unitBidang: 'KEMANUSIAAN', panitiaList: ['Pendidikan Islam'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Hjh Nur Alyani Farhana Binti Ghazali', 'Hjh Nul Alyani Farhana Binti Ghazali', 'Hjh Nur Alyani Farhana Ghazali', 'Nur Alyani Farhana'] },
  { bil: 34, fullName: 'NUR ATIQAH BINTI KHAILIZAN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG 9', opsyen: 'MATEMATIK', phone: '011-39923271', unitBidang: 'SAINS_MATEMATIK', panitiaList: ['Matematik', 'Asas Sains Komputer'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Nur Atiqah binti Khailizan', 'Nur Atiqah binti Khalilzan', 'Nur Atikah binti Khailizan', 'Nur Atiqah Khailizan'] },
  { bil: 35, fullName: 'NURUL AMIRAH BINTI MOHD FUAD', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG 9', opsyen: 'REKA BENTUK & TEKNOLOGI', phone: '010-9322248', unitBidang: 'TEKNIK_VOKASIONAL', panitiaList: ['Reka Bentuk & Teknologi'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Nurul Amirah Binti Mohd Fuad', 'Nurul Amira Binti Mohd Fuad', 'Nurul Amirah'] },
  { bil: 36, fullName: 'NURUL HUSNA BINTI MOHAMAD NASIR', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG 9', opsyen: 'BAHASA ARAB', phone: '019-3556867', unitBidang: 'BAHASA', panitiaList: ['Bahasa Arab'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Nurul Husna Binti Mohamad Nasir', 'Nurul Husna Binti Mohd Nasir'] },
  { bil: 37, fullName: 'ROSILAWATI BINTI MD YUNUS', jawatanHakiki: 'GURU MEDIA', gred: 'DG10', opsyen: 'PERDAGANGAN / PERGAJIAN PERDAGANGAN', phone: '018-3691015', unitBidang: 'PSS', panitiaList: ['Perniagaan'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Rosilawati binti Md Yunus', 'Rosilawati Binti Md Yunos', 'Rosilawati binti Yunus', 'Rosilawati'] },
  { bil: 38, fullName: 'ROSNIZAWATI BINTI ABDULLAH', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG 9', opsyen: 'BAHASA MELAYU', phone: '017-9395549', unitBidang: 'BAHASA', panitiaList: ['Bahasa Melayu'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Rosnizawati Binti Abdullah'] },
  { bil: 39, fullName: 'SHARIFAH RADZIAH BINTI ZANI', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG12', opsyen: 'SAINS', phone: '012-5602505', unitBidang: 'SAINS_MATEMATIK', panitiaList: ['Sains', 'Kimia'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Sharifah Radziah Binti Zani', 'Sharifah Radziah Binti Zaini', 'Sharifah Radziah'] },
  { bil: 40, fullName: 'SHARIZAD BINTI ABDUL SAMAD', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG12', opsyen: 'BAHASA INGGERIS', phone: '012-8335250', unitBidang: 'BAHASA', panitiaList: ['Bahasa Inggeris'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Sharizad Binti Abd Samad', 'Sharizad Bin Abdul Samad', 'Shahrizad Binti Abdul Samad', 'Sharizad binti Abd Samad', 'Sharizad'] },
  { bil: 41, fullName: 'SITI AISHAH BINTI MOHD SALIM', jawatanHakiki: 'GURU PPKI', gred: 'DG12', opsyen: 'PENDIDIKAN (PENDIDIKAN KHAS)', phone: '019-3962621', unitBidang: 'PPKI', panitiaList: ['PPKI'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Siti Aishah binti Mohd Salim', 'Siti Aishah Bin Mohd Salim', 'Siti Aishah Binti Salim', 'Siti Aisyah binti Mohd Salim', 'Siti Aisyah Mohd Salim', 'Puan Siti Aishah binti Mohd Salim'] },
  { bil: 42, fullName: 'SITI NOOR AZARIYAH BINTI MOHAMAD ZIN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG14', opsyen: 'KESUSASTERAAN MELAYU', phone: '013-7968635', unitBidang: 'BAHASA', panitiaList: ['Kesusasteraan Melayu Komunikatif', 'Bahasa Melayu'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Siti Noor Azariyah binti Mohd Zin', 'Siti Noor Azariyah Binti Mohamad Zin', 'Siti Noor Azariyah Mohamad Zin'] },
  { bil: 43, fullName: 'SITI NOR AMIRA BINTI ZINOL', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG10', opsyen: 'SAINS', phone: '013-5142604', unitBidang: 'SAINS_MATEMATIK', panitiaList: ['Sains', 'Fizik'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Siti Nor Amira Binti Zinol', 'Siti Nor Amira'] },
  { bil: 44, fullName: 'SITI NURUL HIDAYAH BINTI ABD. RAHMAN', jawatanHakiki: 'GURU PENDIDIKAN ISLAM', gred: 'DG10', opsyen: 'PENDIDIKAN ISLAM', phone: '013-9466159', unitBidang: 'KEMANUSIAAN', panitiaList: ['Pendidikan Islam'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Siti Nurul Hidayah binti Abdul Rahman', 'Siti Nurul Hidayah Binti Abd Rahman', 'Siti Nurul Hidayah'] },
  { bil: 45, fullName: 'UMMU HABIBAH BINTI WAN ABDULLAH', jawatanHakiki: 'GURU PPKI', gred: 'DG12', opsyen: 'PENDIDIKAN KHAS', phone: '019-2862460', unitBidang: 'PPKI', panitiaList: ['PPKI'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Ummu Habibah binti Wan Abdullah', 'Ummu Habibah Wan Abdullah', 'Puan Ummu Habibah binti Wan Abdullah'] },
  { bil: 46, fullName: 'VITHUOSHA A/P SIVARAJAN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG 9', opsyen: 'BAHASA INGGERIS', phone: '016-2490605', unitBidang: 'BAHASA', panitiaList: ['Bahasa Inggeris'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Vithuosha a/p Sivarajan', 'Vithuosha A/P Sivarajan', 'Viithuosha A/P Sivarajan'] },
  { bil: 47, fullName: 'YAP LAN MOI', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG13', opsyen: 'BAHASA CINA', phone: '013-6443168', unitBidang: 'BAHASA', panitiaList: ['Bahasa Cina'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Yap Lan Moi'] },
  { bil: 48, fullName: 'YUSLIDA BINTI YAHAYA', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG10', opsyen: 'PERDAGANGAN / PERGAJIAN PERDAGANGAN', phone: '011-11864266', unitBidang: 'TEKNIK_VOKASIONAL', panitiaList: ['Perniagaan'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Yuslida Binti Yahaya', 'Yuslida Bt Yahaya', 'Yuslida Binti Yahya', 'Yuslida'] },
  { bil: 49, fullName: 'ZATI IWANI BINTI MOHD JOHARI', jawatanHakiki: 'GURU KAUNSELING', gred: 'DG9', opsyen: 'BIMBINGAN DAN KAUNSELING', phone: '011-33396904', unitBidang: 'KAUNSELING', panitiaList: ['Bimbingan & Kaunseling'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Zati Iwani binti Mohd Johari', 'Zati Iwani binti Johari', 'Zati Iwani', 'Pn Zati Iwani binti Mohd Johari'] },
  { bil: 50, fullName: 'UMI RASYIDAH BINTI MOHD SALIHIN', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG 9', opsyen: 'MATEMATIK', phone: '013-9554877', unitBidang: 'SAINS_MATEMATIK', panitiaList: ['Matematik'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Umi Rasyidah Binti Mohamad Salehin', 'Umi Rasyidah Binti Mohd Salehin', 'Umi Rasyidah Binti Muhamad Salihin', 'Umi Rasyidah Binti Ahmad Salehin', 'Umi Rasyidah'] },
  { bil: 51, fullName: 'WARDAH BINTI HASRI', jawatanHakiki: 'GURU AKADEMIK BIASA', gred: 'DG 9', opsyen: 'PENDIDIKAN ISLAM', phone: '011-72615922', unitBidang: 'KEMANUSIAAN', panitiaList: ['Pendidikan Islam'], isPentadbir: false, pagePdf: 26, pagePrinted: 20, aliases: ['Wardah Binti Hasri', 'Wardah'] },
];

export const CANONICAL_STAFF: CanonicalStaff[] = [
  { bil: 1, fullName: 'MAZNI BINTI MAHMUD', jawatan: 'PEMBANTU MAKMAL', gred: 'C2', phone: '013-6808349', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Mazni binti Mahmud'] },
  { bil: 2, fullName: 'MUHAMAD ASWAD BIN MOHD FAUZI', jawatan: 'PEMBANTU PENGURUSAN MURID', gred: 'N1', phone: '014-3801846', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Muhamad Aswad Bin Mohd Fauzi', 'Muhammad Aswad Bin Mohd Fauzi'] },
  { bil: 3, fullName: 'MUHAMMAD HAZIQ BIN ABDUL HAMID', jawatan: 'PEMANDU KENDERAAN', gred: 'H1', phone: '011-14758561', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Muhammad Haziq Bin Abdul Hamid', 'Mohd Haziq Bin Abd Hamid'] },
  { bil: 4, fullName: 'NORHISYAMUDIN BIN MUSTAFA', jawatan: 'PEMBANTU MAKMAL', gred: 'C2', phone: '011-26616900', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Norhisyamudin bin Mustafa', 'Nor Hisyamudin bin Mustafa', 'Norhisyamudin bin Mustafar'] },
  { bil: 5, fullName: 'ROSEMAWATI BINTI ABD RAHMAN', jawatan: 'PEMBANTU TADBIR (P/O)', gred: 'N2', phone: '012-2296402', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Rosemawati binti Abd Rahman', 'Rosmawati Binti Abd Rahman'] },
  { bil: 6, fullName: 'SITI AISHAH BINTI ABJAT', jawatan: 'PEMBANTU MAKMAL', gred: 'C2', phone: '011-37054869', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Siti Aishah binti Abjat', 'Siti Aisyah binti Abjat'] },
  { bil: 7, fullName: 'SITI ZAHARIAH BINTI KILAN', jawatan: 'KETUA PEMBANTU TADBIR (P/O)', gred: 'N3', phone: '013-6192487', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Siti Zahariah binti Kilan'] },
  { bil: 8, fullName: 'ZULKAFLI AMIN BIN AZIZ', jawatan: 'PEMBANTU KHIDMAT AM', gred: 'H1', phone: '019-7016177', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Zulkafli Amin Bin Aziz'] },
  { bil: 9, fullName: 'ZULKEFLY BIN ABDUL RAHMAN', jawatan: 'PEMBANTU MAKMAL', gred: 'C2', phone: '019-3094642', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Zulkefly Bin Abdul Rahman', 'Zulkefli bin Abdul Rahman', 'Zulkfly Bin Abdul Rahman'] },
  { bil: 10, fullName: 'MUHAMMAD ALLIF BIN RONZI', jawatan: 'PEMBANTU KHIDMAT AM', gred: 'H1', phone: '011-29939713', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Muhammad Allif bin Ronzi', 'Muhamad Allif bin Ronzi', 'Allif bin Ronzi', 'Muhammad Allif'] },
  { bil: 11, fullName: 'NUR NASUHA BINTI AZHAR', jawatan: 'PEMBANTU TADBIR (P/O)', gred: 'N1', phone: '012-5054389', unit: 'AKP', pagePdf: 27, pagePrinted: 21, aliases: ['Nur Nasuha binti Azhar', 'Nasuha binti Azhar', 'Nur Nasuha'] },
];

export interface CanonicalEvent {
  title: string;
  eventType: 'CUTI_AM' | 'PENGGAL' | 'CUTI_PERAYAAN' | 'PEPERIKSAAN' | 'KERJA_KURSUS' | 'PROGRAM_KURIKULUM' | 'PROGRAM_KOKURIKULUM' | 'PROGRAM_HEM' | 'PERHIMPUNAN_KOKO';
  unitCategory: 'UMUM' | 'PENTADBIRAN' | 'KURIKULUM' | 'KOKURIKULUM' | 'HEM';
  startDate: string | null;
  endDate: string | null;
  dateLabelVerbatim: string;
  coordinator: string | null;
  secretary: string | null;
  notes: string | null;
  pagePdf: number;
  pagePrinted: number;
  section: string;
  status: 'Disahkan' | 'PERLU PENGESAHAN';
}

export const CANONICAL_EVENTS: CanonicalEvent[] = [
  // Hari Kelepasan Am Negeri Sembilan 2027 (PDF p.20, Printed p.17)
  { title: 'Tahun Baru (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-01-01', endDate: '2027-01-01', dateLabelVerbatim: '1 JANUARI 2027 (JUMAAT)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Israk dan Mikraj (N)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-01-06', endDate: '2027-01-06', dateLabelVerbatim: '6 JANUARI 2027 (RABU)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Negeri Sembilan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Keputeraan DYMM Tuanku Yang Dipertuan Besar Negeri Sembilan (N)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-01-14', endDate: '2027-01-14', dateLabelVerbatim: '14 JANUARI 2027 (KHAMIS)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Negeri Sembilan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Thaipusam (N)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-01-22', endDate: '2027-01-22', dateLabelVerbatim: '22 JANUARI 2027 (JUMAAT)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Negeri Sembilan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Tahun Baru Cina (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-02-06', endDate: '2027-02-07', dateLabelVerbatim: '6 – 7 FEBRUARI 2027 (SABTU - AHAD)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Raya Aidilfitri', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-03-10', endDate: '2027-03-11', dateLabelVerbatim: '10 – 11 MAC 2027 (RABU - KHAMIS)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Pekerja (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-05-01', endDate: '2027-05-01', dateLabelVerbatim: '1 MEI 2027 (SABTU)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Raya Haji (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-05-17', endDate: '2027-05-17', dateLabelVerbatim: '17 MEI 2027 (ISNIN)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Wesak', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-05-20', endDate: '2027-05-20', dateLabelVerbatim: '20 MEI 2027 (KHAMIS)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Awal Muharam (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-06-06', endDate: '2027-06-06', dateLabelVerbatim: '6 JUN 2027 (AHAD)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Keputeraan Yang Di-Pertuan Agong (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-06-07', endDate: '2027-06-07', dateLabelVerbatim: '7 JUN 2027 (ISNIN)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Keputeraan Nabi Muhammad SAW (Maulidurrasul) (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-08-15', endDate: '2027-08-15', dateLabelVerbatim: '15 OGOS 2027 (AHAD)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Kebangsaan (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-08-31', endDate: '2027-08-31', dateLabelVerbatim: '31 OGOS 2027 (SELASA)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Malaysia (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-09-16', endDate: '2027-09-16', dateLabelVerbatim: '16 SEPTEMBER 2027 (KHAMIS)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Deepavali (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-10-28', endDate: '2027-10-28', dateLabelVerbatim: '28 OKTOBER 2027 (KHAMIS)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },
  { title: 'Hari Krismas (P)', eventType: 'CUTI_AM', unitCategory: 'UMUM', startDate: '2027-12-25', endDate: '2027-12-25', dateLabelVerbatim: '25 DISEMBER 2027 (SABTU)', coordinator: null, secretary: null, notes: 'Hari Kelepasan Am Persekutuan', pagePdf: 20, pagePrinted: 14, section: 'Jadual Hari Kelepasan Am Negeri Sembilan 2027', status: 'Disahkan' },

  // Perincian Penggal Persekolahan Kumpulan B Negeri Sembilan 2027 (PDF p.21, Printed p.18)
  { title: 'Penggal 1 Persekolahan (Fasa 1)', eventType: 'PENGGAL', unitCategory: 'PENTADBIRAN', startDate: '2027-01-04', endDate: '2027-03-05', dateLabelVerbatim: '04.01.2027 - 05.03.2027 (39 Hari, 9 Minggu)', coordinator: null, secretary: null, notes: 'Kumpulan B (Negeri Sembilan)', pagePdf: 21, pagePrinted: 15, section: 'Kalendar Akademik Sesi 2027 Kumpulan B', status: 'PERLU PENGESAHAN' },
  { title: 'Cuti Penggal 1, Tahun 2027', eventType: 'PENGGAL', unitCategory: 'PENTADBIRAN', startDate: '2027-03-06', endDate: '2027-03-14', dateLabelVerbatim: '06.03.2027 - 14.03.2027 (9 Hari, 1 Minggu)', coordinator: null, secretary: null, notes: 'Kumpulan B (Negeri Sembilan)', pagePdf: 21, pagePrinted: 15, section: 'Kalendar Akademik Sesi 2027 Kumpulan B', status: 'Disahkan' },
  { title: 'Penggal 1 Persekolahan (Fasa 2)', eventType: 'PENGGAL', unitCategory: 'PENTADBIRAN', startDate: '2027-03-15', endDate: '2027-05-21', dateLabelVerbatim: '15.03.2027 - 21.05.2027 (45 Hari, 10 Minggu)', coordinator: null, secretary: null, notes: 'Kumpulan B (Negeri Sembilan)', pagePdf: 21, pagePrinted: 15, section: 'Kalendar Akademik Sesi 2027 Kumpulan B', status: 'Disahkan' },
  { title: 'Cuti Pertengahan Tahun 2027', eventType: 'PENGGAL', unitCategory: 'PENTADBIRAN', startDate: '2027-05-22', endDate: '2027-06-06', dateLabelVerbatim: '22.05.2027 - 06.06.2027 (16 Hari, 2 Minggu)', coordinator: null, secretary: null, notes: 'Kumpulan B (Negeri Sembilan)', pagePdf: 21, pagePrinted: 15, section: 'Kalendar Akademik Sesi 2027 Kumpulan B', status: 'Disahkan' },
  { title: 'Penggal 2 Persekolahan (Fasa 1)', eventType: 'PENGGAL', unitCategory: 'PENTADBIRAN', startDate: '2027-06-07', endDate: '2027-08-27', dateLabelVerbatim: '07.06.2027 - 27.08.2027 (58 Hari, 12 Minggu)', coordinator: null, secretary: null, notes: 'Kumpulan B (Negeri Sembilan)', pagePdf: 21, pagePrinted: 15, section: 'Kalendar Akademik Sesi 2027 Kumpulan B', status: 'Disahkan' },
  { title: 'Cuti Penggal 2, Tahun 2027', eventType: 'PENGGAL', unitCategory: 'PENTADBIRAN', startDate: '2027-08-28', endDate: '2027-09-05', dateLabelVerbatim: '28.08.2027 - 05.09.2027 (9 Hari, 1 Minggu)', coordinator: null, secretary: null, notes: 'Kumpulan B (Negeri Sembilan)', pagePdf: 21, pagePrinted: 15, section: 'Kalendar Akademik Sesi 2027 Kumpulan B', status: 'Disahkan' },
  { title: 'Penggal 2 Persekolahan (Fasa 2)', eventType: 'PENGGAL', unitCategory: 'PENTADBIRAN', startDate: '2027-09-06', endDate: '2027-12-04', dateLabelVerbatim: '06.09.2027 - 04.12.2027 (61 Hari, 13 Minggu)', coordinator: null, secretary: null, notes: 'Kumpulan B (Negeri Sembilan) — pertindihan tarikh 04.12.2027 dengan Cuti Akhir', pagePdf: 21, pagePrinted: 15, section: 'Kalendar Akademik Sesi 2027 Kumpulan B', status: 'PERLU PENGESAHAN' },
  { title: 'Cuti Akhir Persekolahan Tahun 2027', eventType: 'PENGGAL', unitCategory: 'PENTADBIRAN', startDate: '2027-12-04', endDate: '2027-12-31', dateLabelVerbatim: '04.12.2027 - 31.12.2027 (28 Hari, 4 Minggu)', coordinator: null, secretary: null, notes: 'Kumpulan B (Negeri Sembilan)', pagePdf: 21, pagePrinted: 15, section: 'Kalendar Akademik Sesi 2027 Kumpulan B', status: 'PERLU PENGESAHAN' },

  // Cuti Perayaan KPM 2027 (PDF p.22, Printed p.19)
  { title: 'Cuti Tambahan KPM — Tahun Baharu Cina', eventType: 'CUTI_PERAYAAN', unitCategory: 'UMUM', startDate: '2027-02-05', endDate: '2027-02-12', dateLabelVerbatim: '05.02, 09.02, 10.02, 11.02, 12.02.2027', coordinator: null, secretary: null, notes: 'Lima (5) Hari Cuti Tambahan KPM untuk Kumpulan B', pagePdf: 22, pagePrinted: 16, section: 'Cuti Perayaan Sesi 2027', status: 'Disahkan' },
  { title: 'Cuti Tambahan KPM — Hari Raya Aidiladha', eventType: 'CUTI_PERAYAAN', unitCategory: 'UMUM', startDate: '2027-05-18', endDate: '2027-05-19', dateLabelVerbatim: '18.05.2027 (Selasa) & 19.05.2027 (Rabu)', coordinator: null, secretary: null, notes: 'Dua (2) Hari Cuti Tambahan KPM untuk Kumpulan B', pagePdf: 22, pagePrinted: 16, section: 'Cuti Perayaan Sesi 2027', status: 'Disahkan' },
  { title: 'Cuti Tambahan KPM — Hari Wesak', eventType: 'CUTI_PERAYAAN', unitCategory: 'UMUM', startDate: '2027-05-21', endDate: '2027-05-21', dateLabelVerbatim: '21.05.2027 (Jumaat)', coordinator: null, secretary: null, notes: 'Satu (1) Hari Cuti Tambahan KPM untuk Kumpulan B', pagePdf: 22, pagePrinted: 16, section: 'Cuti Perayaan Sesi 2027', status: 'Disahkan' },
  { title: 'Cuti Tambahan KPM — Hari Deepavali', eventType: 'CUTI_PERAYAAN', unitCategory: 'UMUM', startDate: '2027-10-27', endDate: '2027-10-29', dateLabelVerbatim: '27.10.2027 (Rabu) & 29.10.2027 (Jumaat)', coordinator: null, secretary: null, notes: 'Dua (2) Hari Cuti Tambahan KPM untuk Kumpulan B (kecuali Sarawak)', pagePdf: 22, pagePrinted: 16, section: 'Cuti Perayaan Sesi 2027', status: 'Disahkan' },

  // Penilaian dan Peperiksaan 2027 (PDF p.101, Printed p.95)
  { title: 'Ujian 1 T1 – T5', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-03-22', endDate: '2027-03-26', dateLabelVerbatim: '22-26 Mac 2027', coordinator: 'SUP DALAMAN', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'Peperiksaan Pertengahan Tahun Sesi Akademik (UPSA) Masuk markah PDS', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-05-03', endDate: '2027-05-14', dateLabelVerbatim: '3-14 Mei 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'Peperiksaan Akhir Sesi Akademik (UASA & PASA)', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-10-04', endDate: '2027-10-15', dateLabelVerbatim: '4 – 15 Okt 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'Ujian Tilawah al-Quran dan Hafazan (Percubaan)', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-07-19', endDate: '2027-07-23', dateLabelVerbatim: '19 Julai – 23 Julai 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'Ujian Bertutur BM dan BI (Percubaan)', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-07-26', endDate: '2027-08-06', dateLabelVerbatim: '26 Julai- 6 Ogos 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'UAS (Percubaan SPM) / Percubaan Matrik T3', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-08-09', endDate: '2027-08-11', dateLabelVerbatim: '9-11 Ogos 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'Peperiksaan Percubaan SPM', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-08-17', endDate: '2027-08-27', dateLabelVerbatim: '17- 27 Ogos 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'Ujian Amali Sains SPM / Matrik Tingkatan 3', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-10-01', endDate: '2027-10-31', dateLabelVerbatim: 'Oktober 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'Ujian Bertutur BM & BI SPM', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-11-01', endDate: '2027-11-30', dateLabelVerbatim: 'November 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'Ujian Mendengar BM & BI SPM', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-11-01', endDate: '2027-11-30', dateLabelVerbatim: 'November 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },
  { title: 'Ujian Bertulis SPM', eventType: 'PEPERIKSAAN', unitCategory: 'KURIKULUM', startDate: '2027-11-01', endDate: '2027-12-31', dateLabelVerbatim: 'November – Disember 2027', coordinator: 'SUP', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Penilaian dan Peperiksaan 2027', status: 'Disahkan' },

  // Kerja Kursus Mata Pelajaran Elektif (PDF p.101, Printed p.95)
  { title: 'Kerja Kursus PSV', eventType: 'KERJA_KURSUS', unitCategory: 'KURIKULUM', startDate: '2027-02-01', endDate: '2027-08-02', dateLabelVerbatim: '1 Feb-2 Ogos 2027', coordinator: 'GKMP & GURU SUBJEK', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Kerja Kursus Mata Pelajaran Elektif', status: 'Disahkan' },
  { title: 'Kerja Kursus Perniagaan', eventType: 'KERJA_KURSUS', unitCategory: 'KURIKULUM', startDate: '2027-05-03', endDate: '2027-08-02', dateLabelVerbatim: '3 Mei – 2 Ogos 2027', coordinator: 'GKMP & GURU SUBJEK', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Kerja Kursus Mata Pelajaran Elektif', status: 'Disahkan' },
  { title: 'Kerja Kursus Pertanian (Ting. 5 & Ting. 4)', eventType: 'KERJA_KURSUS', unitCategory: 'KURIKULUM', startDate: '2027-04-05', endDate: '2027-10-05', dateLabelVerbatim: 'Ting.5 (5 April-30 Jun 2027) | Ting 4 (2 Ogos-5 Oktober 2027)', coordinator: 'GKMP & GURU SUBJEK', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Kerja Kursus Mata Pelajaran Elektif', status: 'Disahkan' },
  { title: 'Kerja Kursus Sains Rumah Tangga (Ting. 5 & Ting. 4)', eventType: 'KERJA_KURSUS', unitCategory: 'KURIKULUM', startDate: '2027-04-05', endDate: '2027-10-05', dateLabelVerbatim: 'Ting.5 (5 April-30 Jun 2027) | Ting 4 (2 Ogos-5 Oktober 2027)', coordinator: 'GKMP & GURU SUBJEK', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Kerja Kursus Mata Pelajaran Elektif', status: 'Disahkan' },
  { title: 'Kerja Kursus Produksi Reka Tanda (Ting. 5 & Ting. 4)', eventType: 'KERJA_KURSUS', unitCategory: 'KURIKULUM', startDate: '2027-01-11', endDate: '2027-12-30', dateLabelVerbatim: 'Ting.5 (11 Jan-30 Sept 2027) | Ting 4 (11 Jan-30 Dis 2027)', coordinator: 'GKMP & GURU SUBJEK', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Kerja Kursus Mata Pelajaran Elektif', status: 'Disahkan' },
  { title: 'Kerja Kursus Perakaunan', eventType: 'KERJA_KURSUS', unitCategory: 'KURIKULUM', startDate: '2027-04-05', endDate: '2027-07-02', dateLabelVerbatim: '5 April – 02 Julai 2027', coordinator: 'GKMP & GURU SUBJEK', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Kerja Kursus Mata Pelajaran Elektif', status: 'Disahkan' },
  { title: 'Kerja Kursus MPED (Ting. 5 & Ting. 4)', eventType: 'KERJA_KURSUS', unitCategory: 'KURIKULUM', startDate: '2027-01-11', endDate: '2027-12-30', dateLabelVerbatim: 'Ting.5 (11 Jan-30 Sept 2027) | Ting 4 (11 Jan-30 Dis 2027)', coordinator: 'GKMP & GURU SUBJEK', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Kerja Kursus Mata Pelajaran Elektif', status: 'Disahkan' },
  { title: 'Kerja Kursus KMK', eventType: 'KERJA_KURSUS', unitCategory: 'KURIKULUM', startDate: '2027-05-13', endDate: '2027-09-30', dateLabelVerbatim: '13 Mei – 30 September 2027', coordinator: 'GKMP & GURU SUBJEK', secretary: null, notes: null, pagePdf: 101, pagePrinted: 95, section: 'Kerja Kursus Mata Pelajaran Elektif', status: 'Disahkan' },

  // Senarai Program Tahunan Unit Kurikulum 2027 (PDF p.102, Printed p.96)
  { title: 'Program Penetapan Sasaran & Keibubapaan SPM', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-02-04', endDate: '2027-02-04', dateLabelVerbatim: '4 Februari 2027', coordinator: 'PKP', secretary: 'Sharizad / Yap Lan Moi', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Ihya Ramadan (Unit Kurikulum)', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-02-01', endDate: '2027-02-28', dateLabelVerbatim: 'Sepanjang Februari 2027', coordinator: 'PKP', secretary: 'Nur Aisyah', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Jamuan Hari Raya Perdana', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-03-19', endDate: '2027-03-19', dateLabelVerbatim: '19 Mac 2027', coordinator: 'GKMP Kemanusiaan', secretary: 'Muhamad Syafiq', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Minggu STEM', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-04-19', endDate: '2027-04-23', dateLabelVerbatim: '19-23 April 2027', coordinator: 'GKMP TVET / Sains & Matematik', secretary: 'Nurul Amirah / Mohd Zarul', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Program Mencanai Minda', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-03-01', endDate: '2027-11-30', dateLabelVerbatim: 'Mac – November 2027', coordinator: 'GKMP Bahasa', secretary: 'Azman (SPM) / Siti Nor Azariah (M. Atas) / Ahmad Roiyan (M. Rendah)', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Holiday Package 1', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-08-27', endDate: '2027-08-29', dateLabelVerbatim: '27-29 Ogos 2027', coordinator: 'GKMP Sains & Math', secretary: 'Nor Fazira', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Pelancaran Program Elit SPM / Program Elit', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-06-14', endDate: '2027-09-26', dateLabelVerbatim: '14 Jun 2027 / 24-26 Sept 2027', coordinator: 'GKMP Sains & Matematik', secretary: 'Siti Nurul Hidayah', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Bicara Prestasi SPM (3 Kali)', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-06-01', endDate: '2027-10-31', dateLabelVerbatim: 'Fasa 1 (Jun), Fasa 2 (Okt)', coordinator: 'PKP', secretary: 'Zati Iwani', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Perkampungan Ilmu', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-04-26', endDate: '2027-04-30', dateLabelVerbatim: '26-30 April 2027', coordinator: 'GKMP TVET', secretary: 'Yuslida', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Program 3 Penjuru', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-06-18', endDate: '2027-06-18', dateLabelVerbatim: '18 Jun 2027', coordinator: 'PKP', secretary: 'Nur Alimah', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Bulan Kemerdekaan Bidang Kemanusiaan / Minggu Bahasa', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-08-01', endDate: '2027-09-16', dateLabelVerbatim: '1 Ogos – 16 Sept', coordinator: 'GKMP Kemanusiaan dan Bahasa', secretary: 'Rosilawati / Anis Syazwani', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Majlis Graduasi', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-09-22', endDate: '2027-09-22', dateLabelVerbatim: '22 Sept 2027', coordinator: 'GKMP Kemanusiaan', secretary: 'Noor Haizawar / Nor Aziela', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Majlis Bacaan Yaasin / Solat Hajat / Restu Ilmu', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-11-05', endDate: '2027-11-05', dateLabelVerbatim: '5 Nov 2027', coordinator: 'PKP', secretary: 'Ahmad Roiyan / Zati Iwani', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Hari Anugerah Apresiasi', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-11-26', endDate: '2027-11-26', dateLabelVerbatim: '26 Nov 2027', coordinator: 'PKP', secretary: 'Muhammad Alif / Wardah', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Tuisyen YPM', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: null, endDate: null, dateLabelVerbatim: 'Sepanjang Tahun (Mengikut Jadual)', coordinator: 'GKMP Kemanusiaan', secretary: 'Ibrahim Azfar', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },
  { title: 'Tuisyen RISDA', eventType: 'PROGRAM_KURIKULUM', unitCategory: 'KURIKULUM', startDate: '2027-02-01', endDate: '2027-02-28', dateLabelVerbatim: 'Feb', coordinator: 'GKMP Bahasa', secretary: 'Siti Nor Amira', notes: null, pagePdf: 102, pagePrinted: 96, section: 'Senarai Program Tahunan Unit Kurikulum 2027', status: 'Disahkan' },

  // Program Tahunan Kokurikulum & Giliran Perhimpunan (PDF p.193-194, Printed p.184-185)
  { title: 'Perhimpunan Bulanan Kokurikulum — Pengakap', eventType: 'PERHIMPUNAN_KOKO', unitCategory: 'KOKURIKULUM', startDate: '2027-03-22', endDate: '2027-03-22', dateLabelVerbatim: '22 MAC 2027', coordinator: 'Unit Uniform Pengakap', secretary: null, notes: 'SPI Bil. 8/2007', pagePdf: 193, pagePrinted: 184, section: 'Giliran Perhimpunan Kokurikulum Tahun 2027', status: 'Disahkan' },
  { title: 'Perhimpunan Bulanan Kokurikulum — Puteri Islam', eventType: 'PERHIMPUNAN_KOKO', unitCategory: 'KOKURIKULUM', startDate: '2027-04-19', endDate: '2027-04-19', dateLabelVerbatim: '19 APRIL 2027', coordinator: 'Unit Uniform Puteri Islam', secretary: null, notes: 'SPI Bil. 8/2007', pagePdf: 193, pagePrinted: 184, section: 'Giliran Perhimpunan Kokurikulum Tahun 2027', status: 'Disahkan' },
  { title: 'Perhimpunan Bulanan Kokurikulum — Kadet Remaja Sekolah', eventType: 'PERHIMPUNAN_KOKO', unitCategory: 'KOKURIKULUM', startDate: '2027-06-21', endDate: '2027-06-21', dateLabelVerbatim: '21 JUN 2027', coordinator: 'Unit Uniform KRS', secretary: null, notes: 'SPI Bil. 8/2007', pagePdf: 193, pagePrinted: 184, section: 'Giliran Perhimpunan Kokurikulum Tahun 2027', status: 'Disahkan' },
  { title: 'Perhimpunan Bulanan Kokurikulum — Bulan Sabit Merah Malaysia', eventType: 'PERHIMPUNAN_KOKO', unitCategory: 'KOKURIKULUM', startDate: '2027-07-19', endDate: '2027-07-19', dateLabelVerbatim: '19 JULAI 2027', coordinator: 'Unit Uniform BSMM', secretary: null, notes: 'SPI Bil. 8/2007', pagePdf: 193, pagePrinted: 184, section: 'Giliran Perhimpunan Kokurikulum Tahun 2027', status: 'Disahkan' },
  { title: 'Perhimpunan Bulanan Kokurikulum — Pandu Puteri', eventType: 'PERHIMPUNAN_KOKO', unitCategory: 'KOKURIKULUM', startDate: '2027-08-23', endDate: '2027-08-23', dateLabelVerbatim: '23 OGOS 2027', coordinator: 'Unit Uniform Pandu Puteri', secretary: null, notes: 'SPI Bil. 8/2007', pagePdf: 193, pagePrinted: 184, section: 'Giliran Perhimpunan Kokurikulum Tahun 2027', status: 'Disahkan' },
  { title: 'Perhimpunan Bulanan Kokurikulum — Kadet Polis', eventType: 'PERHIMPUNAN_KOKO', unitCategory: 'KOKURIKULUM', startDate: '2027-09-20', endDate: '2027-09-20', dateLabelVerbatim: '20 SEPT 2027', coordinator: 'Unit Uniform Kadet Polis', secretary: null, notes: 'SPI Bil. 8/2007', pagePdf: 193, pagePrinted: 184, section: 'Giliran Perhimpunan Kokurikulum Tahun 2027', status: 'Disahkan' },
  { title: 'Latihan Merentas Desa Peringkat Sekolah', eventType: 'PROGRAM_KOKURIKULUM', unitCategory: 'KOKURIKULUM', startDate: '2027-01-12', endDate: '2027-01-13', dateLabelVerbatim: '12-13/01/2027', coordinator: 'PK Kokurikulum', secretary: 'Mohd Syahruddin / Mohd Ibrahim Azfar', notes: null, pagePdf: 194, pagePrinted: 185, section: 'Lampiran 1 Program Kokurikulum 2027', status: 'Disahkan' },
  { title: 'Kejohanan Merentas Desa Peringkat Sekolah', eventType: 'PROGRAM_KOKURIKULUM', unitCategory: 'KOKURIKULUM', startDate: '2027-01-15', endDate: '2027-01-15', dateLabelVerbatim: '15/01/2027 (JUMAAT)', coordinator: 'PK Kokurikulum', secretary: 'Mohd Syahruddin / Mohd Ibrahim Azfar', notes: 'Latihan Merentas Desa 12-13 Jan 2027', pagePdf: 194, pagePrinted: 185, section: 'Lampiran 1 Program Kokurikulum 2027', status: 'Disahkan' },
  { title: 'Kejohanan Olahraga Peringkat Sekolah', eventType: 'PROGRAM_KOKURIKULUM', unitCategory: 'KOKURIKULUM', startDate: '2027-04-03', endDate: '2027-04-03', dateLabelVerbatim: '03 April 2027', coordinator: 'PK Kokurikulum', secretary: 'Mohd Ibrahim Azfar / Mohd Syahruddin', notes: 'Perbezaan dengan Takwim 31 Mac 2027', pagePdf: 194, pagePrinted: 185, section: 'Lampiran 1 Program Kokurikulum 2027', status: 'PERLU PENGESAHAN' },
  { title: 'Perkhemahan Perdana Badan Beruniform', eventType: 'PROGRAM_KOKURIKULUM', unitCategory: 'KOKURIKULUM', startDate: '2027-06-11', endDate: '2027-06-12', dateLabelVerbatim: '11-12 Jun 2027', coordinator: 'S/U Kokurikulum', secretary: 'Aliff Ezham / Noor Haizawar', notes: null, pagePdf: 194, pagePrinted: 185, section: 'Lampiran 1 Program Kokurikulum 2027', status: 'Disahkan' },
  { title: 'Pertandingan Kawad Kaki Peringkat Sekolah', eventType: 'PROGRAM_KOKURIKULUM', unitCategory: 'KOKURIKULUM', startDate: '2027-07-08', endDate: '2027-07-08', dateLabelVerbatim: '08 Julai 2027', coordinator: 'Penyelaras Unit Beruniform', secretary: 'Muhammad Ridwan / Umi Rasyidah', notes: null, pagePdf: 194, pagePrinted: 185, section: 'Lampiran 1 Program Kokurikulum 2027', status: 'Disahkan' },
  { title: 'Perkhemahan Kadet Polis Peringkat Daerah Jelebu', eventType: 'PROGRAM_KOKURIKULUM', unitCategory: 'KOKURIKULUM', startDate: '2027-08-18', endDate: '2027-08-18', dateLabelVerbatim: '18 Ogos 2027 (Takwim MS 260)', coordinator: 'PK Kokurikulum', secretary: 'Muhammad Syafiq / Rosilawati', notes: null, pagePdf: 194, pagePrinted: 185, section: 'Lampiran 1 Program Kokurikulum 2027', status: 'Disahkan' },
  { title: 'Hari Sukan Negara', eventType: 'PROGRAM_KOKURIKULUM', unitCategory: 'KOKURIKULUM', startDate: '2027-10-09', endDate: '2027-10-09', dateLabelVerbatim: '9 Okt 2027', coordinator: 'PK Kokurikulum', secretary: 'Mohd Ibrahim Azfar / Mohd Syahruddin', notes: null, pagePdf: 194, pagePrinted: 185, section: 'Lampiran 1 Program Kokurikulum 2027', status: 'Disahkan' },
  { title: 'Program Motivasi dan Penghargaan Atlet Sekolah', eventType: 'PROGRAM_KOKURIKULUM', unitCategory: 'KOKURIKULUM', startDate: '2027-10-14', endDate: '2027-10-14', dateLabelVerbatim: '14 Okt 2027', coordinator: 'PK Kokurikulum', secretary: 'Noor Haizawar / Norfaiza', notes: null, pagePdf: 194, pagePrinted: 185, section: 'Lampiran 1 Program Kokurikulum 2027', status: 'Disahkan' },
  { title: 'Hari Apresiasi Kokurikulum', eventType: 'PROGRAM_KOKURIKULUM', unitCategory: 'KOKURIKULUM', startDate: '2027-11-26', endDate: '2027-11-26', dateLabelVerbatim: '26 Nov 2027', coordinator: 'PK Kokurikulum', secretary: 'SU Kokurikulum & Penyelaras Unit', notes: null, pagePdf: 194, pagePrinted: 185, section: 'Lampiran 1 Program Kokurikulum 2027', status: 'Disahkan' },

  // Perancangan Program HEM 2027 (PDF p.236-238, Printed p.227-229)
  { title: 'Program Orientasi dan Suai Kenal Murid T1', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-01-03', endDate: '2027-01-08', dateLabelVerbatim: '3 – 8 Jan 2027', coordinator: 'SU HEM', secretary: 'Nur Atiqah Binti Khailizan', notes: null, pagePdf: 236, pagePrinted: 227, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Program Orientasi Murid T4', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-01-04', endDate: '2027-01-06', dateLabelVerbatim: '4 – 6 Jan 2027', coordinator: 'Kaunselor', secretary: 'Siti Nor Amira Binti Zinol', notes: null, pagePdf: 236, pagePrinted: 227, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Pendaftaran Asrama dan Minggu Suai Kenal Asrama', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-01-03', endDate: '2027-01-07', dateLabelVerbatim: '3 – 7 Jan 2027', coordinator: 'PK HEM', secretary: 'Nurul Amirah Binti Mohd Fuad', notes: null, pagePdf: 236, pagePrinted: 227, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Pelancaran Projek Bintang Kehadiran "AKU HADIR AKU HEBAT"', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-01-25', endDate: '2027-01-25', dateLabelVerbatim: '25 Jan 2027', coordinator: 'PK HEM', secretary: 'Rosnizawati Binti Abdullah', notes: null, pagePdf: 236, pagePrinted: 227, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Bengkel Transisi Kehadiran & Analisis Pelajar Keciciran', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-01-29', endDate: '2027-01-29', dateLabelVerbatim: '29 Jan 2027', coordinator: 'PK HEM & SU HEM', secretary: 'Mohd Syahruddin Bin Mohd Salleh', notes: null, pagePdf: 236, pagePrinted: 227, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Pelancaran Kempen Kebersihan Kelas dan Dorm Terbersih "Misi Mencari Bintang"', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-03-29', endDate: '2027-03-29', dateLabelVerbatim: '29 Mac 2027', coordinator: 'SU 3K', secretary: 'Nur Alimah Binti Kamalludin / Mohamad Ridwan Bin Sapian', notes: null, pagePdf: 237, pagePrinted: 228, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Program Kepimpinan Pengawas, PSS, PRS dan Pemimpin Murid "PROJATI"', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-04-09', endDate: '2027-04-10', dateLabelVerbatim: '9 – 10 April 2027', coordinator: 'Kaunselor', secretary: 'Nor Fazira Binti Denan@Adnan', notes: null, pagePdf: 237, pagePrinted: 228, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Hari Terbuka MOA Bersama Waris dan Warga Sekolah "Program SEPAKAT MOA"', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-04-15', endDate: '2027-04-15', dateLabelVerbatim: '15 April 2027', coordinator: 'PK HEM', secretary: 'Wardah Binti Hasri', notes: null, pagePdf: 237, pagePrinted: 228, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Kempen Kesedaran Keselamatan Jalan Raya "OPS DIDIK" Siri 1', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-05-05', endDate: '2027-05-05', dateLabelVerbatim: '5 Mei 2027', coordinator: 'SU Disiplin', secretary: 'Mohd Syahruddin Bin Mohd Salleh', notes: null, pagePdf: 237, pagePrinted: 228, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Program Kesedaran "Kesihatan Mental dan Pengurusan Emosi"', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-05-12', endDate: '2027-05-12', dateLabelVerbatim: '12 Mei 2027', coordinator: 'Kaunselor', secretary: 'Noor Haizawar Binti Zulkifli', notes: null, pagePdf: 237, pagePrinted: 228, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Kursus Bestari Solat Siri 2 (Sekolah & Asrama)', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-09-17', endDate: '2027-09-17', dateLabelVerbatim: '17 Sept 2027', coordinator: 'Penolong SU HEM', secretary: 'Ahmad Roiyan Bin Mohd Shaikhudin', notes: null, pagePdf: 238, pagePrinted: 229, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Projek Bintang Kehadiran "AKU HADIR AKU HEBAT" Grand Prize', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-10-22', endDate: '2027-10-22', dateLabelVerbatim: '22 Okt 2027', coordinator: 'SU HEM', secretary: 'Norfaiza Binti Mohsin', notes: null, pagePdf: 238, pagePrinted: 229, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Majlis Makan Malam Asrama "MALAM SERIBU BINTANG"', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-11-12', endDate: '2027-11-12', dateLabelVerbatim: '12 Nov 2027', coordinator: 'PK HEM', secretary: 'Umi Rasyidah Binti Mohamad Salehin', notes: null, pagePdf: 238, pagePrinted: 229, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
  { title: 'Majlis Apresiasi HEM dan Penghargaan Murid', eventType: 'PROGRAM_HEM', unitCategory: 'HEM', startDate: '2027-11-26', endDate: '2027-11-26', dateLabelVerbatim: '26 Nov 2027', coordinator: 'SU HEM', secretary: 'Sharifah Radziah Binti Zani', notes: null, pagePdf: 238, pagePrinted: 229, section: 'Perancangan Program HEM 2027', status: 'Disahkan' },
];

// Canonical source discrepancies detected directly inside the PDF V4.1 for Admin Verification Queue
export const CANONICAL_DISCREPANCIES = [
  {
    entityType: 'school_stats',
    recordName: 'Statistik Bilangan Guru (51 vs 13L + 39P) & AKP (10 vs 11)',
    roleOrCategory: 'Profil Sekolah · Statistik Staf',
    sourceLabel: 'PDF Kanonik V4.1 (MS Bercetak 18 vs MS 21)',
    pagePdf: 24,
    pagePrinted: 18,
    pdfValue: 'Jumlah Guru tercatat 51 (Melayu 48 + Cina 2 + India 1 = 51), namun jadual L/P mencatat 13L + 39P = 52; AKP tercatat 10 (5L + 5P) sedangkan senarai AKP MS 21 mempunyai 11 orang; Jumlah keseluruhan tercatat 62 (51 Guru + 10 AKP = 61).',
    wordOrAltValue: 'Menunggu pengesahan pentadbir terhadap jadual Profil Sekolah MS 18 & MS 21.',
    discrepancyReason: 'Ketidakpadanan jumlah aritmetik pada jadual Profil Sekolah MS 18 dan bilangan senarai AKP MS 21.',
    status: 'PERLU PENGESAHAN',
  },
  {
    entityType: 'committee_member',
    recordName: 'Mr. X (Pemegang Jawatan Belum Dinamakan)',
    roleOrCategory: 'Standard 3.2 Kokurikulum (MS Bercetak 158, 165)',
    sourceLabel: 'PDF Kanonik V4.1 (PDF p.167, p.174)',
    pagePdf: 167,
    pagePrinted: 158,
    pdfValue: 'Terdapat entri "Mr. X" sebagai pemegang tempat (placeholder) dalam jadual Kelab Sukan/Permainan (Pingpong, p.167) dan Pasukan Sukan Elit (p.174).',
    wordOrAltValue: 'Placeholder belum digantikan dengan nama guru sebenar.',
    discrepancyReason: 'Nama guru belum dimuktamadkan dalam cetakan manual V4.1.',
    status: 'PERLU PENGESAHAN',
  },
  {
    entityType: 'committee_member',
    recordName: 'Nor Azimah Binti Nor Azamin (Tiada dalam Senarai 51 Guru)',
    roleOrCategory: '3.1.4.7 Penilaian & Peperiksaan (MS Bercetak 93)',
    sourceLabel: 'PDF Kanonik V4.1 (PDF p.99)',
    pagePdf: 99,
    pagePrinted: 93,
    pdfValue: 'Jadual Penilaian dan Peperiksaan Tahun 2027 (04 PKL/PKLD/PISA & TIMSS) menyenaraikan Nor Azimah Binti Nor Azamin sebagai Setiausaha, namun nama tersebut tiada dalam senarai 51 guru MS 19–20.',
    wordOrAltValue: 'Perlu pengesahan sama ada merujuk guru sedia ada atau lantikan luar senarai.',
    discrepancyReason: 'Nama setiausaha tidak sepadan dengan direktori 51 guru rasmi.',
    status: 'PERLU PENGESAHAN',
  },
  {
    entityType: 'teacher_name_variant',
    recordName: 'HAJI MOHD ZULKHAIRI BIN MAT HASSAN @ RODIN vs @ RADIN',
    roleOrCategory: 'GKMP Kemanusiaan',
    sourceLabel: 'PDF Kanonik V4.1 (MS Bercetak 19 vs MS 24)',
    pagePdf: 30,
    pagePrinted: 24,
    pdfValue: 'MS 19 mencatat "@ RODIN", manakala Carta Organisasi Kurikulum MS 24 mencatat "@ RADIN".',
    wordOrAltValue: 'Variasi ejaan nama dalam dokumen asal.',
    discrepancyReason: 'Perlu pengesahan ejaan rasmi nama bapa (@ RODIN atau @ RADIN).',
    status: 'PERLU PENGESAHAN',
  },
  {
    entityType: 'takwim_conflict',
    recordName: 'Perbezaan Tarikh Kejohanan Olahraga (31 Mac vs 3 April 2027)',
    roleOrCategory: 'Takwim Persekolahan Sesi 2027 (MS Bercetak 185, 250)',
    sourceLabel: 'PDF Kanonik V4.1 (PDF p.194 vs p.259)',
    pagePdf: 259,
    pagePrinted: 250,
    pdfValue: 'Kejohanan Olahraga tercatat 31 Mac 2027 (Takwim p.259) berbanding 03 April 2027 (Lampiran 1 Kokurikulum p.194).',
    wordOrAltValue: 'Perlu pengesahan tarikh rasmi Kejohanan Olahraga Sekolah 2027.',
    discrepancyReason: 'Tarikh kejohanan sukan berbeza merentas bahagian manual V4.1.',
    status: 'PERLU PENGESAHAN',
  },
  {
    entityType: 'graphic_header',
    recordName: 'Kepala Grafik Borang Kokurikulum Tertera "UNIT KOKURIKULUM 2026" (MS 188–192)',
    roleOrCategory: 'Lampiran 2 Kokurikulum (MS Bercetak 188–192)',
    sourceLabel: 'PDF Kanonik V4.1 (PDF p.197–201)',
    pagePdf: 197,
    pagePrinted: 188,
    pdfValue: 'Imej kepala borang Buku Laporan Aktiviti Kokurikulum & Borang Rumusan Aktiviti pada MS 188–192 (PDF p.197–201) masih memaparkan "UNIT KOKURIKULUM 2026".',
    wordOrAltValue: 'Sepatutnya dipaparkan sebagai "UNIT KOKURIKULUM 2027" pada fail PDF asal.',
    discrepancyReason: 'Kepala grafik borang Kokurikulum belum dikemas kini kepada tahun 2027 dalam fail PDF asal.',
    status: 'PERLU PENGESAHAN',
  },
  {
    entityType: 'blank_table',
    recordName: 'Senarai Guru Kelas 2027 (Kekosongan Guru Kedua & Variasi Ejaan)',
    roleOrCategory: 'Lampiran C HEM — Senarai Guru Kelas 2027',
    sourceLabel: 'PDF Kanonik V4.1 (MS Bercetak 230)',
    pagePdf: 239,
    pagePrinted: 230,
    pdfValue: 'Jadual SENARAI GURU KELAS 2027 pada PDF p.239 (MS 230) mempunyai ruang Guru Kedua kosong bagi beberapa kelas (termasuk 1 Bijak, 2 Arif, 4 Pintar, 5 Arif, 5 Pintar) serta variasi ejaan "MOHAMAD RIDHWAN BIN SAPIN".',
    wordOrAltValue: 'Perlu pengesahan Guru Kedua dan pembetulan ejaan nama.',
    discrepancyReason: 'Kekosongan Guru Kedua bagi beberapa kelas dan variasi ejaan dalam Lampiran C.',
    status: 'PERLU PENGESAHAN',
  },
  {
    entityType: 'blank_committee',
    recordName: '2.6.3 Jawatankuasa Kelab Guru dan Kakitangan 2027 (Variasi Ejaan Nama)',
    roleOrCategory: 'Pengurusan Perpaduan · Kelab Guru',
    sourceLabel: 'PDF Kanonik V4.1 (MS Bercetak 57)',
    pagePdf: 63,
    pagePrinted: 57,
    pdfValue: 'Bendahari tercatat sebagai "Nor Azian bin Maaleh" ("bin" berbanding "binti") dan Penolong Setiausaha sebagai "Mohamad Ridhwan bin Sapian".',
    wordOrAltValue: 'Variasi ejaan nama berbanding Senarai Guru MS 19–20.',
    discrepancyReason: 'Perlu pengesahan ejaan rasmi ahli JK Kelab Guru 2027.',
    status: 'PERLU PENGESAHAN',
  },
];

export const DEFAULT_LETTER_TEMPLATES = [
  {
    code: 'LANTIKAN_RASMI_2027',
    name: 'Surat Pelantikan Rasmi Jawatankuasa & Portfolio 2027',
    subjectTemplate: 'PELANTIKAN SEBAGAI {{PORTFOLIO}} BAGI SESI PERSEKOLAHAN TAHUN 2027',
    bodyTemplate: `Dengan segala hormatnya perkara di atas adalah dirujuk.

2. Sukacita dimaklumkan bahawa pihak pentadbiran Sekolah Menengah Kebangsaan Teriang Hilir melantik tuan/puan sebagai {{PORTFOLIO}} ({{UNIT_BIDANG}}) berkuat kuasa mulai sesi persekolahan tahun 2027 berdasarkan Buku Manual Pengurusan SMK Teriang Hilir 2027 (Rujukan: {{RUJUKAN_MANUAL}}).

3. Sehubungan dengan pelantikan ini, tuan/puan dikehendaki melaksanakan bidang tugas rasmi seperti yang tercatat dalam Buku Manual Pengurusan Sekolah berikut:

{{SENARAI_TUGAS_RASMI}}

{{CADANGAN_TUGAS_AI_BLOK}}

4. Pihak sekolah amat menghargai komitmen, kerjasama dan dedikasi tuan/puan dalam menjayakan amanah ini demi kecemerlangan warga SMK Teriang Hilir.

Sekian, terima kasih.`,
    footerNote: '“KEBERSAMAAN THRIANS MEMACU KECEMERLANGAN” · “MALAYSIA MADANI” · “BERKHIDMAT UNTUK NEGARA”',
    signatoryName: 'NORLEILA BINTI ISMAIL',
    signatoryTitle: 'Pengetua, SMK Teriang Hilir',
  },
  {
    code: 'LANTIKAN_KETUA_PANITIA_2027',
    name: 'Surat Pelantikan Ketua Panitia / Penyelaras Akademik 2027',
    subjectTemplate: 'SURAT PELANTIKAN {{PORTFOLIO}} — BIDANG KURIKULUM SESI 2027',
    bodyTemplate: `Dengan hormatnya saya merujuk perkara di atas.

2. Dimaklumkan bahawa tuan/puan dengan ini dilantik secara rasmi memegang portfolio {{PORTFOLIO}} di bawah {{UNIT_BIDANG}} bagi Sesi Akademik 2027 selaras dengan Standard 3.1 Pengurusan Kurikulum, Buku Manual Pengurusan SMK Teriang Hilir 2027 (Rujukan: {{RUJUKAN_MANUAL}}).

3. Bidang tugas dan tanggungjawab rasmi tuan/puan adalah seperti berikut:

{{SENARAI_TUGAS_RASMI}}

{{CADANGAN_TUGAS_AI_BLOK}}

4. Tuan/puan bertanggungjawab melapor terus kepada GKMP berkenaan dan Penolong Kanan Pentadbiran serta mematuhi semua ketetapan kurikulum sekolah.

Sekian, terima kasih.`,
    footerNote: '“KEBERSAMAAN THRIANS MEMACU KECEMERLANGAN” · “BERKHIDMAT UNTUK NEGARA”',
    signatoryName: 'NORLEILA BINTI ISMAIL',
    signatoryTitle: 'Pengetua, SMK Teriang Hilir',
  },
];
