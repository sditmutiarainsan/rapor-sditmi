import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  BookOpenCheck,
  Table2,
  CalendarCheck,
  Trophy,
  Sparkles,
  FileCheck2,
  Settings,
  X,
  GraduationCap,
  ShieldCheck,
  Activity,
  Briefcase,
  UserCheck,
  ArrowLeftRight,
  LogOut,
  FlaskConical,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Upload,
  FileSpreadsheet,
  CalendarDays,
  Palette,
  Lock,
  Cloud,
} from 'lucide-react';
import { useRapor } from '../../context/RaporContext';

export const TOP_NAV_ITEMS = [
  { id: 'monitoring', label: 'Monitoring Sekolah', icon: Activity, roles: ['superadmin', 'kepala_sekolah'] },
  { id: 'dashboard', label: 'Dashboard Kelas', icon: LayoutDashboard, roles: ['superadmin', 'kepala_sekolah', 'wali_kelas'] },
  { id: 'guru_mapel_panel', label: 'Portal Guru Mapel', icon: Briefcase, roles: ['guru_mapel'] },
  { id: 'orang_tua_portal', label: 'Profil & Rapor Ananda', icon: UserCheck, roles: ['orang_tua'] },
];

export const NAV_GROUPS = [
  {
    id: 'penilaian',
    label: 'Penilaian & Kurikulum',
    icon: BookOpenCheck,
    items: [
      { id: 'absensi', label: 'Kehadiran Bulanan', icon: CalendarCheck, roles: ['superadmin', 'wali_kelas'] },
      { id: 'nilai', label: 'Mapel, BAB/TP & Nilai', icon: BookOpenCheck, roles: ['superadmin', 'wali_kelas'] },
      { id: 'anabut', label: 'Dapur Soal (/anabut)', icon: FlaskConical, roles: ['superadmin', 'kepala_sekolah', 'wali_kelas', 'guru_mapel'] },
      { id: 'profil', label: 'Profil Lulusan', icon: Sparkles, roles: ['superadmin', 'wali_kelas'] },
      { id: 'ekskul', label: 'Ekstrakurikuler', icon: Trophy, roles: ['superadmin'] },
    ],
  },
  {
    id: 'laporan',
    label: 'Leger & Rapor',
    icon: FileCheck2,
    items: [
      { id: 'leger', label: 'Leger STS & SAS', icon: Table2, roles: ['superadmin', 'kepala_sekolah', 'wali_kelas'] },
      { id: 'rapor', label: 'Rapor, Grafik & Cetak', icon: FileCheck2, roles: ['superadmin', 'kepala_sekolah', 'wali_kelas', 'guru_mapel'] },
    ],
  },
  {
    id: 'administrasi',
    label: 'Data & Administrasi',
    icon: ShieldCheck,
    items: [
      { id: 'siswa', label: 'Data Siswa', icon: Users, roles: ['superadmin', 'wali_kelas'] },
    ],
    subGroups: [
      {
        id: 'sub_import',
        label: 'Import & Pemetaan',
        icon: Upload,
        roles: ['superadmin'],
        items: [
          { id: 'import_siswa', label: 'Import Siswa & Rombel', icon: Upload, roles: ['superadmin'] },
          { id: 'import_akun', label: 'Import & Akun Pengguna', icon: ShieldCheck, roles: ['superadmin'] },
          { id: 'pusat_template', label: 'Pusat Template & Import', icon: FileSpreadsheet, roles: ['superadmin'] },
          { id: 'periode_kenaikan', label: 'Periode & Kenaikan', icon: CalendarDays, roles: ['superadmin'] },
        ],
      },
      {
        id: 'sub_pengaturan',
        label: 'Pengaturan Sistem',
        icon: Settings,
        roles: ['superadmin'],
        items: [
          { id: 'pengaturan_tampilan', label: 'Identitas, Tema & Landing', icon: Palette, roles: ['superadmin'] },
          { id: 'pengaturan_penilaian', label: 'Penilaian & Kunci Akses', icon: Lock, roles: ['superadmin'] },
          { id: 'pengaturan_cloud', label: 'Cloud GAS & Backup', icon: Cloud, roles: ['superadmin'] },
        ],
      },
    ],
  },
];

export const ALL_NAV_ITEMS = [
  ...TOP_NAV_ITEMS,
  ...NAV_GROUPS.flatMap((g) => [
    ...(g.items || []),
    ...((g.subGroups || []).flatMap((sg) => sg.items || [])),
  ]),
];

const ROLE_LABELS = {
  superadmin: 'Super Admin',
  kepala_sekolah: 'Kepala Sekolah',
  wali_kelas: 'Wali Kelas',
  guru_mapel: 'Guru Mapel',
  orang_tua: 'Orang Tua Siswa',
};

function SidebarContent({
  activeTab,
  onSelectTab,
  onCloseMobile,
  onOpenRoleModal,
  collapsed = false,
  onToggleCollapse,
}) {
  const {
    data,
    activeUser,
    activeClassId,
    setActiveClassId,
    effectiveAcademic,
    isBypassing,
    isSuperadminBase,
    logout,
  } = useRapor();

  const [openGroups, setOpenGroups] = useState({
    penilaian: true,
    laporan: true,
    administrasi: true,
    sub_import: true,
    sub_pengaturan: true,
  });

  const { school, classes, students, governanceLocks } = data;
  const role = activeUser?.role || 'superadmin';
  const showAnabutInSidebar = governanceLocks?.showAnabutInSidebar !== false;
  const topItems = TOP_NAV_ITEMS.filter((item) => item.roles.includes(role));
  const visibleGroups = NAV_GROUPS.map((g) => {
    const items = (g.items || []).filter(
      (it) => it.roles.includes(role) && (it.id !== 'anabut' || showAnabutInSidebar)
    );
    const subGroups = (g.subGroups || [])
      .filter((sg) => !sg.roles || sg.roles.includes(role))
      .map((sg) => ({
        ...sg,
        items: (sg.items || []).filter((it) => it.roles.includes(role)),
      }))
      .filter((sg) => sg.items.length > 0);
    return { ...g, items, subGroups };
  }).filter((g) => g.items.length > 0 || g.subGroups.length > 0);

  const classStudentsCount = students.filter(
    (s) => s.status !== 'nonaktif' && s.classId === activeClassId
  ).length;

  const canSwitchClass = role === 'superadmin' || role === 'kepala_sekolah';
  const guruAllowedClasses = role === 'guru_mapel' ? activeUser.assignedClasses || [] : [];

  const toggleGroup = (gid) => {
    setOpenGroups((prev) => ({ ...prev, [gid]: !prev[gid] }));
  };

  const renderNavButton = (item, isSubItem = false) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        title={collapsed ? item.label : undefined}
        onClick={() => {
          onSelectTab(item.id);
          onCloseMobile?.();
        }}
        style={
          isActive
            ? {
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-fg)',
              }
            : undefined
        }
        className={`relative w-full flex items-center ${
          collapsed ? 'justify-center px-2 py-2.5' : isSubItem ? 'gap-2.5 px-3 py-2 text-xs sm:text-[13px]' : 'gap-3 px-3.5 py-2.5 text-xs sm:text-sm'
        } rounded-xl transition-all text-left ${
          isActive
            ? 'font-extrabold shadow-sm'
            : 'font-semibold text-white/75 hover:text-white hover:bg-white/10'
        }`}
      >
        <Icon className="w-4 h-4 shrink-0 opacity-90" />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </button>
    );
  };

  return (
    <div
      style={{ backgroundColor: 'var(--theme-sidebar)', color: 'var(--theme-sidebar-fg)' }}
      className="flex flex-col h-full rounded-2xl overflow-hidden shadow-soft"
    >
      {/* Brand Header */}
      <div className={`px-4 py-4 border-b border-white/10 flex items-center ${collapsed ? 'justify-center' : 'justify-between gap-2'}`}>
        {!collapsed ? (
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }}
              className="w-10 h-10 rounded-full flex items-center justify-center overflow-hidden shrink-0 shadow-sm"
            >
              <img
                src={school.logoUrl || '/logo-sekolah.png'}
                alt="Logo Sekolah"
                className="w-7 h-7 object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-white truncate leading-tight">
                {school.nama}
              </h1>
              <p className="text-[11px] font-semibold text-white/65 truncate mt-0.5">
                E-Rapor Kurikulum Merdeka
              </p>
            </div>
          </div>
        ) : (
          <div
            style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }}
            className="w-9 h-9 rounded-full flex items-center justify-center overflow-hidden shrink-0"
          >
            <img
              src={school.logoUrl || '/logo-sekolah.png'}
              alt="Logo"
              className="w-6 h-6 object-contain"
            />
          </div>
        )}

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-xl text-white/70 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Period & Class Selector (hidden when collapsed) */}
      {!collapsed && (
        <div className="px-3.5 pt-3 pb-1">
          <div className="p-3 rounded-xl bg-white/10 border border-white/10 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white/95">TA {effectiveAcademic.tahunAkademik}</span>
              <span
                style={{ backgroundColor: 'var(--theme-accent)', color: 'var(--theme-accent-fg)' }}
                className="px-2 py-0.5 rounded-lg font-extrabold"
              >
                Smt {effectiveAcademic.semester}
              </span>
            </div>

            {role !== 'orang_tua' && (
              <div>
                {canSwitchClass || (role === 'guru_mapel' && guruAllowedClasses.length > 0) ? (
                  <select
                    value={activeClassId}
                    onChange={(e) => setActiveClassId(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-bold bg-white text-navy-800 border border-white/40 rounded-xl focus:outline-none"
                  >
                    {(canSwitchClass
                      ? classes
                      : classes.filter((c) => guruAllowedClasses.includes(c.id))
                    ).map((c) => {
                      const cnt = students.filter(
                        (s) => s.status !== 'nonaktif' && s.classId === c.id
                      ).length;
                      return (
                        <option key={c.id} value={c.id}>
                          {c.nama} (Fase {c.fase}) — {cnt} siswa
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <div className="flex items-center justify-between text-xs font-bold text-white pt-0.5">
                    <span className="flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5" />
                      {activeClassId}
                    </span>
                    <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded-lg">
                      {classStudentsCount} Siswa
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {/* Top-level main views */}
        {topItems.length > 0 && (
          <div className="space-y-1">{topItems.map((item) => renderNavButton(item, false))}</div>
        )}

        {/* Collapsible Groups with Indented Sub-menus & Sub-submenus */}
        {visibleGroups.map((group) => {
          const GroupIcon = group.icon;
          const isOpen = openGroups[group.id] !== false;
          const hasActiveChild =
            group.items.some((it) => it.id === activeTab) ||
            (group.subGroups || []).some((sg) => sg.items.some((it) => it.id === activeTab));

          if (collapsed) {
            return (
              <div key={group.id} className="pt-2 border-t border-white/10 space-y-1">
                {group.items.map((item) => renderNavButton(item, true))}
                {(group.subGroups || []).flatMap((sg) =>
                  sg.items.map((item) => renderNavButton(item, true))
                )}
              </div>
            );
          }

          return (
            <div key={group.id} className="pt-2">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-widest transition-colors ${
                  hasActiveChild
                    ? 'text-white/95'
                    : 'text-white/50 hover:text-white/85'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <GroupIcon className="w-3 h-3 opacity-75 shrink-0" />
                  <span className="truncate">{group.label}</span>
                </span>
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 opacity-60 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="mt-1 ml-2.5 pl-2.5 border-l border-white/15 space-y-1">
                  {group.items.map((item) => renderNavButton(item, true))}

                  {(group.subGroups || []).map((sg) => {
                    const SubIcon = sg.icon;
                    const subOpen = openGroups[sg.id] !== false;
                    const hasSubActive = sg.items.some((it) => it.id === activeTab);
                    return (
                      <div key={sg.id} className="pt-1">
                        <button
                          type="button"
                          onClick={() => toggleGroup(sg.id)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors ${
                            hasSubActive ? 'text-white' : 'text-white/60 hover:text-white/90'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <SubIcon className="w-3 h-3 opacity-80 shrink-0" />
                            <span className="truncate">{sg.label}</span>
                          </span>
                          {subOpen ? (
                            <ChevronDown className="w-3 h-3 opacity-60 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3 h-3 opacity-60 shrink-0" />
                          )}
                        </button>
                        {subOpen && (
                          <div className="mt-0.5 ml-2.5 pl-2 border-l border-white/15 space-y-0.5">
                            {sg.items.map((item) => renderNavButton(item, true))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Collapse, Role Info & Logout (Matching Clean Dark Floating Sidebar Style) */}
      <div className="p-3 border-t border-white/10 space-y-2">
        {!collapsed ? (
          <>
            <div className="px-2.5 py-2 rounded-xl bg-white/10 border border-white/10 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/75 truncate">
                  {isBypassing ? `Bypass • ${ROLE_LABELS[role] || role}` : ROLE_LABELS[role] || role}
                </span>
              </div>
              <p className="text-xs font-extrabold text-white truncate mt-0.5">{activeUser?.nama}</p>
            </div>

            <div className="space-y-1.5">
              {isSuperadminBase && (
                <button
                  type="button"
                  onClick={onOpenRoleModal}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 text-white hover:bg-white/15 border border-white/10 transition-colors"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Bypass Masuk Peran
                </button>
              )}
              {onToggleCollapse && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  className="hidden lg:flex w-full items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 text-white/85 hover:text-white hover:bg-white/15 border border-white/10 transition-colors"
                >
                  <PanelLeftClose className="w-3.5 h-3.5" />
                  Tutup Sidebar
                </button>
              )}
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 text-rose-200 hover:bg-rose-500/20 hover:text-white border border-white/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar Portal
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Buka Sidebar"
                className="hidden lg:inline-flex p-2.5 rounded-xl bg-white/10 text-white hover:bg-white/20"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            {isSuperadminBase && (
              <button
                type="button"
                onClick={onOpenRoleModal}
                title="Bypass Masuk Peran"
                className="p-2.5 rounded-xl bg-white/10 text-white hover:bg-white/20"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              title="Keluar Portal"
              className="p-2.5 rounded-xl bg-white/10 text-rose-200 hover:bg-rose-500/20 hover:text-white"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  onOpenRoleModal,
  collapsed = false,
  onToggleCollapse,
}) {
  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen p-3 pr-0 no-print transition-all duration-200 ${
          collapsed ? 'w-[86px]' : 'w-[272px]'
        }`}
      >
        <SidebarContent
          activeTab={activeTab}
          onSelectTab={onSelectTab}
          onOpenRoleModal={onOpenRoleModal}
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
        />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-navy-900/40 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="fixed inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl"
            >
              <SidebarContent
                activeTab={activeTab}
                onSelectTab={onSelectTab}
                onCloseMobile={onCloseMobile}
                onOpenRoleModal={onOpenRoleModal}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
