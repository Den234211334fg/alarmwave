/**
 * AlarmWave — Alarm Page
 * Architecture: MVC (Model-View-Controller)
 * Lab work #2, Web Design
 *
 * Alarms stored per user: key = "alarmwave_alarms_<userId>"
 * Guests see a login prompt instead of the alarm UI.
 */

'use strict';

// ─────────────────────────────────────────────
// MODEL
// ─────────────────────────────────────────────

const AlarmModel = {
  _key() {
    const session = JSON.parse(localStorage.getItem('alarmwave_session') || 'null');
    return session ? `alarmwave_alarms_${session.id}` : null;
  },

  getAll() {
    const key = this._key();
    if (!key) return [];
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  },

  save(alarms) {
    const key = this._key();
    if (key) localStorage.setItem(key, JSON.stringify(alarms));
  },

  add(data) {
    const alarms = this.getAll();
    const alarm = { id: Date.now(), time: data.time, name: data.name.trim() || 'Будильник', days: data.days, active: true, snoozed: false };
    alarms.push(alarm);
    this.save(alarms);
    return alarm;
  },

  remove(id) { this.save(this.getAll().filter(a => a.id !== id)); },

  toggle(id) { this.save(this.getAll().map(a => a.id === id ? { ...a, active: !a.active } : a)); },

  update(id, data) { this.save(this.getAll().map(a => a.id === id ? { ...a, ...data } : a)); },

  getNext() {
    const alarms = this.getAll().filter(a => a.active);
    if (!alarms.length) return null;
    const now = new Date();
    const todayDay = this._dayName(now.getDay());
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const ranked = alarms.map(a => {
      const [h, m] = a.time.split(':').map(Number);
      const aMin = h * 60 + m;
      const hasToday = a.days.length === 0 || a.days.includes(todayDay);
      const until = hasToday && aMin > nowMin ? aMin - nowMin : 24 * 60 - nowMin + aMin;
      return { alarm: a, minutesUntil: until };
    });
    ranked.sort((a, b) => a.minutesUntil - b.minutesUntil);
    return ranked[0];
  },

  checkFiring() {
    const now = new Date();
    if (now.getSeconds() !== 0) return null;
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const time = `${hh}:${mm}`;
    const todayDay = this._dayName(now.getDay());
    return this.getAll().find(a => {
      if (!a.active || a.snoozed || a.time !== time) return false;
      return a.days.length === 0 || a.days.includes(todayDay);
    }) || null;
  },

  _dayName(d) { return ['Нд','Пн','Вт','Ср','Чт','Пт','Сб'][d]; },
};


// ─────────────────────────────────────────────
// VIEW
// ─────────────────────────────────────────────

const AlarmView = {
  DAYS:      ['Пн','Вт','Ср','Чт','Пт','Сб','Нд'],
  MONTHS:    ['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'],
  DAY_NAMES: ['неділя','понеділок','вівторок','середа','четвер',"п'ятниця",'субота'],

  renderGuest() {
    document.getElementById('guestSection').style.display     = 'block';
    document.getElementById('alarmAppSection').style.display  = 'none';
    document.getElementById('alarmNextSection').style.display = 'none';
  },

  renderLoggedIn(userName) {
    document.getElementById('guestSection').style.display     = 'none';
    document.getElementById('alarmAppSection').style.display  = 'block';
    document.getElementById('alarmNextSection').style.display = 'block';
    const greet = document.getElementById('alarmGreeting');
    if (greet) greet.textContent = userName;
  },

  renderList(alarms) {
    const container = document.getElementById('alarmList');
    const countEl   = document.getElementById('alarmCount');
    if (!container) return;
    countEl.textContent = `${alarms.length} будильник${this._plural(alarms.length)}`;
    if (!alarms.length) {
      container.innerHTML = `<div class="text-center py-5 text-muted"><i class="bi bi-alarm fs-1 d-block mb-2"></i>Будильників ще немає. Додайте перший!</div>`;
      return;
    }
    container.innerHTML = alarms.slice().sort((a,b)=>a.time.localeCompare(b.time)).map(a=>this._card(a)).join('');
  },

  _card(a) {
    const daysHtml = a.days.length ? a.days.map(d=>`<span class="aw-day-chip">${d}</span>`).join('') : `<span class="aw-day-chip">Щодня</span>`;
    return `
      <div class="${a.active?'aw-alarm-card mb-3 active-alarm':'aw-alarm-card mb-3'}" data-id="${a.id}">
        <div class="row align-items-center g-2">
          <div class="col-auto"><div class="${a.active?'aw-alarm-time':'aw-alarm-time inactive'}">${a.time}</div></div>
          <div class="col">
            <div class="fw-semibold ${a.active?'':'text-muted'}">${this._esc(a.name)}</div>
            <div class="text-muted small">${daysHtml}</div>
          </div>
          <div class="col-auto d-flex align-items-center gap-2">
            <div class="form-check form-switch mb-0">
              <input class="form-check-input aw-switch js-toggle" type="checkbox" ${a.active?'checked':''} data-id="${a.id}" />
            </div>
            <button class="btn btn-sm aw-btn-icon js-edit" data-id="${a.id}" title="Редагувати"><i class="bi bi-pencil"></i></button>
            <button class="btn btn-sm aw-btn-icon-danger js-delete" data-id="${a.id}" title="Видалити"><i class="bi bi-trash"></i></button>
          </div>
        </div>
      </div>`;
  },

  renderNext(info) {
    const el = document.getElementById('nextAlarmInfo');
    if (!el) return;
    if (!info) { el.textContent = 'Немає активних будильників'; return; }
    const h = Math.floor(info.minutesUntil/60), m = info.minutesUntil%60;
    el.textContent = `${info.alarm.name} — ${info.alarm.time} (${h>0?`через ${h} год ${m} хв`:`через ${m} хв`})`;
  },

  renderClock() {
    const now = new Date();
    const c = document.getElementById('clockDisplay');
    const d = document.getElementById('clockDate');
    if (c) c.textContent = now.toLocaleTimeString('uk-UA');
    if (d) d.textContent = `${this.DAY_NAMES[now.getDay()]}, ${now.getDate()} ${this.MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  },

  showModal(alarm) {
    document.getElementById('modalAlarmName').textContent = alarm.name;
    document.getElementById('modalAlarmTime').textContent = alarm.time;
    new bootstrap.Modal(document.getElementById('alarmModal')).show();
  },

  showEditModal(alarm) {
    document.getElementById('editAlarmId').value   = alarm.id;
    document.getElementById('editAlarmTime').value = alarm.time;
    document.getElementById('editAlarmName').value = alarm.name;
    document.querySelectorAll('#editDayPicker .aw-day-btn').forEach(btn => btn.classList.toggle('active', alarm.days.includes(btn.dataset.day)));
    new bootstrap.Modal(document.getElementById('editModal')).show();
  },

  showError(inputId, msg) {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.classList.add('is-invalid');
    const parent = el.closest('.input-group') || el.parentElement;
    let fb = parent.querySelector('.invalid-feedback');
    if (!fb) { fb = document.createElement('div'); fb.className = 'invalid-feedback'; parent.appendChild(fb); }
    fb.textContent = msg;
  },

  clearErrors(...ids) { ids.forEach(id => document.getElementById(id)?.classList.remove('is-invalid')); },

  buildDayPicker(id) {
    const c = document.getElementById(id);
    if (c) c.innerHTML = this.DAYS.map(d=>`<button type="button" class="aw-day-btn" data-day="${d}">${d}</button>`).join('');
  },

  _plural(n) {
    if (n%10===1 && n%100!==11) return '';
    if ([2,3,4].includes(n%10) && ![12,13,14].includes(n%100)) return 'и';
    return 'ів';
  },
  _esc(s) { return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); },
};


// ─────────────────────────────────────────────
// CONTROLLER
// ─────────────────────────────────────────────

const AlarmController = {
  _firingAlarmId: null,
  _pendingDeleteId: null,
  _session: null,

  init() {
    this._session = JSON.parse(localStorage.getItem('alarmwave_session') || 'null');

    // Clock always runs
    AlarmView.renderClock();
    setInterval(() => {
      AlarmView.renderClock();
      if (this._session) this._checkAlarms();
    }, 1000);

    if (!this._session) {
      AlarmView.renderGuest();
      return;
    }

    // User is logged in
    AlarmView.renderLoggedIn(this._session.name);
    AlarmView.buildDayPicker('dayPicker');
    AlarmView.buildDayPicker('editDayPicker');
    this.refresh();

    document.getElementById('addAlarmBtn').addEventListener('click', () => this._onAdd());

    document.getElementById('dayPicker').addEventListener('click', e => {
      const btn = e.target.closest('.aw-day-btn');
      if (btn) btn.classList.toggle('active');
    });

    document.getElementById('editDayPicker').addEventListener('click', e => {
      const btn = e.target.closest('.aw-day-btn');
      if (btn) btn.classList.toggle('active');
    });

    document.getElementById('alarmList').addEventListener('click', e => {
      const del    = e.target.closest('.js-delete');
      const edit   = e.target.closest('.js-edit');
      const toggle = e.target.closest('.js-toggle');
      if (del)    this._onDeleteRequest(Number(del.dataset.id));
      if (edit)   this._onEditOpen(Number(edit.dataset.id));
      if (toggle) this._onToggle(Number(toggle.dataset.id));
    });

    document.getElementById('saveEditBtn').addEventListener('click', () => this._onEditSave());
    document.getElementById('deleteConfirmBtn')?.addEventListener('click', () => {
      if (this._pendingDeleteId !== null) {
        this._onDelete(this._pendingDeleteId);
        this._pendingDeleteId = null;
        bootstrap.Modal.getInstance(document.getElementById('deleteModal'))?.hide();
      }
    });
    document.getElementById('dismissBtn')?.addEventListener('click', () => { this._firingAlarmId = null; });
  },

  refresh() {
    AlarmView.renderList(AlarmModel.getAll());
    AlarmView.renderNext(AlarmModel.getNext());
  },

  _onAdd() {
    const time = document.getElementById('alarmTime').value;
    const name = document.getElementById('alarmName').value;
    const days = [...document.querySelectorAll('#dayPicker .aw-day-btn.active')].map(b => b.dataset.day);
    AlarmView.clearErrors('alarmTime');
    if (!time) { AlarmView.showError('alarmTime', 'Оберіть час'); return; }
    AlarmModel.add({ time, name, days });
    this.refresh();
    document.getElementById('alarmTime').value = '';
    document.getElementById('alarmName').value = '';
    document.querySelectorAll('#dayPicker .aw-day-btn').forEach(b => b.classList.remove('active'));
  },

  _onDeleteRequest(id) {
    const alarm = AlarmModel.getAll().find(a => a.id === id);
    if (!alarm) return;
    this._pendingDeleteId = id;
    const nameEl = document.getElementById('deleteModalName');
    if (nameEl) nameEl.textContent = `«${alarm.name}» — ${alarm.time}`;
    new bootstrap.Modal(document.getElementById('deleteModal')).show();
  },

  _onDelete(id) {
    AlarmModel.remove(id);
    this.refresh();
  },

  _onToggle(id) { AlarmModel.toggle(id); this.refresh(); },

  _onEditOpen(id) {
    const alarm = AlarmModel.getAll().find(a => a.id === id);
    if (alarm) AlarmView.showEditModal(alarm);
  },

  _onEditSave() {
    const id   = Number(document.getElementById('editAlarmId').value);
    const time = document.getElementById('editAlarmTime').value;
    const name = document.getElementById('editAlarmName').value;
    const days = [...document.querySelectorAll('#editDayPicker .aw-day-btn.active')].map(b => b.dataset.day);
    AlarmView.clearErrors('editAlarmTime');
    if (!time) { AlarmView.showError('editAlarmTime', 'Оберіть час'); return; }
    AlarmModel.update(id, { time, name: name.trim() || 'Будильник', days });
    this.refresh();
    bootstrap.Modal.getInstance(document.getElementById('editModal')).hide();
  },

  _onSnooze() {
    if (!this._firingAlarmId) return;
    AlarmModel.update(this._firingAlarmId, { snoozed: true });
    const id = this._firingAlarmId;
    setTimeout(() => AlarmModel.update(id, { snoozed: false }), 5 * 60 * 1000);
  },

  _checkAlarms() {
    const firing = AlarmModel.checkFiring();
    if (firing && firing.id !== this._firingAlarmId) {
      this._firingAlarmId = firing.id;
      AlarmView.showModal(firing);
      if (Notification.permission === 'granted') new Notification(`⏰ ${firing.name}`, { body: firing.time });
    }
  },
};

document.addEventListener('DOMContentLoaded', () => AlarmController.init());
