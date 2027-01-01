const { createClient } = window.supabase || {};
let sb = null, user = null, profile = null, current = 'home', rows = [], editingId = null;

const modules = {
  schools: {
    title: 'Sekolah Binaan',
    icon: '🏫',
    fields: [
      ['name', 'Nama Sekolah', 'text', 1],
      ['npsn', 'NPSN', 'text'],
      ['principal', 'Kepala Sekolah', 'text'],
      ['address', 'Alamat', 'text'],
      ['district', 'Kecamatan', 'text'],
      ['status', 'Status', 'select', ['Aktif', 'Nonaktif']]
    ]
  },
  ptk: {
    title: 'Data PTK',
    icon: '👩‍🏫',
    fields: [
      ['name', 'Nama PTK', 'text', 1],
      ['school', 'Sekolah', 'text', 1],
      ['nip', 'NIP/NUPTK', 'text'],
      ['position', 'Jabatan', 'select', ['Kepala Sekolah', 'Guru Kelas', 'Guru Mata Pelajaran', 'Guru PJOK', 'Guru PAI', 'Tenaga Administrasi', 'Operator', 'Lainnya']],
      ['education', 'Pendidikan', 'text'],
      ['employment', 'Status Kepegawaian', 'select', ['PNS', 'PPPK', 'GTY', 'Honorer', 'Lainnya']]
    ]
  },
  programs: {
    title: 'Program Pengawasan',
    icon: '🗂️',
    fields: [
      ['name', 'Nama Program', 'text', 1],
      ['period', 'Periode', 'select', ['Tahunan', 'Semester 1', 'Semester 2', 'Bulanan']],
      ['year', 'Tahun Pelajaran', 'text'],
      ['objective', 'Tujuan', 'textarea'],
      ['target', 'Sasaran', 'text'],
      ['indicator', 'Indikator Keberhasilan', 'textarea'],
      ['schedule', 'Jadwal', 'text']
    ]
  },
  supervisions: {
    title: 'Supervisi Akademik/Manajerial',
    icon: '📝',
    fields: [
      ['school', 'Sekolah', 'text', 1],
      ['type', 'Jenis', 'select', ['Akademik', 'Manajerial', 'Evaluasi Pendidikan']],
      ['date', 'Tanggal', 'date'],
      ['focus', 'Fokus Supervisi', 'text'],
      ['finding', 'Temuan/Hasil', 'textarea'],
      ['strength', 'Praktik Baik', 'textarea'],
      ['recommendation', 'Rekomendasi', 'textarea'],
      ['status', 'Status', 'select', ['Terjadwal', 'Selesai', 'Perlu Tindak Lanjut']]
    ]
  },
  rtl: {
    title: 'Rencana Tindak Lanjut',
    icon: '🎯',
    fields: [
      ['school', 'Sekolah', 'text', 1],
      ['problem', 'Masalah/Temuan', 'textarea', 1],
      ['action', 'Rencana Aksi', 'textarea', 1],
      ['indicator', 'Indikator Keberhasilan', 'textarea'],
      ['person', 'Penanggung Jawab', 'text'],
      ['target', 'Target Waktu', 'date'],
      ['status', 'Status', 'select', ['Belum Dimulai', 'Dalam Proses', 'Selesai', 'Perlu Evaluasi']]
    ]
  },
  coaching: {
    title: 'Pembinaan',
    icon: '🤝',
    fields: [
      ['school', 'Sekolah', 'text', 1],
      ['person', 'Nama Sasaran', 'text', 1],
      ['role', 'Jabatan', 'text'],
      ['date', 'Tanggal', 'date'],
      ['topic', 'Topik', 'text'],
      ['method', 'Metode', 'select', ['Diskusi', 'Pendampingan', 'Workshop', 'Coaching', 'Inkuiri Kolaboratif']],
      ['result', 'Hasil Pembinaan', 'textarea'],
      ['followup', 'Kesepakatan RTL', 'textarea']
    ]
  },
  agenda: {
    title: 'Agenda Kerja',
    icon: '📅',
    fields: [
      ['name', 'Nama Kegiatan', 'text', 1],
      ['date', 'Tanggal', 'date'],
      ['time', 'Waktu', 'text'],
      ['place', 'Lokasi', 'text'],
      ['school', 'Sekolah terkait', 'text'],
      ['notes', 'Catatan', 'textarea']
    ]
  },
  documents: {
    title: 'Arsip Dokumen',
    icon: '📁',
    fields: [
      ['name', 'Nama Dokumen', 'text', 1],
      ['category', 'Kategori', 'select', ['Program Pengawasan', 'Instrumen', 'Laporan', 'Surat Tugas', 'Bukti Dukung', 'Lainnya']],
      ['date', 'Tanggal', 'date'],
      ['location', 'URL/Lokasi File', 'text'],
      ['notes', 'Keterangan', 'textarea']
    ]
  }
};

function notify(t) {
  const x = document.getElementById('toast');
  x.textContent = t;
  x.classList.add('show');
  setTimeout(() => x.classList.remove('show'), 3500);
}

function readyConfig() {
  const c = window.SIPANDA_CONFIG || {};
  if (!c.SUPABASE_URL || c.SUPABASE_URL.includes('ISI_') || !c.SUPABASE_PUBLISHABLE_KEY || c.SUPABASE_PUBLISHABLE_KEY.includes('ISI_')) {
    document.getElementById('authMsg').textContent = 'Konfigurasi belum diisi. Buka config.js lalu masukkan Project URL dan Publishable Key dari Supabase.';
    document.getElementById('authMsg').classList.remove('hide');
    return false;
  }
  sb = createClient(c.SUPABASE_URL, c.SUPABASE_PUBLISHABLE_KEY);
  return true;
}

function showAuth(which) {
  document.getElementById('loginForm').classList.toggle('hide', which !== 'login');
  document.getElementById('registerForm').classList.toggle('hide', which !== 'register');
  document.getElementById('tabLogin').classList.toggle('active', which === 'login');
  document.getElementById('tabRegister').classList.toggle('active', which === 'register');
  document.getElementById('authMsg').classList.add('hide');
}

async function register(e) {
  e.preventDefault();
  if (!sb) return;
  const email = val('regEmail'), password = val('regPassword');
  const { error } = await sb.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: val('regName'),
        nip: val('regNip'),
        phone: val('regPhone'),
        region: val('regRegion'),
        institution: val('regInstitution'),
        position: val('regPosition')
      }
    }
  });
  if (error) {
    message(error.message);
    return;
  }
  e.target.reset();
  showAuth('login');
  message('Pendaftaran terkirim. Periksa email untuk konfirmasi jika diminta. Setelah itu akun tetap menunggu persetujuan Super Admin.');
}

async function login(e) {
  e.preventDefault();
  if (!sb) return;
  const { data, error } = await sb.auth.signInWithPassword({
    email: val('loginEmail'),
    password: val('loginPassword')
  });
  if (error) {
    message(error.message);
    return;
  }
  await routeUser(data.user);
}

async function routeUser(u) {
  user = u;
  const { data, error } = await sb.from('profiles').select('*').eq('id', u.id).single();
  if (error || !data) {
    await sb.auth.signOut();
    message('Profil akun belum tersedia. Hubungi pengelola aplikasi.');
    return;
  }
  profile = data;
  document.getElementById('auth').classList.add('hide');
  if (profile.status !== 'approved') {
    document.getElementById('statusScreen').classList.remove('hide');
    document.getElementById('statusTitle').textContent =
      profile.status === 'pending'
        ? 'Pendaftaran Menunggu Verifikasi'
        : profile.status === 'rejected'
          ? 'Pendaftaran Belum Disetujui'
          : 'Akun Dinonaktifkan';
    document.getElementById('statusText').textContent =
      profile.status === 'pending'
        ? 'Akun Anda sudah terdaftar dan sedang diperiksa oleh Super Admin. Silakan masuk kembali setelah mendapat persetujuan.'
        : profile.status === 'rejected'
          ? 'Alasan: ' + (profile.rejection_reason || 'Silakan hubungi Super Admin untuk informasi lebih lanjut.')
          : 'Akses akun Anda sedang dinonaktifkan. Hubungi Super Admin.';
    return;
  }
  document.getElementById('statusScreen').classList.add('hide');
  document.getElementById('app').classList.remove('hide');
  document.getElementById('welcomeName').textContent = profile.full_name || u.email;
  document.getElementById('roleBadge').textContent = profile.role === 'super_admin' ? 'SUPER ADMIN' : 'PENGAWAS';
  buildNav();
  await page('home');
}

async function logout() {
  if (sb) await sb.auth.signOut();
  user = null;
  profile = null;
  document.getElementById('app').classList.add('hide');
  document.getElementById('statusScreen').classList.add('hide');
  document.getElementById('auth').classList.remove('hide');
  showAuth('login');
}

function message(t) {
  const x = document.getElementById('authMsg');
  x.textContent = t;
  x.classList.remove('hide');
}

function val(id) {
  return document.getElementById(id).value.trim();
}

async function resetPassword() {
  if (!sb) return;
  const email = val('loginEmail');
  if (!email) {
    message('Masukkan email terlebih dahulu.');
    return;
  }
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: location.origin + location.pathname
  });
  message(error ? error.message : 'Instruksi reset password dikirim jika email terdaftar.');
}

function buildNav() {
  const items = [
    ['home', '⌂', 'Beranda'],
    ['schools', '🏫', 'Sekolah'],
    ['ptk', '👩‍🏫', 'PTK'],
    ['programs', '🗂️', 'Program'],
    ['supervisions', '📝', 'Supervisi'],
    ['rtl', '🎯', 'RTL'],
    ['coaching', '🤝', 'Pembinaan'],
    ['agenda', '📅', 'Agenda'],
    ['documents', '📁', 'Dokumen'],
    ['reports', '📊', 'Laporan']
  ];
  if (profile.role === 'super_admin') items.push(['admin', '🛡️', 'Verifikasi']);
  document.getElementById('nav').innerHTML = items
    .map(i => `<button class="nav" data-page="${i[0]}" onclick="page('${i[0]}')"><span>${i[1]}</span>${i[2]}</button>`)
    .join('');
}

async function page(p) {
  current = p;
  document.querySelectorAll('.nav').forEach(n => n.classList.toggle('active', n.dataset.page === p));
  const names = { home: 'Dashboard', admin: 'Verifikasi Akun', reports: 'Laporan' };
  document.getElementById('pageTitle').textContent = names[p] || modules[p]?.title || p;
  document.getElementById('headline').textContent = document.getElementById('pageTitle').textContent;
  document.getElementById('pageActions').innerHTML = modules[p]
    ? `<button class="btn primary" onclick="openRecord('${p}')">＋ Tambah Data</button>`
    : '';
  await renderPage();
}

async function getRecords(module) {
  let q = sb.from('records').select('*').eq('module', module).order('created_at', { ascending: false });
  if (profile.role !== 'super_admin') q = q.eq('owner_id', user.id);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

async function renderPage() {
  const el = document.getElementById('pageContent');
  try {
    if (current === 'home') {
      const counts = {};
      for (const k of Object.keys(modules)) {
        const { count, error } = await sb.from('records').select('*', { count: 'exact', head: true }).eq('module', k);
        if (error) throw error;
        counts[k] = count || 0;
      }
      document.getElementById('quickStats').innerHTML =
        `<div class="stats">
          <div class="stat"><b>${counts.schools}</b><small>Sekolah binaan</small></div>
          <div class="stat"><b>${counts.supervisions}</b><small>Supervisi</small></div>
          <div class="stat"><b>${counts.rtl}</b><small>RTL</small></div>
          <div class="stat"><b>${counts.ptk}</b><small>Data PTK</small></div>
        </div>`;
      const adminTile = profile.role === 'super_admin'
        ? `<button class="tile" onclick="page('admin')"><i>🛡️</i><b>Verifikasi Akun</b></button>`
        : '';
      const adminNotice = profile.role === 'super_admin'
        ? `<div class="notice" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span>Anda memiliki akses pengelolaan seluruh akun dan data pengawas.</span><button class="btn primary mini" onclick="page('admin')">🛡️ Kelola &amp; Setujui Akun</button></div>`
        : `<div class="notice">Anda hanya dapat mengakses data administrasi milik akun Anda.</div>`;
      el.innerHTML =
        `<section class="panel">
          <h3>Selamat datang, ${esc(profile.full_name || 'Pengawas')}!</h3>
          <p class="muted">Seluruh data disimpan di database online dan terikat pada akun pengguna. Gunakan menu untuk mengelola administrasi pengawasan.</p>
          ${adminNotice}
        </section>
        <section class="panel">
          <h3>Menu Administrasi</h3>
          <div class="tiles">${Object.entries(modules).map(([k, m]) => `<button class="tile" onclick="page('${k}')"><i>${m.icon}</i><b>${m.title}</b></button>`).join('')}${adminTile}</div>
        </section>`;
      return;
    }

    if (current === 'admin') {
      if (profile.role !== 'super_admin') throw Error('Akses ditolak.');
      const { data, error } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      const pending = data.filter(x => x.status === 'pending');
      el.innerHTML =
        `<section class="panel">
          <div class="stats">
            <div class="stat"><b>${data.length}</b><small>Total akun</small></div>
            <div class="stat"><b>${pending.length}</b><small>Menunggu</small></div>
            <div class="stat"><b>${data.filter(x => x.status === 'approved').length}</b><small>Disetujui</small></div>
            <div class="stat"><b>${data.filter(x => x.status === 'rejected').length}</b><small>Ditolak</small></div>
          </div>
        </section>
        <section class="panel">
          <h3>Permohonan dan daftar akun</h3>
          <input class="search" id="profileSearch" placeholder="Cari nama, email, wilayah..." oninput="filterProfiles()">
          <div class="tablewrap">
            <table>
              <thead><tr><th>Nama / Email</th><th>NIP</th><th>Wilayah / Instansi</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody id="profileRows">${profileRows(data)}</tbody>
            </table>
          </div>
        </section>`;
      window.allProfiles = data;
      return;
    }

    if (current === 'reports') {
      const c = {};
      for (const k of Object.keys(modules)) {
        const { count, error } = await sb.from('records').select('*', { count: 'exact', head: true }).eq('module', k);
        if (error) throw error;
        c[k] = count || 0;
      }
      el.innerHTML =
        `<section class="panel">
          <h3>Rekapitulasi Administrasi</h3>
          <div class="stats">${Object.entries(modules).map(([k, m]) => `<div class="stat"><b>${c[k]}</b><small>${m.title}</small></div>`).join('')}</div>
          <p class="muted">Cetak laporan ringkasan menggunakan fitur cetak browser.</p>
          <button class="btn primary" onclick="window.print()">Cetak / Simpan PDF</button>
        </section>`;
      return;
    }

    if (modules[current]) {
      rows = await getRecords(current);
      const m = modules[current];
      el.innerHTML =
        `<section class="panel">
          <h3>${m.title}</h3>
          <input class="search" id="recordSearch" placeholder="Cari data..." oninput="filterRecords()">
          <div class="tablewrap">
            <table>
              <thead><tr>${m.fields.slice(0, 4).map(f => `<th>${f[1]}</th>`).join('')}<th>Aksi</th></tr></thead>
              <tbody id="recordRows">${recordRows(rows, m)}</tbody>
            </table>
          </div>
          <p class="tiny muted">${rows.length} data ditemukan. Penyimpanan tersinkron secara online.</p>
        </section>`;
      return;
    }
  } catch (err) {
    el.innerHTML =
      `<section class="panel">
        <b>Belum dapat memuat data.</b>
        <p class="muted">${esc(err.message || String(err))}</p>
        <p class="tiny">Periksa apakah schema.sql sudah dijalankan di Supabase dan konfigurasi config.js benar.</p>
      </section>`;
  }
}

function profileRows(a) {
  return a.map(p =>
    `<tr>
      <td><b>${esc(p.full_name)}</b><br><small>${esc(p.email)}</small><br><small>${esc(p.phone || '')}</small></td>
      <td>${esc(p.nip || '—')}</td>
      <td>${esc(p.region || '')}<br><small>${esc(p.institution || '')}</small></td>
      <td>${p.role}</td>
      <td><span class="pill ${p.status === 'approved' ? '' : 'warn'}">${p.status}</span></td>
      <td>${p.role === 'super_admin'
        ? '—'
        : p.status === 'pending'
          ? `<button class="btn primary mini" onclick="review('${p.id}','approved')">Setujui</button> <button class="btn danger mini" onclick="review('${p.id}','rejected')">Tolak</button>`
          : `<button class="btn secondary mini" onclick="review('${p.id}','${p.status === 'approved' ? 'suspended' : 'approved'}')">${p.status === 'approved' ? 'Nonaktifkan' : 'Aktifkan'}</button>`
      }</td>
    </tr>`
  ).join('') || '<tr><td colspan="6">Belum ada pendaftar.</td></tr>';
}

function filterProfiles() {
  const q = val('profileSearch').toLowerCase();
  document.getElementById('profileRows').innerHTML = profileRows(
    window.allProfiles.filter(p => [p.full_name, p.email, p.nip, p.region, p.institution, p.status].join(' ').toLowerCase().includes(q))
  );
}

async function review(id, status) {
  let reason = null;
  if (status === 'rejected') {
    reason = prompt('Tuliskan alasan penolakan:');
    if (reason === null) return;
  }
  if (!confirm('Konfirmasi perubahan status akun?')) return;
  const { error } = await sb.from('profiles').update({
    status,
    rejection_reason: reason,
    reviewed_by: user.id,
    reviewed_at: new Date().toISOString()
  }).eq('id', id);
  if (error) {
    notify(error.message);
    return;
  }
  await sb.from('audit_logs').insert({
    actor_id: user.id,
    action: 'account_' + status,
    target_user_id: id,
    details: { reason }
  });
  notify('Status akun berhasil diperbarui.');
  await renderPage();
}

function recordRows(a, m) {
  return a.map(r =>
    `<tr>${m.fields.slice(0, 4).map(f => `<td>${esc((r.payload || {})[f[0]] || '—')}</td>`).join('')}
      <td>
        <button class="btn secondary mini" onclick="openRecord('${current}','${r.id}')">Edit</button>
        <button class="btn danger mini" onclick="deleteRecord('${r.id}')">Hapus</button>
      </td>
    </tr>`
  ).join('') || '<tr><td colspan="6" class="empty">Belum ada data.</td></tr>';
}

function filterRecords() {
  const q = val('recordSearch').toLowerCase();
  const m = modules[current];
  document.getElementById('recordRows').innerHTML = recordRows(
    rows.filter(r => JSON.stringify(r.payload).toLowerCase().includes(q)),
    m
  );
}

function openRecord(mod, id = null) {
  current = mod;
  editingId = id;
  const m = modules[mod];
  const r = id ? rows.find(x => x.id === id) : null;
  const p = r?.payload || {};
  document.getElementById('modalTitle').textContent = (id ? 'Edit ' : 'Tambah ') + m.title;
  document.getElementById('recordFields').innerHTML = m.fields.map(f => {
    const v = esc(p[f[0]] || '');
    if (f[2] === 'select') {
      return `<label>${f[1]}<select name="${f[0]}">${f[3].map(o => `<option ${p[f[0]] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
    }
    if (f[2] === 'textarea') {
      return `<label class="full">${f[1]}<textarea name="${f[0]}">${v}</textarea></label>`;
    }
    return `<label>${f[1]}<input name="${f[0]}" type="${f[2]}" value="${v}" ${f[3] ? 'required' : ''}></label>`;
  }).join('');
  document.getElementById('modal').classList.remove('hide');
}

async function saveRecord(e) {
  e.preventDefault();
  const payload = {};
  modules[current].fields.forEach(f => payload[f[0]] = e.target.elements[f[0]].value);
  const title = payload.name || payload.school || payload.person || payload.topic || 'Data SIPANDA';
  const query = editingId
    ? sb.from('records').update({ title, payload, updated_at: new Date().toISOString() }).eq('id', editingId)
    : sb.from('records').insert({ owner_id: user.id, module: current, title, payload });
  const { error } = await query;
  if (error) {
    notify(error.message);
    return;
  }
  closeModal();
  notify('Data berhasil disimpan online.');
  await renderPage();
}

async function deleteRecord(id) {
  if (!confirm('Hapus data ini?')) return;
  const { error } = await sb.from('records').delete().eq('id', id);
  if (error) {
    notify(error.message);
    return;
  }
  notify('Data dihapus.');
  await renderPage();
}

function closeModal() {
  document.getElementById('modal').classList.add('hide');
  editingId = null;
}

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

async function loadCurrent() {
  await renderPage();
  notify('Data diperbarui.');
}

(async () => {
  if (!readyConfig()) return;
  const { data: { session } } = await sb.auth.getSession();
  if (session) await routeUser(session.user);
  sb.auth.onAuthStateChange((_event, session) => {
    if (!session) {
      document.getElementById('app').classList.add('hide');
      document.getElementById('statusScreen').classList.add('hide');
      document.getElementById('auth').classList.remove('hide');
    }
  });
})();
