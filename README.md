# E-Rapor SDIT Mutiara Insan

Aplikasi manajemen nilai dan rapor digital berbasis web (**React.js JSX + Tailwind CSS v3 + Framer Motion + Lucide Icons**) yang dikonversi secara penuh dan dinamis dari file Excel rapor (`1.1 RAPOR KELAS 1A SMT 1_2026_2027 Revisi.xlsx`).

## Fitur Utama
- **Dashboard Analitik**: Ringkasan rata-rata kelas STS & SAS, persentase ketuntasan, grafik capaian per mapel, distribusi predikat, dan 5 peringkat teratas.
- **Data Siswa Dinamis**: Tambah, ubah, hapus, dan cari peserta didik (NIS, NISN, Nama, JK).
- **Input Nilai Mapel**: Mendukung seluruh mata pelajaran (`PAI`, `PPKn`, `B. Indonesia`, `Matematika`, `SBK`, `PJOK`, `B. Inggris`, `B. Arab`), edit inline **TM 1–4**, **Sumatif Harian**, **STS 1**, **SAS 1**, deskripsi **Tujuan Pembelajaran (BAB 1–6)**, KKM, serta tambah mapel baru.
- **Leger STS & SAS**: Perhitungan otomatis jumlah, rata-rata, predikat, peringkat (`RANK`), catatan wali kelas otomatis/kustom, dan **Export CSV**.
- **Absensi Bulanan**: Rekap S/I/A bulanan (Jul–Des & Jan–Jun) terhubung langsung ke Leger & Rapor.
- **Ekstrakurikuler & Profil Lulusan**: Penilaian ekskul (`Futsal`, `Hadroh`, `English and Arabic Club`, `Teater`) serta rubrik **7 Gerakan Kebiasaan Anak Indonesia Hebat**.
- **Rapor & Cetak A4 + Arsip Google Drive**: Pratinjau resmi Rapor STS & SAS siap cetak (`Save as PDF`) dan arsip PDF langsung ke **Google Drive**.

## Menjalankan di Localhost
```bash
npm install
npm run dev
```
Buka `http://localhost:5173`.

## Backend Google Apps Script, Google Sheets & Google Drive
1. Buat Google Spreadsheet baru, buka menu **Extensions → Apps Script**.
2. Salin seluruh isi file `apps-script/Code.gs` ke editor Apps Script.
3. Klik **Deploy → New deployment → Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
4. Salin URL Web App (`/exec`), lalu tempel pada halaman **Pengaturan & Cloud** di aplikasi web.

## Repository GitHub & Deploy ke Cloudflare Workers
1. Inisialisasi dan push ke GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: E-Rapor SDIT Mutiara Insan"
   git branch -M main
   git remote add origin <URL_REPO_GITHUB_ANDA>
   git push -u origin main
   ```
2. Deploy via GitHub Actions (otomatis setiap push ke `main`):
   - Tambahkan secret `CLOUDFLARE_API_TOKEN` dan `CLOUDFLARE_ACCOUNT_ID` di **GitHub Repo → Settings → Secrets and variables → Actions**.
3. Atau deploy manual via CLI:
   ```bash
   npm run build
   npx wrangler deploy
   ```
