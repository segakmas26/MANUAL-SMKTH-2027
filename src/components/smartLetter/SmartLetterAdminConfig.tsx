import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Lock,
  PlusCircle,
  Save,
  Settings,
  Trash2,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type {
  AuthUser,
  SmartLetterExternalRecipient,
  SmartLetterHeaderSettings,
  SmartLetterReferenceSequence,
  SmartLetterSignatory,
  SmartLetterTemplate,
  Teacher,
} from '../../types';

interface SmartLetterAdminConfigProps {
  authUser: AuthUser | null;
  initialSubTab?: 'templates' | 'header' | 'signatories' | 'recipients' | 'sequences';
  templates: SmartLetterTemplate[];
  headerSettings: SmartLetterHeaderSettings;
  signatories: SmartLetterSignatory[];
  externalRecipients: SmartLetterExternalRecipient[];
  sequences: SmartLetterReferenceSequence[];
  teachers: Teacher[];
  onRefresh: () => Promise<void>;
  onUseTemplate: (category: string) => void;
  onOpenAuth: () => void;
}

export const SmartLetterAdminConfig: React.FC<SmartLetterAdminConfigProps> = ({
  authUser,
  initialSubTab = 'templates',
  templates,
  headerSettings,
  signatories,
  externalRecipients,
  sequences,
  teachers,
  onRefresh,
  onUseTemplate,
  onOpenAuth,
}) => {
  const isAdmin = authUser && (authUser.role === 'SUPER_ADMIN' || authUser.role === 'ADMIN');
  const [subTab, setSubTab] = useState<'templates' | 'header' | 'signatories' | 'recipients' | 'sequences'>(initialSubTab);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // Header Form State
  const [hdr, setHdr] = useState<SmartLetterHeaderSettings>(headerSettings);

  // Template Create/Edit State
  const [selectedTpl, setSelectedTpl] = useState<SmartLetterTemplate | null>(templates[0] || null);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState('MAKLUMAN');
  const [tplSubject, setTplSubject] = useState('');
  const [tplBody, setTplBody] = useState('');

  // New Signatory Form State
  const [sigName, setSigName] = useState('');
  const [sigTitle, setSigTitle] = useState('');
  const [sigScope, setSigScope] = useState('UMUM');
  const [sigTeacherId, setSigTeacherId] = useState('');

  // New External Recipient Form State
  const [recName, setRecName] = useState('');
  const [recJawatan, setRecJawatan] = useState('');
  const [recOrg, setRecOrg] = useState('');
  const [recAddress, setRecAddress] = useState('');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setHdr(headerSettings);
  }, [headerSettings]);

  useEffect(() => {
    if (selectedTpl) {
      setTplName(selectedTpl.name);
      setTplCategory(selectedTpl.category);
      setTplSubject(selectedTpl.subject_template);
      setTplBody(selectedTpl.body_template);
    }
  }, [selectedTpl]);

  const handleSaveHeader = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setFeedback('');
    setError('');
    try {
      await apiFetch('/api/smart-letters/settings/header', {
        method: 'PUT',
        body: JSON.stringify(hdr),
      });
      setFeedback('Tetapan Kepala Surat Rasmi berjaya dikemas kini.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tetapan kepala surat.');
    }
  };

  const handleCreateTemplate = async () => {
    if (!isAdmin) return;
    setError('');
    try {
      await apiFetch('/api/smart-letters/templates', {
        method: 'POST',
        body: JSON.stringify({
          name: tplName.trim() || 'Templat Surat Baharu',
          category: tplCategory,
          subjectTemplate: tplSubject.trim() || 'TAJUK SURAT RASMI',
          bodyTemplate: tplBody.trim() || 'Tuan / Puan,\n\nTAJUK\n\nDengan segala hormatnya perkara di atas adalah dirujuk.',
        }),
      });
      setFeedback('Templat surat baharu dicipta.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencipta templat.');
    }
  };

  const handleUpdateTemplate = async () => {
    if (!isAdmin || !selectedTpl) return;
    setError('');
    try {
      await apiFetch(`/api/smart-letters/templates/${selectedTpl.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: tplName,
          category: tplCategory,
          subjectTemplate: tplSubject,
          bodyTemplate: tplBody,
        }),
      });
      setFeedback('Templat berjaya dikemaskini.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengemas kini templat.');
    }
  };

  const handleToggleLockTemplate = async (tpl: SmartLetterTemplate) => {
    if (!isAdmin) return;
    try {
      await apiFetch(`/api/smart-letters/templates/${tpl.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isLocked: tpl.is_locked !== 1 }),
      });
      setFeedback(`Status kunci templat "${tpl.name}" dikemaskini.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah kunci templat.');
    }
  };

  const handleCloneTemplate = async (tplId: string) => {
    if (!authUser) {
      onOpenAuth();
      return;
    }
    try {
      await apiFetch(`/api/smart-letters/templates/${tplId}/clone`, { method: 'POST' });
      setFeedback('Salinan templat berjaya dicipta.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menduplikasi templat.');
    }
  };

  const handleDeleteTemplate = async (tplId: string) => {
    if (!isAdmin) return;
    try {
      await apiFetch(`/api/smart-letters/templates/${tplId}`, { method: 'DELETE' });
      setFeedback('Templat tersuai dipadamkan.');
      setSelectedTpl(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memadam templat.');
    }
  };

  const handleAddSignatory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !sigName.trim() || !sigTitle.trim()) return;
    try {
      await apiFetch('/api/smart-letters/signatories', {
        method: 'POST',
        body: JSON.stringify({
          teacherId: sigTeacherId || null,
          fullName: sigName.trim(),
          jawatanRasmi: sigTitle.trim(),
          departmentScope: sigScope,
        }),
      });
      setSigName('');
      setSigTitle('');
      setSigTeacherId('');
      setFeedback('Penandatangan rasmi baharu ditambah.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah penandatangan.');
    }
  };

  const handleSetDefaultPrincipal = async (id: string) => {
    if (!isAdmin) return;
    try {
      await apiFetch(`/api/smart-letters/signatories/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ isDefaultPrincipal: true }),
      });
      setFeedback('Penandatangan utama lalai dikemaskini.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengemas kini penandatangan lalai.');
    }
  };

  const handleAddRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      onOpenAuth();
      return;
    }
    if (!recName.trim() || !recOrg.trim()) return;
    try {
      await apiFetch('/api/smart-letters/recipients', {
        method: 'POST',
        body: JSON.stringify({
          recipientType: 'LUAR',
          fullName: recName.trim(),
          titleOrJawatan: recJawatan.trim() || null,
          organization: recOrg.trim(),
          address: recAddress.trim() || null,
        }),
      });
      setRecName('');
      setRecJawatan('');
      setRecOrg('');
      setRecAddress('');
      setFeedback('Penerima luar ditambah ke direktori (status: Belum disemak).');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah penerima.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'templates', label: `Templat Surat (${templates.length})` },
          { id: 'header', label: 'Tetapan Kepala Surat' },
          { id: 'signatories', label: `Pengurusan Penandatangan (${signatories.length})` },
          { id: 'recipients', label: `Direktori Penerima Luar (${externalRecipients.length})` },
          { id: 'sequences', label: `Jujukan No. Rujukan (${sequences.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-4 py-2.5 text-xs font-bold whitespace-nowrap ${
              subTab === t.id
                ? 'bg-[#0C1F44] text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {!isAdmin && (subTab === 'header' || subTab === 'signatories') && (
        <div className="border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          Anda dalam mod baca sahaja. Hanya peranan <strong>ADMIN</strong> atau <strong>SUPER_ADMIN</strong> dibenarkan menyimpan perubahan kepala surat dan penandatangan rasmi.
        </div>
      )}

      {/* TAB 1: TEMPLATES */}
      {subTab === 'templates' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="max-h-[580px] divide-y divide-slate-100 overflow-y-auto border border-slate-200 bg-white lg:col-span-5 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                onClick={() => setSelectedTpl(tpl)}
                className={`cursor-pointer p-3.5 text-xs ${
                  selectedTpl?.id === tpl.id
                    ? 'bg-blue-50 dark:bg-blue-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{tpl.name}</div>
                    <div className="mt-0.5 font-mono-tabular text-[10px] text-slate-500">
                      {tpl.category} · {tpl.code}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {tpl.is_locked === 1 && <Lock className="h-3.5 w-3.5 text-amber-600" />}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUseTemplate(tpl.category);
                      }}
                      className="bg-[#0C1F44] px-2 py-1 text-[10px] font-bold text-white hover:bg-blue-900"
                    >
                      Guna
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 border border-slate-200 bg-white p-5 text-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <h4 className="font-bold text-slate-900 dark:text-white">
                {selectedTpl ? `Butiran Templat: ${selectedTpl.name}` : 'Cipta Templat Baharu'}
              </h4>
              {selectedTpl && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCloneTemplate(selectedTpl.id)}
                    className="inline-flex items-center gap-1 border border-slate-300 px-2.5 py-1 text-[11px] font-semibold dark:border-slate-700"
                  >
                    <Copy className="h-3 w-3" /> Duplikasi
                  </button>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleToggleLockTemplate(selectedTpl)}
                        className="inline-flex items-center gap-1 border border-amber-300 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:border-amber-800 dark:text-amber-300"
                      >
                        {selectedTpl.is_locked === 1 ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                        {selectedTpl.is_locked === 1 ? 'Buka Kunci' : 'Kunci'}
                      </button>
                      {selectedTpl.is_default_system === 0 && selectedTpl.is_locked === 0 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteTemplate(selectedTpl.id)}
                          className="inline-flex items-center gap-1 border border-red-300 px-2.5 py-1 text-[11px] font-semibold text-red-700 dark:border-red-800 dark:text-red-400"
                        >
                          <Trash2 className="h-3 w-3" /> Padam
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Nama Templat</label>
                <input
                  type="text"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Kategori</label>
                <input
                  type="text"
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-2.5 py-1.5 font-mono-tabular dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold">Templat Tajuk</label>
              <input
                type="text"
                value={tplSubject}
                onChange={(e) => setTplSubject(e.target.value)}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold">Templat Isi Surat</label>
              <textarea
                rows={10}
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                className="w-full border border-slate-300 bg-white p-2.5 leading-relaxed dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            {isAdmin && (
              <div className="flex flex-wrap gap-2">
                {selectedTpl && (
                  <button
                    type="button"
                    onClick={() => void handleUpdateTemplate()}
                    className="inline-flex items-center gap-1.5 bg-[#0C1F44] px-4 py-2 font-bold text-white hover:bg-blue-900"
                  >
                    <Save className="h-3.5 w-3.5" /> Simpan Perubahan Templat
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleCreateTemplate()}
                  className="inline-flex items-center gap-1.5 bg-emerald-700 px-4 py-2 font-bold text-white hover:bg-emerald-800"
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Cipta Sebagai Templat Baharu
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LETTERHEAD SETTINGS */}
      {subTab === 'header' && (
        <form
          onSubmit={handleSaveHeader}
          className="space-y-4 border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Settings className="h-4 w-4 text-blue-700" />
              Tetapan Kepala Surat Rasmi Sekolah & Susun Atur Lalai
            </h4>
            {isAdmin && (
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 bg-[#0C1F44] px-4 py-2 font-bold text-white hover:bg-blue-900"
              >
                <Save className="h-3.5 w-3.5" /> Simpan Tetapan Kepala Surat
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold">Nama Sekolah</label>
              <input
                type="text"
                value={hdr.school_name}
                onChange={(e) => setHdr({ ...hdr, school_name: e.target.value })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Kod Sekolah</label>
              <input
                type="text"
                value={hdr.school_code}
                onChange={(e) => setHdr({ ...hdr, school_code: e.target.value })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 font-mono-tabular dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Susun Atur Logo Lalai</label>
              <select
                value={hdr.logo_position}
                onChange={(e) => setHdr({ ...hdr, logo_position: e.target.value as 'LEFT' | 'CENTER' | 'DUAL' })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="LEFT">Logo Sekolah di Kiri (Standard Surat Rasmi)</option>
                <option value="CENTER">Logo Sekolah di Tengah</option>
                <option value="DUAL">Dwi-Logo (Logo Sekolah + Jata Negara)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Mod Rujukan Lalai</label>
              <select
                value={hdr.default_ref_mode}
                onChange={(e) => setHdr({ ...hdr, default_ref_mode: e.target.value as 'HANDWRITTEN' | 'AUTO' })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="HANDWRITTEN">Tulis Tangan Guru (Garis Titik Kosong)</option>
                <option value="AUTO">Janaan Automatik Sistem</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Alamat Baris 1</label>
              <input
                type="text"
                value={hdr.address_line_1}
                onChange={(e) => setHdr({ ...hdr, address_line_1: e.target.value })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Alamat Baris 2</label>
              <input
                type="text"
                value={hdr.address_line_2}
                onChange={(e) => setHdr({ ...hdr, address_line_2: e.target.value })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">No. Telefon</label>
              <input
                type="text"
                value={hdr.phone}
                onChange={(e) => setHdr({ ...hdr, phone: e.target.value })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">E-mel Rasmi</label>
              <input
                type="text"
                value={hdr.email}
                onChange={(e) => setHdr({ ...hdr, email: e.target.value })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Laman Web</label>
              <input
                type="text"
                value={hdr.website}
                onChange={(e) => setHdr({ ...hdr, website: e.target.value })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Slogan Sekolah / Kerajaan</label>
              <input
                type="text"
                value={hdr.slogan_text}
                onChange={(e) => setHdr({ ...hdr, slogan_text: e.target.value })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Nota Kaki Surat</label>
              <input
                type="text"
                value={hdr.footer_text || ''}
                onChange={(e) => setHdr({ ...hdr, footer_text: e.target.value })}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: SIGNATORIES */}
      {subTab === 'signatories' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="overflow-x-auto border border-slate-200 bg-white lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50">
                  <th className="px-4 py-2.5 font-semibold">NAMA PENANDATANGAN</th>
                  <th className="px-4 py-2.5 font-semibold">JAWATAN RASMI</th>
                  <th className="px-4 py-2.5 font-semibold">BIDANG</th>
                  <th className="px-4 py-2.5 font-semibold">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {signatories.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">{s.full_name}</td>
                    <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{s.jawatan_rasmi}</td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[11px]">{s.department_scope}</td>
                    <td className="px-4 py-2.5">
                      {s.is_default_principal === 1 ? (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Lalai Utama
                        </span>
                      ) : isAdmin ? (
                        <button
                          type="button"
                          onClick={() => void handleSetDefaultPrincipal(s.id)}
                          className="border border-slate-300 px-2 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-700"
                        >
                          Jadikan Lalai
                        </button>
                      ) : (
                        <span className="text-slate-400">Aktif</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isAdmin && (
            <form
              onSubmit={handleAddSignatory}
              className="space-y-3 border border-slate-200 bg-white p-4 text-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <h4 className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <UserCheck className="h-4 w-4 text-blue-700" />
                Tambah Penandatangan Sah
              </h4>
              <div>
                <label className="mb-1 block font-semibold">Pautkan Guru Manual (Pilihan)</label>
                <select
                  value={sigTeacherId}
                  onChange={(e) => {
                    const t = teachers.find((x) => x.id === e.target.value);
                    setSigTeacherId(e.target.value);
                    if (t) {
                      setSigName(t.full_name);
                      setSigTitle(`${t.jawatan_hakiki}, SMK Teriang Hilir`);
                    }
                  }}
                  className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">-- Pilih Guru --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.jawatan_hakiki})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Nama Penuh (Huruf Besar)</label>
                <input
                  type="text"
                  value={sigName}
                  onChange={(e) => setSigName(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Jawatan Rasmi</label>
                <input
                  type="text"
                  value={sigTitle}
                  onChange={(e) => setSigTitle(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Skop Bidang</label>
                <select
                  value={sigScope}
                  onChange={(e) => setSigScope(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="UMUM">UMUM</option>
                  <option value="PENTADBIRAN">PENTADBIRAN</option>
                  <option value="KURIKULUM">KURIKULUM</option>
                  <option value="HEM">HEM</option>
                  <option value="KOKURIKULUM">KOKURIKULUM</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full bg-[#0C1F44] px-3 py-2 font-bold text-white hover:bg-blue-900"
              >
                Tambah Penandatangan
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 4: EXTERNAL RECIPIENTS */}
      {subTab === 'recipients' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="overflow-x-auto border border-slate-200 bg-white lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50">
                  <th className="px-4 py-2.5 font-semibold">PENERIMA / JAWATAN</th>
                  <th className="px-4 py-2.5 font-semibold">ORGANISASI & ALAMAT</th>
                  <th className="px-4 py-2.5 font-semibold">PENGESAHAN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {externalRecipients.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5">
                      <div className="font-bold text-slate-900 dark:text-white">{r.full_name}</div>
                      {r.title_or_jawatan && <div className="text-[11px] text-slate-500">{r.title_or_jawatan}</div>}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold">{r.organization}</div>
                      {r.address && <div className="text-[11px] text-slate-500">{r.address}</div>}
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[11px] font-bold">
                      <span className={r.verification_status === 'Disahkan' ? 'text-emerald-700' : 'text-amber-700'}>
                        {r.verification_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddRecipient}
            className="space-y-3 border border-slate-200 bg-white p-4 text-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <h4 className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
              <Users className="h-4 w-4 text-blue-700" />
              Tambah Penerima Luar Baharu
            </h4>
            <div>
              <label className="mb-1 block font-semibold">Nama Penerima / Gelaran</label>
              <input
                type="text"
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                placeholder="cth: Pengarah Pendidikan Negeri"
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Jawatan</label>
              <input
                type="text"
                value={recJawatan}
                onChange={(e) => setRecJawatan(e.target.value)}
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Agensi / Organisasi</label>
              <input
                type="text"
                value={recOrg}
                onChange={(e) => setRecOrg(e.target.value)}
                placeholder="cth: Jabatan Pendidikan Negeri Sembilan"
                className="w-full border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Alamat Lengkap</label>
              <textarea
                rows={2}
                value={recAddress}
                onChange={(e) => setRecAddress(e.target.value)}
                className="w-full border border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#0C1F44] px-3 py-2 font-bold text-white hover:bg-blue-900"
            >
              Simpan Penerima
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: REFERENCE SEQUENCES */}
      {subTab === 'sequences' && (
        <div className="overflow-x-auto border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
            Jujukan nombor rujukan pilihan bagi unit sekolah. Secara lalai, semua surat am menggunakan mod tulis tangan oleh guru melainkan pengguna memilih penjana nombor rujukan ini di Editor A4.
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/50">
                <th className="px-4 py-2.5 font-semibold">KOD UNIT</th>
                <th className="px-4 py-2.5 font-semibold">NAMA UNIT</th>
                <th className="px-4 py-2.5 font-semibold">AWALAN RUJUKAN</th>
                <th className="px-4 py-2.5 font-semibold">NOMBOR TERKINI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sequences.map((seq) => (
                <tr key={seq.id}>
                  <td className="px-4 py-2.5 font-mono-tabular font-bold">{seq.unit_code}</td>
                  <td className="px-4 py-2.5">{seq.unit_name}</td>
                  <td className="px-4 py-2.5 font-mono-tabular text-blue-700 dark:text-blue-400">{seq.prefix}</td>
                  <td className="px-4 py-2.5 font-mono-tabular font-bold">{seq.last_number}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
