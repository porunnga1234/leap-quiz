const SESSION_KEY = 'leap-study-session-v1';
const QUEUE_KEY = 'leap-study-pending-events-v1';
const USER_KEY = 'leap-study-user-v1';
const ANIMALS = [
  { id: 'cat', name: 'ねこ', color: '#d99b75', face: '<path d="M6 10 4 4l6 3m4 0 6-3-2 6"/><path d="M5 13c0-4 3-6 7-6s7 2 7 6-3 7-7 7-7-3-7-7Z"/><path d="M10 13h.01M14 13h.01m-2 1 1 1h-2l1-1Zm-3 3c1.5 1 3.5 1 5 0"/>' },
  { id: 'rabbit', name: 'うさぎ', color: '#c78d98', face: '<path d="M8 9C5 4 6 2 8 2s4 3 4 7m4 0c0-6 2-8 4-7s0 5-1 8"/><path d="M5 14c0-4 3-7 7-7s7 3 7 7-3 7-7 7-7-3-7-7Z"/><path d="M10 13h.01M14 13h.01m-2 1 1 1h-2l1-1Zm-3 3c1.5 1 3.5 1 5 0"/>' },
  { id: 'bear', name: 'くま', color: '#b99268', face: '<path d="M7 8 5 4l4 1m8 3 2-4-4 1"/><path d="M5 13c0-4 3-7 7-7s7 3 7 7-3 7-7 7-7-3-7-7Z"/><path d="M10 13h.01M14 13h.01m-2 1 1 1h-2l1-1Zm-3 3c1.5 1 3.5 1 5 0"/>' },
  { id: 'fox', name: 'きつね', color: '#cf8053', face: '<path d="m5 10-2-6 7 3m9 3 2-6-7 3"/><path d="M5 13c0-4 3-7 7-7s7 3 7 7-3 7-7 7-7-3-7-7Z"/><path d="M10 13h.01M14 13h.01m-2 1 1 1h-2l1-1Zm-3 3c1.5 1 3.5 1 5 0"/>' },
];
let token = localStorage.getItem(SESSION_KEY) || '';
let user = loadUser();
let authMode = 'register';
let selectedAnimal = '';
let isBusy = false;
let flushing = false;
let queue = loadQueue();
let currentView = 'home';

function loadUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
}
function loadQueue() {
  try { const value = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; }
}
function migrateLegacyQueue() {
  const legacy = window.__leapLegacyCache;
  const oldEvents = Array.isArray(legacy?.pendingEvents) ? legacy.pendingEvents : [];
  const ids = new Set(queue.map(event => event.eventId));
  for (const event of oldEvents) {
    if (event?.eventId && !ids.has(event.eventId) && Number.isInteger(Number(event.wordId))) {
      queue.push({ eventId: event.eventId, owner: event.owner || null, wordId: Number(event.wordId), correct: !!event.correct, day: event.day, occurredAt: Number(event.occurredAt) || Date.now() });
      ids.add(event.eventId);
    }
  }
  persistQueue();
}
function persistQueue() { localStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-5000))); }
function persistSession() {
  if (token) localStorage.setItem(SESSION_KEY, token); else localStorage.removeItem(SESSION_KEY);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user)); else localStorage.removeItem(USER_KEY);
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function animalSvg(id, size = 24) {
  const animal = ANIMALS.find(item => item.id === id);
  if (!animal) return '<span aria-hidden="true">?</span>';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${animal.color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${animal.face}</svg>`;
}
async function api(path, options = {}, withAuth = true) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (withAuth && token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({ error: 'サーバーからの応答を読み取れませんでした。' }));
  if (!response.ok) { const error = new Error(data.error || `通信エラー (${response.status})`); error.status = response.status; throw error; }
  return data;
}
function toast(message, type = 'info') {
  if (typeof window.showToast === 'function') window.showToast(message, type);
}
function setError(message) {
  const error = document.getElementById('auth-error');
  error.textContent = message;
  error.classList.toggle('hidden', !message);
}
function renderAccount() {
  const avatar = document.getElementById('account-avatar');
  const label = document.getElementById('account-label');
  if (avatar) avatar.innerHTML = user ? animalSvg(user.animal, 20) : '?';
  if (label) label.textContent = user?.username || 'ゲスト';
  const card = document.getElementById('account-status-card');
  const join = document.getElementById('ranking-join-card');
  if (card) card.innerHTML = user
    ? `<div class="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-4 flex items-center justify-between gap-3"><div><p class="text-sm font-semibold text-zinc-900 dark:text-zinc-100">${escapeHtml(user.username)} さん</p><p class="text-[11px] text-zinc-500 dark:text-zinc-400">学習記録を同期中</p></div><button id="account-logout" class="text-xs font-semibold text-zinc-600 dark:text-zinc-300 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700">ログアウト</button></div>`
    : `<div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111215] p-4 text-xs text-zinc-600 dark:text-zinc-400">ゲスト利用中です。学習記録はこの端末に保存されています。</div>`;
  if (join) join.classList.toggle('hidden', !!user);
  document.getElementById('account-logout')?.addEventListener('click', logout);
}
function openAccount(mode = user ? 'signed-in' : 'register') {
  const modal = document.getElementById('account-modal');
  if (!modal) return;
  if (mode === 'signed-in' && user) {
    document.getElementById('account-copy').textContent = `${user.username} さんとして記録を同期しています。ログアウトはランキング画面から行えます。`;
    document.getElementById('account-form').classList.add('hidden');
    document.getElementById('auth-switch').parentElement.classList.add('hidden');
    modal.classList.remove('hidden');
    return;
  }
  document.getElementById('account-form').classList.remove('hidden');
  document.getElementById('auth-switch').parentElement.classList.remove('hidden');
  showAuth(mode === 'login' ? 'login' : 'register');
  modal.classList.remove('hidden');
  setTimeout(() => document.getElementById('username-input')?.focus(), 100);
}
function showAuth(mode) {
  authMode = mode;
  selectedAnimal = '';
  const login = mode === 'login';
  document.getElementById('account-title').textContent = login ? 'おかえりなさい' : '学習記録を同期する';
  document.getElementById('account-copy').textContent = login ? '登録したユーザー名と動物のしるしを選んでください。' : 'ユーザー名と動物のしるしを登録します。';
  document.getElementById('auth-submit').textContent = login ? 'ログインして同期する' : 'この名前で登録する';
  document.getElementById('auth-switch-copy').textContent = login ? 'はじめての方は' : '登録済みの方は';
  document.getElementById('auth-switch').textContent = login ? '新規登録' : 'ログイン';
  document.getElementById('username-input').value = user?.username || '';
  setError('');
  document.getElementById('animal-options').innerHTML = ANIMALS.map(animal => `<button type="button" data-animal="${animal.id}" aria-label="${animal.name}" class="animal-option flex flex-col items-center justify-center gap-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 py-2.5 hover:border-blue-400 transition-colors">${animalSvg(animal.id, 31)}<span class="text-[10px] text-zinc-600 dark:text-zinc-300">${animal.name}</span></button>`).join('');
}
function addAnimalStyles() {
  if (document.getElementById('account-module-styles')) return;
  const style = document.createElement('style');
  style.id = 'account-module-styles';
  style.textContent = '.animal-option.is-selected{border-color:#2563eb;box-shadow:0 0 0 2px #2563eb22;background:#eff6ff}.dark .animal-option.is-selected{background:#172554}';
  document.head.appendChild(style);
}
function uuid() {
  return crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
}
async function submitAuth(event) {
  event.preventDefault();
  if (isBusy) return;
  const username = document.getElementById('username-input').value.trim();
  if (!selectedAnimal) return setError('動物をひとつ選んでください。');
  isBusy = true;
  const button = document.getElementById('auth-submit');
  button.disabled = true;
  button.textContent = '確認しています…';
  setError('');
  try {
    const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const data = await api(endpoint, { method: 'POST', body: JSON.stringify({ username, animal: selectedAnimal }) }, false);
    token = data.token;
    user = { username: data.user.username, animal: data.user.animal };
    persistSession();
    queue = queue.map(event => event.owner ? event : { ...event, owner: user.username });
    persistQueue();
    document.getElementById('account-modal').classList.add('hidden');
    document.getElementById('account-form').reset();
    renderAccount();
    toast(`ようこそ、${user.username}さん。学習記録を同期します。`, 'success');
    await flushEvents();
    await refreshLeaderboard();
  } catch (error) {
    setError(error.message);
  } finally {
    isBusy = false;
    button.disabled = false;
    button.textContent = authMode === 'login' ? 'ログインして同期する' : 'この名前で登録する';
  }
}
async function logout() {
  const oldToken = token;
  try { if (oldToken) await api('/api/auth/logout', { method: 'POST' }); } catch { /* local logout should still work */ }
  token = '';
  user = null;
  persistSession();
  document.getElementById('account-modal')?.classList.add('hidden');
  renderAccount();
  toast('ログアウトしました。端末内の学習記録は残っています。');
  refreshLeaderboard();
}
async function expireSession() {
  token = '';
  user = null;
  persistSession();
  renderAccount();
  toast('ログイン情報の有効期限が切れました。もう一度ログインしてください。', 'error');
}
async function syncRemoteProgress(activeToken, activeUsername) {
  const response = await api('/api/progress');
  if (token !== activeToken || user?.username !== activeUsername) return;
  const local = window.leapQuizAdapter?.getProgress?.() || {};
  const remote = response.progress || {};
  const merged = { ...local };
  for (const [id, progress] of Object.entries(remote)) {
    merged[id] = { ...(local[id] || {}), ...progress, inWrongList: !!progress.wrongList, ...(typeof local[id]?.manualWrong === 'boolean' ? { manualWrong: local[id].manualWrong } : {}) };
  }
  window.leapQuizAdapter?.setProgress?.(merged);
  const date = window.leapQuizAdapter?.getDailyStats?.()?.date;
  if (date) window.leapQuizAdapter?.setDailyStats?.({ date, count: Number(response.daily?.[date]) || 0 });
  if (user) user.totalAnswers = Number(response.totalAnswers) || 0;
  persistSession();
}
async function flushEvents() {
  if (!token || !user || flushing) return;
  flushing = true;
  const activeToken = token;
  const activeUsername = user.username;
  try {
    while (token === activeToken && user?.username === activeUsername) {
      const index = queue.findIndex(event => event.owner === activeUsername);
      if (index < 0) break;
      const event = queue[index];
      try {
        await api('/api/progress/events', { method: 'POST', body: JSON.stringify(event) });
        queue.splice(index, 1);
        persistQueue();
      } catch (error) {
        if (error.status === 401) await expireSession();
        return;
      }
    }
    if (token === activeToken && user?.username === activeUsername) {
      try { await syncRemoteProgress(activeToken, activeUsername); }
      catch (error) { if (error.status === 401) await expireSession(); }
    }
  } finally {
    flushing = false;
  }
}
async function queueAnswer(event) {
  const detail = event.detail || {};
  if (!Number.isInteger(Number(detail.wordId))) return;
  const day = detail.day || new Date().toISOString().slice(0, 10);
  queue.push({ eventId: uuid(), owner: user?.username || null, wordId: Number(detail.wordId), correct: !!detail.correct, day, occurredAt: Number(detail.occurredAt) || Date.now() });
  persistQueue();
  if (token && user) await flushEvents();
}
async function refreshLeaderboard() {
  const container = document.getElementById('leaderboard');
  if (!container) return;
  container.innerHTML = '<div class="py-8 text-center text-xs text-zinc-400">ランキングを読み込み中…</div>';
  try {
    const data = await api('/api/leaderboard', {}, false);
    const leaders = Array.isArray(data.leaderboard) ? data.leaderboard : [];
    container.innerHTML = leaders.length ? leaders.map((entry, index) => `<div class="py-3 flex items-center gap-3"><span class="w-7 text-center text-xs font-bold tabular-nums ${index < 3 ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400'}">${String(index + 1).padStart(2, '0')}</span><div class="min-w-0 flex-1"><p class="text-sm font-semibold text-zinc-800 dark:text-zinc-100 truncate">${escapeHtml(entry.username)}${user?.username === entry.username ? ' <span class="text-[10px] text-blue-600">あなた</span>' : ''}</p></div><p class="text-sm font-bold tabular-nums text-zinc-700 dark:text-zinc-200">${(Number(entry.totalAnswers) || 0).toLocaleString()}<span class="text-[10px] font-normal text-zinc-400 ml-1">問</span></p></div>`).join('') : '<div class="py-8 text-center text-xs text-zinc-400">まだランキングデータがありません。</div>';
    const mine = leaders.findIndex(entry => entry.username === user?.username);
    const rank = document.getElementById('my-rank-card');
    if (rank) rank.innerHTML = user ? `<div class="rounded-xl border border-blue-100 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20 px-4 py-3 flex items-center gap-3"><span class="text-xl font-bold text-blue-700 dark:text-blue-300">${mine >= 0 ? `#${mine + 1}` : '—'}</span><span class="text-xs font-semibold text-zinc-800 dark:text-zinc-100">${escapeHtml(user.username)} さん</span><span class="ml-auto text-xs text-zinc-500">${(Number(leaders[mine]?.totalAnswers ?? user.totalAnswers) || 0).toLocaleString()} 問</span></div>` : '';
  } catch (error) {
    container.innerHTML = `<div class="py-8 text-center text-xs text-rose-500">ランキングを読み込めませんでした。<br>${escapeHtml(error.message)}</div>`;
  }
}
async function restoreSession() {
  if (!token) { renderAccount(); return; }
  try {
    const data = await api('/api/auth/me');
    user = { username: data.user.username, animal: data.user.animal, totalAnswers: Number(data.user.totalAnswers) || 0 };
    persistSession();
    queue = queue.map(event => event.owner ? event : { ...event, owner: user.username });
    persistQueue();
    renderAccount();
    await flushEvents();
  } catch (error) {
    if (error.status === 401) await expireSession();
  }
}
function initAccountModule() {
  addAnimalStyles();
  document.getElementById('account-button')?.addEventListener('click', () => openAccount(user ? 'signed-in' : 'register'));
  document.getElementById('join-ranking')?.addEventListener('click', () => openAccount(user ? 'signed-in' : 'register'));
  document.getElementById('account-close')?.addEventListener('click', () => document.getElementById('account-modal').classList.add('hidden'));
  document.getElementById('account-modal')?.addEventListener('click', event => { if (event.target.id === 'account-modal') event.currentTarget.classList.add('hidden'); });
  document.getElementById('animal-options')?.addEventListener('click', event => {
    const button = event.target.closest('[data-animal]');
    if (!button) return;
    selectedAnimal = button.dataset.animal;
    document.querySelectorAll('.animal-option').forEach(item => item.classList.toggle('is-selected', item === button));
    setError('');
  });
  document.getElementById('account-form')?.addEventListener('submit', submitAuth);
  document.getElementById('auth-switch')?.addEventListener('click', () => showAuth(authMode === 'register' ? 'login' : 'register'));
  document.getElementById('ranking-refresh')?.addEventListener('click', refreshLeaderboard);
  window.addEventListener('leap:answer', queueAnswer);
  window.addEventListener('online', () => flushEvents());
  window.addEventListener('leap:view-change', event => {
    currentView = event.detail?.viewName || 'home';
    if (currentView === 'ranking') refreshLeaderboard();
  });
  window.addEventListener('leap:app-ready', () => { migrateLegacyQueue(); renderAccount(); restoreSession(); });
  renderAccount();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAccountModule, { once: true });
else initAccountModule();
