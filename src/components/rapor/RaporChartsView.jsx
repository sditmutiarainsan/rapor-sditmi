import React from 'react';
import { BarChart3 } from 'lucide-react';
import { calcCohortSubjectAverages, formatScore, roundNum } from '../../utils/raporCalculations';

/**
 * Halaman 2 Rapor: Grafik Capaian Belajar
 * Membandingkan Nilai Siswa, Rata-Rata Kelas, dan Rata-Rata Angkatan
 * (Jika paralel kelas pada tingkat/angkatan hanya 1 kelas, cukup tampilkan 2 grafik: Siswa & Kelas).
 */
export function RaporChartsView({
  data,
  periodStore,
  school,
  currentClass,
  currentRow,
  leger,
  effectiveAcademic,
  activeSubPeriode,
}) {
  if (!currentRow || !leger) return null;

  const { student } = currentRow;
  const isSTS = activeSubPeriode === 'STS';
  const subjects = leger.subjects || [];

  const cohortInfo = calcCohortSubjectAverages({
    students: data.students,
    classes: data.classes,
    classId: currentClass.id,
    periodStore,
    masterSubjects: data.masterSubjects,
    predikatRules: data.predikatRules,
    ekskulList: data.ekskulList,
    profilRubrik: data.profilRubrik,
    semester: effectiveAcademic.semester,
    deskripsiMode: school?.deskripsiMode || 'tp',
    subPeriode: activeSubPeriode,
  });

  const showCohort = cohortInfo.hasCohort;

  const chartItems = subjects.map((subj) => {
    const res = currentRow.subjectResults?.[subj.kode];
    const stat = (leger.subjectStats || []).find((s) => s.kode === subj.kode);
    const studentVal = Number(isSTS ? res?.sts : res?.nilaiRaporSAS) || 0;
    const hasStudentVal = (isSTS ? res?.sts : res?.nilaiRaporSAS) !== null && (isSTS ? res?.sts : res?.nilaiRaporSAS) !== undefined;
    const classVal = Number(isSTS ? stat?.avgSts : stat?.avgSas) || 0;
    const cohortVal = Number(cohortInfo.cohortAvgs?.[subj.kode]) || 0;

    return {
      kode: subj.kode,
      nama: subj.nama,
      studentVal: hasStudentVal ? roundNum(studentVal, 1) : 0,
      hasStudentVal,
      classVal: roundNum(classVal, 1) || 0,
      cohortVal: roundNum(cohortVal, 1) || 0,
    };
  });

  // Bar Chart Geometry
  const barW = 740;
  const barH = 230;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = barW - padL - padR;
  const plotH = barH - padT - padB;
  const groupCount = Math.max(1, chartItems.length);
  const groupW = plotW / groupCount;
  const seriesCount = showCohort ? 3 : 2;
  const singleBarW = Math.min(18, Math.max(8, (groupW * 0.68) / seriesCount));

  // Radar Chart Geometry (for >=3 subjects)
  const radSize = 270;
  const cx = radSize / 2;
  const cy = radSize / 2;
  const radR = 86;
  const angleStep = chartItems.length > 0 ? (Math.PI * 2) / chartItems.length : 0;

  const radarPoint = (idx, val) => {
    const angle = -Math.PI / 2 + idx * angleStep;
    const r = (Math.min(100, Math.max(0, val)) / 100) * radR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const toPolyPoints = (getter) =>
    chartItems
      .map((it, idx) => {
        const [x, y] = radarPoint(idx, getter(it));
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  // Summary highlights
  const validItems = chartItems.filter((it) => it.hasStudentVal);
  const sortedDesc = [...validItems].sort((a, b) => b.studentVal - a.studentVal);
  const topSubjects = sortedDesc.slice(0, 2).map((x) => x.nama);
  const lowSubjects = [...sortedDesc].reverse().slice(0, 2).map((x) => x.nama);
  const avgStudent = isSTS ? currentRow.avgSTS : currentRow.avgSAS;
  const avgClass = isSTS ? leger.classAvgSTS : leger.classAvgSAS;
  const cohortOverallList = chartItems.map((x) => x.cohortVal).filter((v) => v > 0);
  const avgCohort = cohortOverallList.length
    ? roundNum(cohortOverallList.reduce((a, b) => a + b, 0) / cohortOverallList.length, 2)
    : 0;

  const semesterDisplay = effectiveAcademic.semester === 'Genap' ? '2 (Genap)' : '1 (Ganjil)';

  return (
    <div className="print-sheet w-full max-w-[820px] bg-white rounded-2xl border border-[#E5E8E3] shadow-soft p-6 sm:p-10 text-slate-900 print:break-before-page">
      {school?.kopUrl && (
        <div className="pb-2 mb-3">
          <img
            src={school.kopUrl}
            alt={`Kop ${school.nama}`}
            className="w-full max-h-32 object-contain mx-auto"
          />
        </div>
      )}
      {/* Header Judul */}
      <div className="text-center pb-3 mb-4 border-b-2 border-slate-800">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary-600 mb-0.5">
          <BarChart3 className="w-4 h-4" />
          <span>Lampiran Evaluasi Capaian</span>
        </div>
        <h3 className="text-base sm:text-lg font-extrabold uppercase tracking-wide text-slate-900">
          GRAFIK CAPAIAN BELAJAR
        </h3>
        <p className="text-[11px] font-semibold text-slate-500">
          {isSTS ? 'Sumatif Tengah Semester (UTS/STS)' : 'Sumatif Akhir Semester (UAS/SAS)'} •{' '}
          {showCohort
            ? `Perbandingan Siswa, Kelas & Angkatan Tingkat ${cohortInfo.tingkat}`
            : 'Perbandingan Nilai Siswa & Rata-Rata Kelas (1 Rombel pada Angkatan)'}
        </p>
      </div>

      {/* Identitas Murid Ringkas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 text-xs mb-5 bg-[#F6F6F2] p-3.5 rounded-xl border border-[#E5E8E3]">
        <div className="space-y-1">
          <div className="flex">
            <span className="w-24 font-semibold text-slate-600 shrink-0">Nama Murid</span>
            <span className="mr-2">:</span>
            <span className="font-bold text-slate-900">{student.nama}</span>
          </div>
          <div className="flex">
            <span className="w-24 font-semibold text-slate-600 shrink-0">NISN / NIS</span>
            <span className="mr-2">:</span>
            <span>
              {student.nisn || '-'} / {student.nis || '-'}
            </span>
          </div>
          <div className="flex">
            <span className="w-24 font-semibold text-slate-600 shrink-0">Nama Sekolah</span>
            <span className="mr-2">:</span>
            <span>{school.nama}</span>
          </div>
          <div className="flex">
            <span className="w-24 font-semibold text-slate-600 shrink-0">Alamat</span>
            <span className="mr-2">:</span>
            <span>{school.alamat}</span>
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex">
            <span className="w-28 font-semibold text-slate-600 shrink-0">Kelas</span>
            <span className="mr-2">:</span>
            <span className="font-bold">{currentClass.nama.replace('Kelas ', '')}</span>
          </div>
          <div className="flex">
            <span className="w-28 font-semibold text-slate-600 shrink-0">Fase</span>
            <span className="mr-2">:</span>
            <span>{currentClass.fase}</span>
          </div>
          <div className="flex">
            <span className="w-28 font-semibold text-slate-600 shrink-0">Semester</span>
            <span className="mr-2">:</span>
            <span>{semesterDisplay}</span>
          </div>
          <div className="flex">
            <span className="w-28 font-semibold text-slate-600 shrink-0">Tahun Pelajaran</span>
            <span className="mr-2">:</span>
            <span className="font-semibold">{effectiveAcademic.tahunAkademik}</span>
          </div>
        </div>
      </div>

      {/* Grafik 1: Bar Chart Perbandingan */}
      <div className="border border-slate-300 rounded-xl p-4 mb-4 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h4 className="text-xs font-extrabold text-slate-800">
            Nilai akhir dibanding rata-rata kelas {showCohort ? '& rata-rata angkatan' : ''}
          </h4>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-forest-800">
              <span className="w-3 h-3 rounded-sm bg-[#1B6B50] inline-block" /> Nilai {student.nama.split(' ')[0]}
            </span>
            <span className="inline-flex items-center gap-1.5 text-cobalt-700">
              <span className="w-3 h-3 rounded-sm bg-[#2D7399] inline-block" /> Rata-rata Kelas
            </span>
            {showCohort && (
              <span className="inline-flex items-center gap-1.5 text-[#8C6A2E]">
                <span className="w-3 h-3 rounded-sm bg-[#C69C46] inline-block" /> Rata-rata Angkatan
              </span>
            )}
          </div>
        </div>

        <svg viewBox={`0 0 ${barW} ${barH}`} className="w-full h-auto overflow-visible">
          {[0, 20, 40, 60, 80, 100].map((tick) => {
            const y = padT + plotH - (tick / 100) * plotH;
            return (
              <g key={tick}>
                <line x1={padL} x2={barW - padR} y1={y} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="#64748B"
                  fontWeight="600"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {chartItems.map((it, idx) => {
            const centerX = padL + groupW * (idx + 0.5);
            const totalBarsW = seriesCount * singleBarW + (seriesCount - 1) * 3;
            const startX = centerX - totalBarsW / 2;

            const bars = [
              { val: it.studentVal, color: '#1B6B50', label: 'Siswa' },
              { val: it.classVal, color: '#2D7399', label: 'Kelas' },
            ];
            if (showCohort) {
              bars.push({ val: it.cohortVal, color: '#C69C46', label: 'Angkatan' });
            }

            return (
              <g key={it.kode}>
                {bars.map((b, bIdx) => {
                  const h = (Math.min(100, Math.max(0, b.val)) / 100) * plotH;
                  const x = startX + bIdx * (singleBarW + 3);
                  const y = padT + plotH - h;
                  return (
                    <g key={b.label}>
                      <rect
                        x={x}
                        y={y}
                        width={singleBarW}
                        height={Math.max(1, h)}
                        rx="2.5"
                        fill={b.color}
                      >
                        <title>{`${it.nama} (${b.label}): ${b.val}`}</title>
                      </rect>
                    </g>
                  );
                })}
                <text
                  x={centerX}
                  y={barH - 12}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#1E293B"
                >
                  {it.kode.length > 9 ? it.kode.slice(0, 8) + '.' : it.kode}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Grafik 2 (Radar) + Ringkasan Tabel */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-4">
        <div className="md:col-span-6 border border-slate-300 rounded-xl p-4 bg-white flex flex-col">
          <h4 className="text-xs font-extrabold text-slate-800 mb-1">Profil capaian</h4>
          <div className="flex-1 flex items-center justify-center">
            {chartItems.length >= 3 ? (
              <svg viewBox={`0 0 ${radSize} ${radSize}`} className="w-full max-w-[260px] h-auto">
                {[20, 40, 60, 80, 100].map((lvl) => (
                  <polygon
                    key={lvl}
                    points={toPolyPoints(() => lvl)}
                    fill="none"
                    stroke="#CBD5E1"
                    strokeWidth="0.9"
                  />
                ))}
                {chartItems.map((it, idx) => {
                  const [x2, y2] = radarPoint(idx, 100);
                  const [lx, ly] = radarPoint(idx, 118);
                  return (
                    <g key={it.kode}>
                      <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#E2E8F0" strokeWidth="1" />
                      <text
                        x={lx}
                        y={ly + 3}
                        textAnchor="middle"
                        fontSize="8.5"
                        fontWeight="700"
                        fill="#334155"
                      >
                        {it.kode.length > 9 ? it.kode.slice(0, 8) + '.' : it.kode}
                      </text>
                    </g>
                  );
                })}
                {/* Rata Kelas */}
                <polygon
                  points={toPolyPoints((it) => it.classVal)}
                  fill="none"
                  stroke="#2D7399"
                  strokeWidth="1.8"
                  strokeDasharray="4 3"
                />
                {/* Rata Angkatan */}
                {showCohort && (
                  <polygon
                    points={toPolyPoints((it) => it.cohortVal)}
                    fill="none"
                    stroke="#C69C46"
                    strokeWidth="1.6"
                    strokeDasharray="2 2"
                  />
                )}
                {/* Nilai Siswa */}
                <polygon
                  points={toPolyPoints((it) => it.studentVal)}
                  fill="rgba(27, 107, 80, 0.22)"
                  stroke="#113E32"
                  strokeWidth="2.2"
                />
              </svg>
            ) : (
              <p className="text-xs text-slate-400">Minimal 3 mapel untuk grafik radar.</p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 text-[10px] font-bold pt-1">
            <span className="text-forest-800">— Siswa</span>
            <span className="text-cobalt-700">- - Kelas</span>
            {showCohort && <span className="text-[#8C6A2E]">··· Angkatan</span>}
          </div>
        </div>

        <div className="md:col-span-6 border border-slate-300 rounded-xl p-4 bg-white">
          <h4 className="text-xs font-extrabold text-slate-800 mb-2">Ringkasan</h4>
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600">
                <th className="py-1.5 text-left font-bold">Mapel</th>
                <th className="py-1.5 text-center font-bold">Nilai</th>
                <th className="py-1.5 text-center font-bold">Kelas</th>
                {showCohort && <th className="py-1.5 text-center font-bold">Angkatan</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {chartItems.map((it) => (
                <tr key={it.kode}>
                  <td className="py-1.5 font-semibold text-slate-800">{it.kode}</td>
                  <td className="py-1.5 text-center font-extrabold text-forest-800">
                    {it.hasStudentVal ? formatScore(it.studentVal, 1) : '-'}
                  </td>
                  <td className="py-1.5 text-center text-cobalt-700 font-semibold">
                    {formatScore(it.classVal, 1)}
                  </td>
                  {showCohort && (
                    <td className="py-1.5 text-center text-[#8C6A2E] font-semibold">
                      {formatScore(it.cohortVal, 1)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Catatan Capaian */}
      <div className="border border-slate-300 rounded-xl p-3.5 text-xs bg-[#F6F6F2] leading-relaxed">
        <b>Catatan capaian:</b>{' '}
        {topSubjects.length > 0 ? (
          <>
            Capaian paling menonjol pada <b>{topSubjects.join(' dan ')}</b>.{' '}
            {lowSubjects.length > 0 && lowSubjects[0] !== topSubjects[0] && (
              <>
                Perlu pendampingan lebih pada <b>{lowSubjects.join(' dan ')}</b>.{' '}
              </>
            )}
            Rata-rata nilai akhir siswa <b>{formatScore(avgStudent, 1)}</b> dibanding rata-rata kelas{' '}
            <b>{formatScore(avgClass, 1)}</b>
            {showCohort ? (
              <>
                {' '}
                dan rata-rata angkatan <b>{formatScore(avgCohort, 1)}</b>.
              </>
            ) : (
              '.'
            )}
          </>
        ) : (
          'Nilai mata pelajaran belum diinput pada periode ini.'
        )}
      </div>
    </div>
  );
}
