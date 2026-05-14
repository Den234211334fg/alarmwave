/**
 * AlarmWave — Auth & Profile
 * Architecture: MVC
 * Lab work #2, Web Design
 */

'use strict';

// ─────────────────────────────────────────────
// MODEL
// ─────────────────────────────────────────────

const UserModel = {
  USERS_KEY:   'alarmwave_users',
  SESSION_KEY: 'alarmwave_session',

  getUsers() { return JSON.parse(localStorage.getItem(this.USERS_KEY) || '[]'); },
  saveUsers(u) { localStorage.setItem(this.USERS_KEY, JSON.stringify(u)); },

  getSession() {
    const raw = localStorage.getItem(this.SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  setSession(user) { localStorage.setItem(this.SESSION_KEY, JSON.stringify(user)); },
  clearSession()   { localStorage.removeItem(this.SESSION_KEY); },

  register(data) {
    const users = this.getUsers();
    if (users.find(u => u.email === data.email.trim().toLowerCase())) {
      return { ok: false, error: 'Користувач з таким email вже існує.' };
    }
    const user = {
      id:       Date.now(),
      name:     data.name.trim(),
      email:    data.email.trim().toLowerCase(),
      gender:   data.gender,
      birth:    data.birth,
      password: data.password,
    };
    users.push(user);
    this.saveUsers(users);
    return { ok: true, user };
  },

  login(email, password) {
    const user = this.getUsers().find(
      u => u.email === email.trim().toLowerCase() && u.password === password
    );
    if (!user) return { ok: false, error: 'Невірний email або пароль.' };
    return { ok: true, user };
  },

  /** Update current user's profile fields and refresh session */
  updateProfile(data) {
    const session = this.getSession();
    if (!session) return { ok: false };

    const users = this.getUsers().map(u =>
      u.id === session.id ? { ...u, ...data } : u
    );
    this.saveUsers(users);

    const updated = { ...session, ...data };
    this.setSession(updated);
    return { ok: true, user: updated };
  },

  /** Count this user's alarms from localStorage */
  getAlarmStats(userId) {
    const raw = localStorage.getItem(`alarmwave_alarms_${userId}`);
    const alarms = raw ? JSON.parse(raw) : [];
    return {
      total:    alarms.length,
      active:   alarms.filter(a => a.active).length,
      inactive: alarms.filter(a => !a.active).length,
    };
  },
};


// ─────────────────────────────────────────────
// VIEW (shared)
// ─────────────────────────────────────────────

const AuthView = {
  MONTHS: ['','січня','лютого','березня','квітня','травня','червня',
           'липня','серпня','вересня','жовтня','листопада','грудня'],
  GENDER: { male: 'Чоловіча', female: 'Жіноча', other: 'Інше' },

  showAlert(containerId, message, type = 'danger') {
    const c = document.getElementById(containerId);
    if (!c) return;
    c.innerHTML = `
      <div class="alert alert-${type} alert-dismissible fade show" role="alert">
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
      </div>`;
  },

  showError(inputId, message) {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.classList.add('is-invalid');
    const parent = el.closest('.input-group') || el.parentElement;
    let fb = parent.querySelector('.invalid-feedback');
    if (!fb) { fb = document.createElement('div'); fb.className = 'invalid-feedback'; parent.appendChild(fb); }
    fb.textContent = message;
  },

  clearErrors(...ids) { ids.forEach(id => document.getElementById(id)?.classList.remove('is-invalid')); },

  /** Fill all profile elements from a user object */
  fillProfile(user, stats) {
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || '—'; };

    set('profileNameHeader',  user.name);
    set('profileEmailHeader', user.email);
    set('profileName',        user.name);
    set('profileEmail',       user.email);
    set('profileGender',      this.GENDER[user.gender] || '—');
    set('profileBirth',       this._formatDate(user.birth));

    // Stats boxes
    set('statTotal',    stats.total);
    set('statActive',   stats.active);
    set('statInactive', stats.inactive);

    // Badges in header
    const badgeTotal = document.getElementById('statBadgeTotal');
    if (badgeTotal) badgeTotal.innerHTML = `<i class="bi bi-alarm me-1"></i>${stats.total} будильник${this._plural(stats.total)}`;
    const badgeActive = document.getElementById('statBadgeActive');
    if (badgeActive) badgeActive.innerHTML = `<i class="bi bi-check-circle me-1"></i>${stats.active} активних`;
  },

  _formatDate(iso) {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-');
    return `${Number(d)} ${this.MONTHS[Number(m)]} ${y}`;
  },

  _plural(n) {
    if (n % 10 === 1 && n % 100 !== 11) return '';
    if ([2,3,4].includes(n % 10) && ![12,13,14].includes(n % 100)) return 'и';
    return 'ів';
  },
};


// ─────────────────────────────────────────────
// CONTROLLERS
// ─────────────────────────────────────────────

const RegisterController = {
  init() {
    const form = document.getElementById('registerForm');
    if (!form) return;
    form.addEventListener('submit', e => { e.preventDefault(); this._onSubmit(); });
  },

  _onSubmit() {
    const name     = document.getElementById('regName').value;
    const email    = document.getElementById('regEmail').value;
    const gender   = document.querySelector('input[name="gender"]:checked')?.value;
    const birth    = document.getElementById('regBirth').value;
    const password = document.getElementById('regPass').value;
    const confirm  = document.getElementById('regPassConfirm').value;

    AuthView.clearErrors('regName','regEmail','regBirth','regPass','regPassConfirm');
    let valid = true;

    if (!name.trim())                               { AuthView.showError('regName',        "Введіть ім'я");           valid = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { AuthView.showError('regEmail',        'Введіть коректний email'); valid = false; }
    if (!birth)                                     { AuthView.showError('regBirth',        'Оберіть дату народження'); valid = false; }
    if (password.length < 8)                        { AuthView.showError('regPass',          'Мінімум 8 символів');      valid = false; }
    if (password !== confirm)                       { AuthView.showError('regPassConfirm',  'Паролі не співпадають');    valid = false; }
    if (!valid) return;

    const result = UserModel.register({ name, email, gender: gender || 'other', birth, password });
    if (!result.ok) { AuthView.showAlert('formAlert', result.error); return; }

    UserModel.setSession(result.user);
    AuthView.showAlert('formAlert', 'Реєстрація успішна! Перенаправлення...', 'success');
    setTimeout(() => { window.location.href = 'index.html'; }, 1200);
  },
};


const LoginController = {
  init() {
    const form = document.getElementById('loginForm');
    if (!form) return;
    form.addEventListener('submit', e => { e.preventDefault(); this._onSubmit(); });
  },

  _onSubmit() {
    const email    = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPass').value;

    AuthView.clearErrors('loginEmail','loginPass');
    let valid = true;
    if (!email)    { AuthView.showError('loginEmail', 'Введіть email');  valid = false; }
    if (!password) { AuthView.showError('loginPass',  'Введіть пароль'); valid = false; }
    if (!valid) return;

    const result = UserModel.login(email, password);
    if (!result.ok) { AuthView.showAlert('formAlert', result.error); return; }

    UserModel.setSession(result.user);
    AuthView.showAlert('formAlert', 'Вхід успішний! Перенаправлення...', 'success');
    setTimeout(() => { window.location.href = 'index.html'; }, 1000);
  },
};


const ProfileController = {
  _user: null,
  _modal: null,

  init() {
    const user = UserModel.getSession();

    if (!user) {
      document.getElementById('guestSection').style.display   = 'block';
      document.getElementById('profileSection').style.display = 'none';
      return;
    }

    this._user = user;
    document.getElementById('guestSection').style.display   = 'none';
    document.getElementById('profileSection').style.display = 'block';

    // Fill profile with live data from session + alarm stats
    const stats = UserModel.getAlarmStats(user.id);
    AuthView.fillProfile(user, stats);

    // Logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
      UserModel.clearSession();
      window.location.href = 'login.html';
    });

    // Open edit modal
    document.getElementById('editProfileBtn').addEventListener('click', () => this._openEdit());

    // Save edit
    document.getElementById('saveProfileBtn').addEventListener('click', () => this._saveEdit());
  },

  _openEdit() {
    const u = this._user;
    document.getElementById('editName').value = u.name;
    document.getElementById('editBirth').value = u.birth || '';

    // Set gender radio
    const genderInput = document.querySelector(`input[name="editGender"][value="${u.gender || 'other'}"]`);
    if (genderInput) genderInput.checked = true;

    this._modal = new bootstrap.Modal(document.getElementById('editProfileModal'));
    this._modal.show();
  },

  _saveEdit() {
    const name   = document.getElementById('editName').value.trim();
    const birth  = document.getElementById('editBirth').value;
    const gender = document.querySelector('input[name="editGender"]:checked')?.value || 'other';

    AuthView.clearErrors('editName');
    if (!name) { AuthView.showError('editName', "Введіть ім'я"); return; }

    const result = UserModel.updateProfile({ name, birth, gender });
    if (!result.ok) return;

    this._user = result.user;
    const stats = UserModel.getAlarmStats(this._user.id);
    AuthView.fillProfile(this._user, stats);

    AuthView.showAlert('editProfileAlert', 'Збережено!', 'success');
    setTimeout(() => { this._modal?.hide(); }, 800);
  },
};


// ─────────────────────────────────────────────
// BOOT
// ─────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const page = window.location.pathname.split('/').pop();
  if (page === 'register.html') RegisterController.init();
  if (page === 'login.html')    LoginController.init();
  if (page === 'profile.html')  ProfileController.init();
});
