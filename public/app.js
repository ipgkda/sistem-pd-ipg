const CHECKLIST_PERANCANGAN = [
  '1. Pensyarah menerima arahan yang jelas daripada KJA / PKK.',
  '2. JST disediakan mengikut format yang ditetapkan.',
  '3. Tempoh pelaksanaan kerja kursus sesuai dengan bentuk tugasan dan selaras dengan MK.',
  '4. Jam Pembelajaran Pelajar (JPP) sejajar dengan matriks HPK dalam MK.',
  '5. Hasil Pembelajaran Kursus (HPK) sejajar dengan matriks HPK dalam MK.',
  '6. Objektif tugasan memenuhi HPK yang ditetapkan dalam MK.',
  '7. Wajaran markah tugasan mengikut wajaran dalam MK.',
  '8. Aspek / kriteria penilaian dinyatakan dengan jelas.',
  '9. Tugasan mempunyai Rangsangan, Soalan, Arahan Pentadbiran & elemen KPPB.',
  '10. Tugasan mencapai Kemahiran Berfikir Aras Tinggi (KBAT) seperti dalam HPK.',
  '11. Domain kognitif dalam HPK diuji dalam tugasan.',
  '12. Domain psikomotor / afektif / kemahiran insaniah (jika berkenaan) diuji.',
  '13. Soalan tugasan telah disemak oleh Pakar Bidang (SME) / Penyelaras Kursus.',
  '14. Rubrik pemarkahan (holistik/analitik) selari dengan JST dan tugasan serta mempunyai deskriptor jelas.'
];

const CHECKLIST_MODERASI = [
  '1. Pelajar menerima taklimat kerja kursus daripada pensyarah.',
  '2. Pemilihan sampel dan penyelarasan rubrik pemarkahan dilaksanakan (jika >= 2 pemeriksa).',
  '3. Tugasan disemak oleh pensyarah berdasarkan rubrik pemarkahan.',
  '4. Pemeriksa memberi komen/ulasan dalam hasil tugasan pelajar.',
  '5. Borang penyelarasan markah sebelum pemeriksaan diisi dengan lengkap (jika berkenaan).',
  '6. Pemeriksaan dan proses moderasi markah kerja kursus dijalankan mengikut prosedur.',
  '7. Borang Moderasi (LAM-PT-04-02) diisi oleh panel moderasi dan ditandatangani Ketua Pemeriksa.',
  '8. Penentuan markah akhir dibuat berdasarkan prosedur Buku Panduan Pentaksiran.',
  '9. Borang markah kerja kursus (LAM-PT-04-01) diisi lengkap dan disemak oleh KJA.',
  '10. Taburan markah terdiri daripada sekurang-kurangnya 3 gred merentasi 2 kategori gred dan tidak terlalu terpencong.',
  '11. Laporan Panel Pemeriksa Kerja Kursus (LAM-PT-04-03) disediakan dengan lengkap.',
  '12. Laporan Kes Gagal / Amat Cemerlang (LAM-PT-04-04) disediakan (jika ada).'
];

let allSubmissions = [];

function renderLecturerChecklist() {
  const phase = document.getElementById('phaseSelect')?.value || 'Fasa Perancangan';
  const items = phase === 'Fasa Perancangan' ? CHECKLIST_PERANCANGAN : CHECKLIST_MODERASI;
  const container = document.getElementById('lecturerChecklistPreview');
  if (!container) return;

  container.innerHTML = items
    .map(
      (label) => `
      <label class="flex items-start gap-1.5 cursor-pointer">
        <input type="checkbox" class="mt-0.5 rounded border-slate-300 text-blue-600" />
        <span>${label}</span>
      </label>
    `
    )
    .join('');
}

function getSubmissionFiles(item) {
  if (item.files && item.files.length > 0) return item.files;
  if (item.fileUrl) return [{ fileName: item.fileName || 'Dokumen', fileUrl: item.fileUrl }];
  return [];
}

function switchTab(tab) {
  const secL = document.getElementById('sectionLecturer');
  const secP = document.getElementById('sectionPD');
  const tabL = document.getElementById('tabLecturer');
  const tabP = document.getElementById('tabPD');

  if (tab === 'lecturer') {
    secL.classList.remove('hidden');
    secP.classList.add('hidden');
    tabL.className = 'px-4 py-2 rounded-lg text-sm font-medium bg-white text-blue-900 shadow';
    tabP.className = 'px-4 py-2 rounded-lg text-sm font-medium bg-blue-800 text-blue-100 hover:bg-blue-700';
  } else {
    secL.classList.add('hidden');
    secP.classList.remove('hidden');
    tabP.className = 'px-4 py-2 rounded-lg text-sm font-medium bg-white text-blue-900 shadow';
    tabL.className = 'px-4 py-2 rounded-lg text-sm font-medium bg-blue-800 text-blue-100 hover:bg-blue-700';
  }
  renderLecturerChecklist();
loadSubmissions();
}

function statusBadge(status) {
  if (status === 'Disahkan') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  if (status === 'Perlu Pemurnian') return 'bg-amber-100 text-amber-800 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

async function loadSubmissions() {
  const search = document.getElementById('lecturerSearch')?.value || '';
  const phase = document.getElementById('filterPhase')?.value || 'Semua';
  const status = document.getElementById('filterStatus')?.value || 'Semua';

  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (phase !== 'Semua') params.set('phase', phase);
  if (status !== 'Semua') params.set('status', status);

  const res = await fetch(`/api/submissions?${params.toString()}`);
  allSubmissions = await res.json();

  renderLecturerList();
  renderPDList();
}

function renderLecturerList() {
  const container = document.getElementById('lecturerList');
  if (!allSubmissions.length) {
    container.innerHTML = '<p class="text-slate-500 italic">Tiada rekod penghantaran ditemui.</p>';
    return;
  }

  container.innerHTML = allSubmissions
    .map(
      (item) => `
      <div class="border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-mono text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded">${item.id}</span>
            <span class="font-semibold text-slate-900">${item.courseCode} - ${item.courseName}</span>
            <span class="text-xs px-2 py-0.5 rounded border ${statusBadge(item.status)}">${item.status}</span>
          </div>
          <p class="text-xs text-slate-600 mt-1">
            Oleh: <strong>${item.lecturerName}</strong> (${item.program}) • ${item.phase} • ${new Date(item.submittedAt).toLocaleString('ms-MY')}
          </p>
          ${item.overallComment ? `<p class="text-xs text-slate-700 mt-1 bg-white p-2 rounded border"><strong>Ulasan PD:</strong> ${item.overallComment}</p>` : ''}
        </div>
        <div class="flex items-center gap-2 flex-wrap shrink-0">
          ${getSubmissionFiles(item).map((f) => `<a href="${f.fileUrl}" target="_blank" class="text-xs bg-white border border-slate-300 hover:bg-slate-100 px-3 py-1.5 rounded-lg">${f.fileName}</a>`).join('')}
          ${item.materialLink ? `<a href="${item.materialLink}" target="_blank" class="text-xs bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 px-3 py-1.5 rounded-lg">Buka Pautan</a>` : ''}
        </div>
      </div>
    `
    )
    .join('');
}

function renderPDList() {
  const container = document.getElementById('pdList');
  if (!allSubmissions.length) {
    container.innerHTML = '<p class="text-slate-500 italic">Tiada dokumen untuk disemak.</p>';
    return;
  }

  container.innerHTML = allSubmissions
    .map(
      (item) => `
      <div class="border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-mono text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded">${item.id}</span>
            <span class="font-semibold text-slate-900">${item.courseCode} - ${item.courseName}</span>
            <span class="text-xs px-2 py-0.5 rounded border ${statusBadge(item.status)}">${item.status}</span>
          </div>
          <p class="text-xs text-slate-600 mt-1">
            Pensyarah: <strong>${item.lecturerName}</strong> • ${item.department || '-'} • ${item.program} • <strong>${item.phase}</strong>
          </p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button onclick="openVerifyModal('${item.id}')" class="text-xs bg-blue-700 hover:bg-blue-800 text-white px-3.5 py-2 rounded-lg font-medium">
            Semak &amp; Verifikasi
          </button>
        </div>
      </div>
    `
    )
    .join('');
}

function openVerifyModal(id) {
  const item = allSubmissions.find((x) => x.id === id);
  if (!item) return;

  document.getElementById('verifyId').value = item.id;
  document.getElementById('modalTitle').textContent = `${item.courseCode} - ${item.courseName}`;
  document.getElementById('modalSubtitle').textContent = `${item.id} • ${item.lecturerName} (${item.program}) • ${item.phase}`;

  const matDiv = document.getElementById('modalMaterials');
  const files = getSubmissionFiles(item);
  matDiv.innerHTML = `
    <div><strong>Catatan Pensyarah:</strong> ${item.notes || 'Tiada'}</div>
    <div class="flex flex-wrap gap-3 pt-1">
      ${files.map((f) => `<a href="${f.fileUrl}" target="_blank" class="text-blue-700 underline font-medium">Fail: ${f.fileName}</a>`).join('')}
      ${item.materialLink ? `<a href="${item.materialLink}" target="_blank" class="text-blue-700 underline font-medium">Pautan Bahan Luar</a>` : ''}
    </div>
  `;

  const items = item.phase === 'Fasa Perancangan' ? CHECKLIST_PERANCANGAN : CHECKLIST_MODERASI;
  const checklistDiv = document.getElementById('checklistContainer');
  checklistDiv.innerHTML = items
    .map((label, idx) => {
      const checked = item.checklist && item.checklist[idx] ? 'checked' : '';
      return `
        <label class="flex items-start gap-2 cursor-pointer">
          <input type="checkbox" data-idx="${idx}" ${checked} class="mt-1 rounded border-slate-300 text-blue-600" />
          <span>${label}</span>
        </label>
      `;
    })
    .join('');

  document.getElementById('verifyStatus').value = item.status;
  document.getElementById('verifiedBy').value = item.verifiedBy || '';
  document.getElementById('overallComment').value = item.overallComment || '';
  document.getElementById('improvementSuggestion').value = item.improvementSuggestion || '';
  document.getElementById('autoCheckInfo').classList.add('hidden');

  const modal = document.getElementById('verifyModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

async function runAutoCheck() {
  const id = document.getElementById('verifyId').value;
  const btn = document.getElementById('btnAutoCheck');
  const info = document.getElementById('autoCheckInfo');

  btn.disabled = true;
  btn.textContent = 'Menyemak...';

  try {
    const res = await fetch(`/api/submissions/${id}/auto-check`, { method: 'POST' });
    const data = await res.json();

    if (!res.ok) {
      info.textContent = data.error || 'Ralat semasa auto-semak.';
      info.className = 'text-xs text-red-600 mb-2';
      info.classList.remove('hidden');
      return;
    }

    const checkboxes = document.querySelectorAll('#checklistContainer input[type="checkbox"]');
    checkboxes.forEach((cb) => {
      const idx = cb.dataset.idx;
      cb.checked = Boolean(data.checklist[idx]);
    });

    document.getElementById('verifyStatus').value = data.suggestedStatus;
    document.getElementById('overallComment').value = data.overallComment;
    document.getElementById('improvementSuggestion').value = data.improvementSuggestion;

    info.textContent = `Auto-Semak selesai: ${data.summary.passed}/${data.summary.total} kriteria dipatuhi secara automatik. Sila semak dan klik Simpan Verifikasi.`;
    info.className = 'text-xs text-indigo-700 font-medium mb-2';
    info.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Auto-Semak Checklist & Jana Cadangan';
  }
}

function closeVerifyModal() {
  const modal = document.getElementById('verifyModal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

document.getElementById('submissionForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const msg = document.getElementById('formMessage');
  msg.textContent = 'Menghantar...';
  msg.className = 'text-sm font-medium text-blue-700';

  const formData = new FormData(form);
  const folderFiles = document.getElementById('folderInput')?.files || [];
  for (const f of folderFiles) {
    formData.append('documents', f);
  }
  const res = await fetch('/api/submissions', {
    method: 'POST',
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    msg.textContent = data.error || 'Ralat semasa menghantar.';
    msg.className = 'text-sm font-medium text-red-600';
    return;
  }

  msg.textContent = `Berjaya dihantar! ID Rujukan: ${data.id}`;
  msg.className = 'text-sm font-medium text-emerald-700';
  form.reset();
  renderLecturerChecklist();
loadSubmissions();
});

document.getElementById('verifyForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('verifyId').value;
  const checkboxes = document.querySelectorAll('#checklistContainer input[type="checkbox"]');
  const checklist = {};
  checkboxes.forEach((cb) => {
    checklist[cb.dataset.idx] = cb.checked;
  });

  const payload = {
    status: document.getElementById('verifyStatus').value,
    verifiedBy: document.getElementById('verifiedBy').value,
    overallComment: document.getElementById('overallComment').value,
    improvementSuggestion: document.getElementById('improvementSuggestion').value,
    checklist,
  };

  await fetch(`/api/submissions/${id}/verify`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  closeVerifyModal();
  renderLecturerChecklist();
loadSubmissions();
});

renderLecturerChecklist();
loadSubmissions();
