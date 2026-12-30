const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const DATA_FILE = path.join(DATA_DIR, 'submissions.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]', 'utf8');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB had maksimum
});

function readSubmissions() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeSubmissions(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// Dapatkan semua penghantaran (dengan penapis pilihan)
app.get('/api/submissions', (req, res) => {
  const { phase, status, search } = req.query;
  let items = readSubmissions();

  if (phase && phase !== 'Semua') {
    items = items.filter((item) => item.phase === phase);
  }
  if (status && status !== 'Semua') {
    items = items.filter((item) => item.status === status);
  }
  if (search) {
    const q = search.toLowerCase();
    items = items.filter(
      (item) =>
        item.courseCode.toLowerCase().includes(q) ||
        item.courseName.toLowerCase().includes(q) ||
        item.lecturerName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
    );
  }

  items.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  res.json(items);
});

// Hantar dokumen baharu oleh Pensyarah / Penyelaras (sokong banyak fail / folder)
app.post('/api/submissions', upload.array('documents', 30), (req, res) => {
  const {
    lecturerName,
    department,
    program,
    courseCode,
    courseName,
    semesterYear,
    phase,
    materialLink,
    notes,
  } = req.body;

  if (!lecturerName || !courseCode || !courseName || !phase) {
    return res.status(400).json({
      error: 'Sila lengkapkan Nama Pensyarah, Kod Kursus, Nama Kursus, dan Fasa.',
    });
  }

  const uploadedFiles = (req.files || []).map((f) => ({
    fileName: f.originalname,
    fileUrl: `/uploads/${f.filename}`,
  }));

  if (uploadedFiles.length === 0 && !materialLink) {
    return res.status(400).json({
      error: 'Sila muat naik fail/folder dokumen atau sertakan pautan bahan.',
    });
  }

  const submissions = readSubmissions();
  const newId = `PD-${Date.now().toString().slice(-6)}`;

  const record = {
    id: newId,
    lecturerName: lecturerName.trim(),
    department: (department || '').trim(),
    program: program || 'PISMP',
    courseCode: courseCode.trim().toUpperCase(),
    courseName: courseName.trim(),
    semesterYear: (semesterYear || '').trim(),
    phase,
    materialLink: (materialLink || '').trim(),
    files: uploadedFiles,
    fileName: uploadedFiles[0]?.fileName || null,
    fileUrl: uploadedFiles[0]?.fileUrl || null,
    notes: (notes || '').trim(),
    status: 'Menunggu Semakan',
    checklist: {},
    overallComment: '',
    improvementSuggestion: '',
    verifiedBy: '',
    verifiedAt: null,
    submittedAt: new Date().toISOString(),
  };

  submissions.push(record);
  writeSubmissions(submissions);
  res.status(201).json(record);
});

// Kemas kini verifikasi oleh Pemeriksa Dalam (PD)
app.patch('/api/submissions/:id/verify', (req, res) => {
  const { id } = req.params;
  const { status, checklist, overallComment, improvementSuggestion, verifiedBy } = req.body;

  const submissions = readSubmissions();
  const idx = submissions.findIndex((item) => item.id === id);

  if (idx === -1) {
    return res.status(404).json({ error: 'Rekod penghantaran tidak dijumpai.' });
  }

  submissions[idx] = {
    ...submissions[idx],
    status: status || submissions[idx].status,
    checklist: checklist || submissions[idx].checklist,
    overallComment: overallComment ?? submissions[idx].overallComment,
    improvementSuggestion: improvementSuggestion ?? submissions[idx].improvementSuggestion,
    verifiedBy: verifiedBy ?? submissions[idx].verifiedBy,
    verifiedAt: new Date().toISOString(),
  };

  writeSubmissions(submissions);
  res.json(submissions[idx]);
});

// Padam rekod
app.delete('/api/submissions/:id', (req, res) => {
  const { id } = req.params;
  const submissions = readSubmissions();
  const filtered = submissions.filter((item) => item.id !== id);

  if (filtered.length === submissions.length) {
    return res.status(404).json({ error: 'Rekod tidak dijumpai.' });
  }

  writeSubmissions(filtered);
  res.json({ success: true });
});

// Auto-semak checklist dan jana cadangan berdasarkan Buku Panduan & Manual Kerja PD
app.post('/api/submissions/:id/auto-check', (req, res) => {
  const { id } = req.params;
  const submissions = readSubmissions();
  const item = submissions.find((x) => x.id === id);

  if (!item) {
    return res.status(404).json({ error: 'Rekod tidak dijumpai.' });
  }

  const allFiles = item.files && item.files.length ? item.files : item.fileUrl ? [{ fileName: item.fileName, fileUrl: item.fileUrl }] : [];
  const fileNamesText = allFiles.map((f) => f.fileName).join(' ');
  let extractedText = `${item.courseCode} ${item.courseName} ${item.notes} ${fileNamesText} ${item.materialLink || ''}`.toLowerCase();

  for (const f of allFiles) {
    if (f.fileUrl) {
      const filePath = path.join(__dirname, f.fileUrl);
      if (fs.existsSync(filePath)) {
        try {
          const buf = fs.readFileSync(filePath);
          extractedText += ' ' + buf.toString('utf8', 0, Math.min(buf.length, 200000)).toLowerCase();
        } catch {
          // Abaikan jika fail binari tidak dapat dibaca sebagai teks
        }
      }
    }
  }

  const checklist = {};
  const missingItems = [];

  if (item.phase === 'Fasa Perancangan') {
    const rules = [
      { idx: 0, kw: ['arahan', 'kja', 'pkk', 'takwim'], label: 'Arahan jelas KJA/PKK' },
      { idx: 1, kw: ['jst', 'jadual spesifikasi tugasan'], label: 'Format JST' },
      { idx: 2, kw: ['tempoh', 'tarikh', 'minggu', 'hari'], label: 'Tempoh pelaksanaan selaras MK' },
      { idx: 3, kw: ['jpp', 'jam pembelajaran', 'slt'], label: 'Jam Pembelajaran Pelajar (JPP)' },
      { idx: 4, kw: ['hpk', 'hasil pembelajaran', 'clo'], label: 'Hasil Pembelajaran Kursus (HPK)' },
      { idx: 5, kw: ['objektif'], label: 'Objektif tugasan memenuhi HPK' },
      { idx: 6, kw: ['wajaran', '%', 'markah'], label: 'Wajaran markah mengikut MK' },
      { idx: 7, kw: ['kriteria', 'aspek'], label: 'Kriteria penilaian jelas' },
      { idx: 8, kw: ['rangsangan', 'stimulus', 'kppb', '6c'], label: 'Rangsangan, Soalan, Arahan & KPPB' },
      { idx: 9, kw: ['kbat', 'menganalisis', 'menilai', 'mencipta', 'c4', 'c5', 'c6'], label: 'Elemen KBAT' },
      { idx: 10, kw: ['kognitif', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6'], label: 'Domain kognitif' },
      { idx: 11, kw: ['psikomotor', 'afektif', 'insaniah', 'vbe', 'esd'], label: 'Domain psikomotor/afektif/KI' },
      { idx: 12, kw: ['sme', 'pakar bidang', 'disemak'], label: 'Semakan Pakar Bidang (SME)' },
      { idx: 13, kw: ['rubrik', 'holistik', 'analitik', 'deskriptor'], label: 'Rubrik pemarkahan & deskriptor' },
    ];
    rules.forEach((r) => {
      const matched = r.kw.some((k) => extractedText.includes(k));
      checklist[r.idx] = matched;
      if (!matched) missingItems.push(r.label);
    });
  } else {
    const rules = [
      { idx: 0, kw: ['taklimat', 'edaran'], label: 'Taklimat kerja kursus kepada pelajar' },
      { idx: 1, kw: ['sampel', 'penyelarasan', 'pemeriksa'], label: 'Pemilihan sampel & penyelarasan rubrik' },
      { idx: 2, kw: ['rubrik', 'semak'], label: 'Semakan berdasarkan rubrik' },
      { idx: 3, kw: ['komen', 'ulasan', 'maklum balas'], label: 'Komen/ulasan pada hasil tugasan' },
      { idx: 4, kw: ['penyelarasan', 'bpmpb'], label: 'Borang penyelarasan markah' },
      { idx: 5, kw: ['moderasi', 'pen hijau', 'pen ungu'], label: 'Prosedur moderasi markah' },
      { idx: 6, kw: ['lam-pt-04-02', '04-02', 'borang moderasi'], label: 'Borang Moderasi (LAM-PT-04-02)' },
      { idx: 7, kw: ['markah akhir', 'muktamad'], label: 'Penentuan markah akhir' },
      { idx: 8, kw: ['lam-pt-04-01', '04-01', 'borang markah'], label: 'Borang Markah (LAM-PT-04-01)' },
      { idx: 9, kw: ['taburan', 'gred', 'lengkung normal'], label: 'Taburan markah (>= 3 gred, 2 kategori)' },
      { idx: 10, kw: ['lam-pt-04-03', '04-03', 'laporan panel'], label: 'Laporan Panel Pemeriksa (LAM-PT-04-03)' },
      { idx: 11, kw: ['lam-pt-04-04', '04-04', 'gagal', 'amat cemerlang'], label: 'Laporan Kes Gagal/Amat Cemerlang (LAM-PT-04-04)' },
    ];
    rules.forEach((r) => {
      const matched = r.kw.some((k) => extractedText.includes(k));
      checklist[r.idx] = matched;
      if (!matched) missingItems.push(r.label);
    });
  }

  const total = Object.keys(checklist).length;
  const passed = Object.values(checklist).filter(Boolean).length;

  const suggestedStatus = passed === total ? 'Disahkan' : 'Perlu Pemurnian';
  const overallComment =
    passed === total
      ? `Auto-Semak PD: Semua ${total} kriteria ${item.phase} dipatuhi sepenuhnya berdasarkan dokumen dan maklumat yang dikemukakan.`
      : `Auto-Semak PD: ${passed} daripada ${total} kriteria ${item.phase} dikesan dalam bahan. ${missingItems.length} perkara perlu disahkan atau dimurnikan oleh penyelaras/pensyarah.`;

  const improvementSuggestion =
    missingItems.length > 0
      ? `Sila pastikan bukti atau perincian berikut disertakan dengan jelas: ${missingItems.join(', ')}.`
      : 'Tiada penambahbaikan diperlukan. Dokumen memenuhi piawaian Buku Panduan Pentaksiran IPG (2026).';

  res.json({
    checklist,
    suggestedStatus,
    overallComment,
    improvementSuggestion,
    summary: { passed, total, missingItems },
  });
});

app.listen(PORT, () => {
  console.log(`Portal Pemeriksa Dalam (PD) IPG berjalan di http://localhost:${PORT}`);
});
