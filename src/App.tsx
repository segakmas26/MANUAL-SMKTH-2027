import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  LayoutDashboard,
  Layers,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  Network,
  Search,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, setAuthToken } from './lib/api';
import type { AuthUser, NavTab, Teacher } from './types';
import { AuthModal } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { ManualDigitalView } from './components/ManualDigitalView';
import { DirectoryView } from './components/DirectoryView';
import { OrgChartView } from './components/OrgChartView';
import { CommitteesView } from './components/CommitteesView';
import { TakwimView } from './components/TakwimView';
import { ChatbotView } from './components/ChatbotView';
import { MyTeacher360View } from './components/MyTeacher360View';
import { AdminView } from './components/AdminView';
import { ManualRefLink } from './components/ManualRefLink';

const NAV_ITEMS: Array<{ id: NavTab; label: string; num: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', num: '1', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'manual', num: '2', label: 'Manual Digital', icon: BookOpen },
  { id: 'directory', num: '3', label: 'Direktori Guru & Staf', icon: Users },
  { id: 'orgchart', num: '4', label: 'Carta Organisasi', icon: Network },
  { id: 'committees', num: '5', label: 'Jawatankuasa & Portfolio', icon: Layers },
  { id: 'takwim', num: '6', label: 'Takwim Sekolah', icon: Calendar },
  { id: 'chatbot', num: '7', label: 'Tanya Manual AI', icon: MessageSquareText },
  { id: 'myteacher', num: '8', label: 'MyTeacher360', icon: UserCheck },
  { id: 'admin', num: '9', label: 'Pengurusan Admin', icon: ShieldCheck },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [bootstrapRequired, setBootstrapRequired] = useState(false);

  const [dashboardData, setDashboardData] = useState<any>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [myTeacherId, setMyTeacherId] = useState('');
  const [manualJumpPage, setManualJumpPage] = useState<number | null>(null);
  const [manualJumpQuery, setManualJumpQuery] = useState('');
  const [manualOpenPdf, setManualOpenPdf] = useState(false);
  const [manualJumpNonce, setManualJumpNonce] = useState(0);
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const loadInitialData = async () => {
    setDashboardLoading(true);
    try {
      const [authRes, dashRes, dirRes] = await Promise.all([
        apiFetch<{ bootstrapRequired: boolean; user: AuthUser | null }>('/api/auth/status'),
        apiFetch<any>('/api/dashboard'),
        apiFetch<{ teachers: Teacher[] }>('/api/directory'),
      ]);
      setBootstrapRequired(authRes.bootstrapRequired);
      if (authRes.user) setAuthUser(authRes.user);
      setDashboardData(dashRes);
      setTeachers(dirRes.teachers);
      if (dirRes.teachers[0] && !myTeacherId) {
        setMyTeacherId(dirRes.teachers[0].id);
      }
    } finally {
      setDashboardLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleJumpManualPage = (pagePdf: number, query = '') => {
    setManualJumpPage(pagePdf);
    setManualJumpQuery(query);
    setManualOpenPdf(!query.trim());
    setManualJumpNonce((n) => n + 1);
    setActiveTab('manual');
  };

  const handleOpenMyTeacher = (teacherId: string) => {
    setMyTeacherId(teacherId);
    setActiveTab('myteacher');
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    const matchedTeacher = teachers.find((t) =>
      t.full_name.toLowerCase().includes(q.toLowerCase())
    );
    if (matchedTeacher) {
      handleOpenMyTeacher(matchedTeacher.id);
    } else {
      setManualJumpPage(null);
      setManualJumpQuery(q);
      setManualOpenPdf(false);
      setManualJumpNonce((n) => n + 1);
      setActiveTab('manual');
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setAuthUser(null);
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const notifications: Array<{
    id: string;
    record_name: string;
    role_or_category: string;
    source_page_pdf: number;
    source_page_printed: number;
  }> = dashboardData?.notifications || [];

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-slate-800 dark:bg-[#0F161A] dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Minimalist Pastel Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-[#E1EAE5] bg-white text-slate-700 transition-transform lg:translate-x-0 dark:border-slate-800 dark:bg-[#131C21] dark:text-slate-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#EAF0EC] px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            {/* Minimalist Pastel School Emblem */}
            <svg
              width="34"
              height="34"
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="36" height="36" rx="10" fill="#E7F4EE" />
              <path
                d="M18 7.5L27 11V18.2C27 23.6 23.2 27.6 18 29C12.8 27.6 9 23.6 9 18.2V11L18 7.5Z"
                fill="#1F5F52"
              />
              <path d="M13.5 14.5H22.5M18 14.5V23M14.5 20L18 23L21.5 20" stroke="#F6F8F7" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                e-MANUAL360 AI
              </div>
              <div className="truncate text-[11px] font-medium text-[#3C7662] dark:text-emerald-300/90">
                SMK Teriang Hilir · 2027
              </div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden dark:hover:bg-slate-800"
            aria-label="Tutup menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="px-2.5 pb-2 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            Menu Portal
          </div>
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <li key={item.id}>
                  <button
                    onClick={() => {
                      setActiveTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] transition ${
                      isActive
                        ? 'bg-[#E7F4EE] font-semibold text-[#174A38] dark:bg-emerald-950/50 dark:text-emerald-200'
                        : 'font-medium text-slate-600 hover:bg-[#F3F7F5] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? 'text-[#1F5F52] dark:text-emerald-300'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-[#EAF0EC] px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="font-medium text-slate-700 dark:text-slate-200">SMK Teriang Hilir</div>
          <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-400">
            Kod Sekolah: NEE0028 · Sesi 2027
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div id="print-shell" className="lg:pl-64">
        {/* Clean Minimalist Top Bar */}
        <header className="no-print sticky top-0 z-30 border-b border-[#E1EAE5] bg-white/90 px-4 py-3 backdrop-blur-sm sm:px-8 dark:border-slate-800 dark:bg-[#131C21]/90">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg border border-[#DCE6E0] p-2 text-slate-600 hover:bg-[#F3F7F5] lg:hidden dark:border-slate-700 dark:text-slate-300"
                aria-label="Buka menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base dark:text-white">
                {activeNav.label}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <form onSubmit={handleGlobalSearchSubmit} className="hidden md:block">
                <div className="relative">
                  <Search className="absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={globalSearch}
                    onChange={(e) => setGlobalSearch(e.target.value)}
                    placeholder="Cari guru atau manual..."
                    className="w-56 rounded-xl border border-[#DCE6E0] bg-[#F6F8F7] py-2 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 transition focus:border-[#9BC4B4] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </form>

              {/* Notification Centre */}
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative rounded-xl border border-[#E1EAE5] bg-white p-2 text-slate-500 transition hover:bg-[#F3F7F5] hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
                  aria-label="Pusat Notifikasi"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F3D8C7] px-1 font-mono-tabular text-[10px] font-bold text-[#7C3D1C] dark:bg-amber-900 dark:text-amber-200">
                      {notifications.length}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E1EAE5] bg-white p-3.5 shadow-lg shadow-slate-900/5 dark:border-slate-700 dark:bg-slate-900">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 text-xs font-semibold dark:border-slate-800">
                      <span>Semakan Diperlukan ({notifications.length})</span>
                      <button
                        onClick={() => {
                          setNotifOpen(false);
                          setActiveTab('admin');
                        }}
                        className="text-[#1F5F52] hover:underline dark:text-emerald-300"
                      >
                        Buka Admin
                      </button>
                    </div>
                    <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
                      {notifications.map((n) => (
                        <div key={n.id} className="py-2">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {n.record_name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {n.role_or_category} ·{' '}
                            <ManualRefLink
                              pagePdf={n.source_page_pdf}
                              onJumpManualPage={(p) => handleJumpManualPage(p)}
                              onBeforeJump={() => setNotifOpen(false)}
                              className="font-mono-tabular font-semibold text-[#25638B] hover:text-[#17415D] dark:text-sky-300"
                            >
                              MS {n.source_page_printed ?? '-'} / PDF {n.source_page_pdf}
                            </ManualRefLink>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Dark Mode Toggle */}
              <button
                onClick={() => setDarkMode((d) => !d)}
                className="rounded-xl border border-[#E1EAE5] bg-white p-2 text-slate-500 transition hover:bg-[#F3F7F5] hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Tukar mod paparan"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Auth Button */}
              {authUser ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#E1EAE5] bg-[#F6F8F7] px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800">
                  <span className="hidden max-w-[140px] truncate font-medium text-slate-700 sm:inline dark:text-slate-200">
                    {authUser.fullName}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#1F5F52] dark:text-emerald-300">
                    {authUser.role}
                  </span>
                  <button
                    onClick={handleLogout}
                    title="Log Keluar"
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F5F52] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#184B41] whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {bootstrapRequired ? 'Aktifkan Admin' : 'Log Masuk Admin'}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main id="print-main" className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              data={dashboardData}
              loading={dashboardLoading}
              onNavigate={setActiveTab}
              onJumpManualPage={(p) => handleJumpManualPage(p)}
            />
          )}
          {activeTab === 'manual' && (
            <ManualDigitalView
              initialPagePdf={manualJumpPage}
              initialQuery={manualJumpQuery}
              openPdfDirect={manualOpenPdf}
              jumpNonce={manualJumpNonce}
            />
          )}
          {activeTab === 'directory' && (
            <DirectoryView
              onOpenMyTeacher={handleOpenMyTeacher}
              onJumpManualPage={(p) => handleJumpManualPage(p)}
            />
          )}
          {activeTab === 'orgchart' && (
            <OrgChartView
              onOpenMyTeacher={handleOpenMyTeacher}
              onJumpManualPage={(p) => handleJumpManualPage(p)}
            />
          )}
          {activeTab === 'committees' && (
            <CommitteesView
              onOpenMyTeacher={handleOpenMyTeacher}
              onJumpManualPage={(p) => handleJumpManualPage(p)}
            />
          )}
          {activeTab === 'takwim' && (
            <TakwimView onJumpManualPage={(p) => handleJumpManualPage(p)} />
          )}
          {activeTab === 'chatbot' && (
            <ChatbotView
              authUser={authUser}
              onOpenAuth={() => setAuthModalOpen(true)}
              onJumpManualPage={(p) => handleJumpManualPage(p)}
            />
          )}
          {activeTab === 'myteacher' && (
            <MyTeacher360View
              authUser={authUser}
              teachers={teachers}
              selectedTeacherId={myTeacherId}
              onSelectTeacherId={setMyTeacherId}
              onJumpManualPage={handleJumpManualPage}
            />
          )}
          {activeTab === 'admin' && (
            <AdminView
              authUser={authUser}
              onOpenAuth={() => setAuthModalOpen(true)}
              onRefreshDashboard={loadInitialData}
              onJumpManualPage={(p) => handleJumpManualPage(p)}
            />
          )}
        </main>
      </div>

      <AuthModal
        open={authModalOpen}
        bootstrapRequired={bootstrapRequired}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setAuthUser(user);
          setBootstrapRequired(false);
          loadInitialData();
        }}
      />
    </div>
  );
}
