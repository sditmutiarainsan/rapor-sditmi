import React from 'react';
import {
  Menu,
  CloudOff,
  RefreshCw,
  Save,
  CheckCircle2,
  ShieldAlert,
  LogOut,
  ArrowLeftRight,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useRapor } from '../../context/RaporContext';
import { ALL_NAV_ITEMS } from './Sidebar';

export function Topbar({
  activeTab,
  onOpenMobile,
  onOpenRoleModal,
  sidebarCollapsed = false,
  onToggleSidebar,
}) {
  const {
    activeUser,
    isBypassing,
    isSuperadminBase,
    exitBypass,
    logout,
    activeSubPeriode,
    setActiveSubPeriode,
    effectiveAcademic,
    gasUrl,
    syncStatus,
    syncPullFromCloud,
    syncPushToCloud,
    autoSaveEnabled,
    hasUnsavedChanges,
    lastSyncedAt,
  } = useRapor();

  const currentNav = ALL_NAV_ITEMS.find((n) => n.id === activeTab) || ALL_NAV_ITEMS[0];
  const isParent = activeUser?.role === 'orang_tua';
  const initials = String(activeUser?.nama || 'US')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <div className="sticky top-0 z-30 no-print pt-3 px-4 sm:px-6">
      {isBypassing && (
        <div className="mb-2 rounded-2xl bg-amber-600 text-white px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Mode Bypass Superadmin — Masuk sebagai:{' '}
              <span className="underline">{activeUser?.nama}</span> ({activeUser?.jabatan})
            </span>
          </div>
          <button
            type="button"
            onClick={exitBypass}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-amber-800 hover:bg-amber-50 font-extrabold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Kembali ke Superadmin
          </button>
        </div>
      )}

      <header className="max-w-7xl mx-auto rounded-2xl bg-white border border-[#E2EAE0] px-4 sm:px-5 py-2.5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenMobile}
              className="lg:hidden p-2 rounded-xl border border-[#D7E4F0] text-navy-800 hover:bg-[#F5F9FC]"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            {onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                className="hidden lg:inline-flex p-2 rounded-xl border border-[#D7E4F0] text-navy-800 hover:bg-pastel-mint transition-colors"
                title={sidebarCollapsed ? 'Buka Sidebar' : 'Tutup Sidebar'}
                aria-label={sidebarCollapsed ? 'Buka Sidebar' : 'Tutup Sidebar'}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-navy-800 truncate">
                {currentNav.label}
              </h2>
              <p className="text-xs text-slate-500 hidden sm:block truncate">
                TA {effectiveAcademic.tahunAkademik} • Semester {effectiveAcademic.semester} •{' '}
                {activeUser?.jabatan || 'SDIT Mutiara Insan'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isParent && (
              <div className="inline-flex items-center bg-[#F4F7F3] p-1 rounded-xl border border-[#DCE5D9]">
                {['STS', 'SAS'].map((p) => {
                  const active = activeSubPeriode === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setActiveSubPeriode(p)}
                      style={
                        active
                          ? { backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }
                          : undefined
                      }
                      className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-extrabold transition-all ${
                        active ? 'shadow-sm' : 'text-slate-600 hover:text-navy-800'
                      }`}
                    >
                      {p === 'STS' ? 'UTS / STS' : 'UAS / SAS'}
                    </button>
                  );
                })}
              </div>
            )}

            {isSuperadminBase && (
              <button
                type="button"
                onClick={onOpenRoleModal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#F4F7F3] text-navy-800 border border-[#DCE5D9] hover:bg-[#EAEFE8] transition-colors"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-primary-600" />
                <span className="hidden md:inline">Bypass</span>
              </button>
            )}

            {!isParent &&
              (gasUrl ? (
                <div className="flex items-center gap-1.5">
                  <span
                    title={
                      syncStatus === 'syncing'
                        ? 'Menyimpan ke Google Sheets...'
                        : hasUnsavedChanges
                          ? autoSaveEnabled
                            ? 'Ada perubahan baru — Auto-save aktif setiap 30 detik atau klik Simpan.'
                            : 'Ada perubahan belum disimpan ke Google Sheets.'
                          : `Tersimpan di Google Sheets${lastSyncedAt ? ` (${lastSyncedAt})` : ''}`
                    }
                    className={`hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
                      syncStatus === 'error'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : hasUnsavedChanges
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-[#EEF6F0] text-forest-800 border-[#CDE2D3]'
                    }`}
                  >
                    {syncStatus === 'syncing' ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                    <span>
                      {syncStatus === 'syncing'
                        ? 'Menyimpan...'
                        : hasUnsavedChanges
                          ? autoSaveEnabled
                            ? 'Auto-save 30s'
                            : 'Belum disimpan'
                          : `Tersimpan${lastSyncedAt ? ` ${lastSyncedAt}` : ''}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => syncPullFromCloud()}
                    disabled={syncStatus === 'syncing'}
                    title="Muat Ulang Data Terbaru dari Google Sheets"
                    className="inline-flex items-center justify-center p-1.5 rounded-xl text-xs font-bold bg-[#F4F7F3] text-slate-700 border border-[#DCE5D9] hover:bg-[#EAEFE8] transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={syncPushToCloud}
                    disabled={syncStatus === 'syncing'}
                    title="Simpan Manual ke Google Sheets Sekarang"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      hasUnsavedChanges
                        ? 'bg-[#A1E635] text-[#0E2417] border-[#8AD124] hover:bg-[#95DC28]'
                        : 'bg-[#EEF6F0] text-forest-800 border-[#CDE2D3] hover:bg-[#DCEADF]'
                    }`}
                  >
                    {syncStatus === 'syncing' ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden md:inline">
                      {hasUnsavedChanges ? 'Simpan*' : 'Simpan'}
                    </span>
                  </button>
                </div>
              ) : (
                activeUser?.role === 'superadmin' && (
                  <span
                    title="Database Google Sheets belum terhubung (VITE_GAS_URL di Cloudflare atau src/config/cloudConfig.js belum diisi)."
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#F4F7F3] text-slate-500 border border-[#DCE5D9]"
                  >
                    <CloudOff className="w-3.5 h-3.5 text-slate-400" />
                    <span className="hidden md:inline">Mode Lokal</span>
                  </span>
                )
              ))}

            {/* Clean User Badge Matching Modern Rounded Topbar */}
            <div className="hidden sm:flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-[#F4F7F3] border border-[#DCE5D9]">
              <span
                style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-sidebar-fg)' }}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0"
              >
                {initials}
              </span>
              <div className="text-left leading-tight max-w-[120px]">
                <p className="text-[11px] font-extrabold text-navy-800 truncate">{activeUser?.nama}</p>
                <p className="text-[10px] text-slate-500 truncate">{activeUser?.jabatan}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              title="Keluar ke Laman Utama"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}
