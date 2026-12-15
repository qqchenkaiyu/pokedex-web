/* ==========================================================================
   宝可梦图鉴 · 前端逻辑（原生 JS，无依赖）
   ========================================================================== */
(() => {
  'use strict';

  // ------------------------------------------------------------------ 常量
  const TYPE_COLORS = {
    normal: '#A8A77A', fire: '#EE8130', water: '#6390F0', electric: '#F7D02C', grass: '#7AC74C',
    ice: '#96D9D6', fighting: '#C22E28', poison: '#A33EA1', ground: '#E2BF65', flying: '#A98FF3',
    psychic: '#F95587', bug: '#A6B91A', rock: '#B6A136', ghost: '#735797', dragon: '#6F35FC',
    dark: '#705746', steel: '#B7B7CE', fairy: '#D685AD',
  };
  const STAT_META = [
    ['hp', '体力'], ['attack', '攻击'], ['defense', '防御'],
    ['special-attack', '特攻'], ['special-defense', '特防'], ['speed', '速度'],
  ];
  const DAMAGE_META = {
    physical: { zh: '物理', cls: 'physical' },
    special: { zh: '特殊', cls: 'special' },
    status: { zh: '变化', cls: 'status' },
  };
  const DC_FILTERS = [['all', '全部'], ['physical', '物理'], ['special', '特殊'], ['status', '变化']];
  const GEN_NAMES = { 1: '关都', 2: '城都', 3: '丰缘', 4: '神奥', 5: '合众', 6: '卡洛斯', 7: '阿罗拉', 8: '伽勒尔', 9: '帕底亚' };
  const SORT_VALUES = ['id', 'id_desc', 'total_desc', 'total_asc', 'effective_desc', 'attack_desc', 'speed_desc', 'hp_desc', 'name'];
  const PAGE_SIZE = 24;
  const FAV_KEY = 'pokedex.favs.v1';
  const PAGE_TITLE = '宝可梦图鉴 · Pokédex';
  const PLACEHOLDER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='34' fill='none' stroke='%23566590' stroke-width='4'/%3E%3Cpath d='M16 50h68' stroke='%23566590' stroke-width='4'/%3E%3Ccircle cx='50' cy='50' r='11' fill='none' stroke='%23566590' stroke-width='4'/%3E%3C/svg%3E";

  const ICON = {
    arrowL: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    arrowR: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.8 15.4 3.8 9.4a4.6 4.6 0 0 1 8.2-2.9 4.6 4.6 0 0 1 8.2 2.9c0 6-8.2 11.1-8.2 11.1z"/></svg>',
    sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.6l4.6 3.8V5.7L7.6 9.5z" fill="currentColor"/><path d="M15.8 9a4.2 4.2 0 0 1 0 6M18.4 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    evoArrow: '<svg viewBox="0 0 40 14" aria-hidden="true"><path d="M1 7h32M27 2l6 5-6 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  // ------------------------------------------------------------------ 工具
  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(4, '0');
  const fmt = (n) => Number(n).toLocaleString('zh-CN');
  const cap = (s) => String(s || '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  function hexLum(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    const rgb = m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : [139, 155, 208];
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  }
  const textOn = (hex) => (hexLum(hex) > 0.38 ? '#101627' : '#ffffff');
  const statColor = (v) => (v < 50 ? '#f87171' : v < 80 ? '#fbbf24' : v < 100 ? '#a3e635' : v < 130 ? '#34d399' : '#38bdf8');

  // ------------------------------------------------------------------ DOM
  const grid = $('#grid');
  const empty = $('#empty');
  const emptyTitle = $('#emptyTitle');
  const emptyText = $('#emptyText');
  const emptyReset = $('#emptyReset');
  const pager = $('#pager');
  const resultInfo = $('#resultInfo');
  const activeFilters = $('#activeFilters');
  const typeChips = $('#typeChips');
  const genPills = $('#genPills');
  const sortSelect = $('#sortSelect');
  const favOnlyBtn = $('#favOnlyBtn');
  const favCount = $('#favCount');
  const resetBtn = $('#resetBtn');
  const searchForm = $('#searchForm');
  const searchInput = $('#searchInput');
  const searchClear = $('#searchClear');
  const topbarMeta = $('#topbarMeta');
  const modalEl = $('#modal');
  const modalPanel = $('#modalPanel');
  const modalBody = $('#modalBody');
  const toastEl = $('#toast');

  // ------------------------------------------------------------------ 状态
  const state = { q: '', type: null, gen: null, special: null, sort: 'id', favOnly: false, page: 1 };
  let meta = null;
  const typeMap = new Map();
  let listSeq = 0;
  let listAbort = null;
  let searchTimer = null;
  let toastTimer = null;
  let audio = null;
  let audioBtn = null;
  let lastFocus = null;

  const modal = { open: false, id: null, detail: null, formIndex: 0, movesVg: null, movesDc: 'all', seq: 0, abort: null, pushed: false, loading: false, error: null };

  // ------------------------------------------------------------------ 静态数据层（无后端，本地 JSON）
  let listData = null;
  async function ensureList() {
    if (listData) return listData;
    const res = await fetch('data/pokemon.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    listData = await res.json();
    return listData;
  }
  // 有效种族值：攻击/特攻取较高者 + HP + 防御 + 特防 + 速度（= 总和 − 较低的攻击项）
  const effTotal = (it) => (it.total || 0) - Math.min(it.attack || 0, it.sp_attack || 0);
  // 当前排序所依据的数值（用于在卡片上直观展示）
  function sortStatInfo(it) {
    switch (state.sort) {
      case 'total_desc': case 'total_asc': return { label: '总和', value: it.total || 0 };
      case 'effective_desc': return { label: '有效', value: effTotal(it) };
      case 'attack_desc': return { label: '攻击', value: it.attack || 0 };
      case 'speed_desc': return { label: '速度', value: it.speed || 0 };
      case 'hp_desc': return { label: '体力', value: it.hp || 0 };
      default: return null;
    }
  }
  const SORTERS = {
    id: (a, b) => a.id - b.id,
    id_desc: (a, b) => b.id - a.id,
    total_desc: (a, b) => (b.total - a.total) || (a.id - b.id),
    total_asc: (a, b) => (a.total - b.total) || (a.id - b.id),
    effective_desc: (a, b) => (effTotal(b) - effTotal(a)) || (a.id - b.id),
    hp_desc: (a, b) => (b.hp - a.hp) || (a.id - b.id),
    attack_desc: (a, b) => (b.attack - a.attack) || (a.id - b.id),
    speed_desc: (a, b) => (b.speed - a.speed) || (a.id - b.id),
    name: (a, b) => (a.name_en || '').localeCompare(b.name_en || '') || (a.id - b.id),
  };
  function queryList() {
    let arr = listData || [];
    const q = state.q;
    if (q) {
      const num = q.replace(/^#/, '').trim();
      const isNum = /^\d+$/.test(num);
      const ql = q.toLowerCase();
      arr = arr.filter((it) => {
        if ((it.name_zh || '').includes(q)) return true;
        if ((it.name_en || '').toLowerCase().includes(ql)) return true;
        if ((it.name_ja || '').includes(q)) return true;
        if ((it.a_zh || []).some((s) => (s || '').includes(q))) return true;
        if ((it.a_en || []).some((s) => (s || '').toLowerCase().includes(ql))) return true;
        if (isNum && it.id === Number(num)) return true;
        return false;
      });
    }
    if (state.type != null) arr = arr.filter((it) => (it.types || []).some((t) => t.id === state.type));
    if (state.gen != null) arr = arr.filter((it) => it.generation_id === state.gen);
    if (state.special === 'legendary') arr = arr.filter((it) => it.is_legendary);
    else if (state.special === 'mythical') arr = arr.filter((it) => it.is_mythical);
    else if (state.special === 'rare') arr = arr.filter((it) => it.is_legendary || it.is_mythical);
    if (state.favOnly) arr = arr.filter((it) => favs.has(it.id));
    return arr.slice().sort(SORTERS[state.sort] || SORTERS.id);
  }

  // 收藏（localStorage）
  const favs = new Set(loadFavs());
  function loadFavs() {
    try {
      const arr = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return Array.isArray(arr) ? arr.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
    } catch { return []; }
  }
  function saveFavs() { try { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); } catch { /* 忽略隐私模式写入失败 */ } }
  const isFav = (id) => favs.has(Number(id));

  // ------------------------------------------------------------------ 提示
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 1800);
  }

  // ------------------------------------------------------------------ 属性
  function typeInfo(id) {
    return typeMap.get(Number(id)) || { id: Number(id) || 0, name_en: 'unknown', name_zh: '未知', color: '#8b9bd0', text: '#ffffff' };
  }
  function badgeHtml(id, large = false) {
    const t = typeInfo(id);
    return `<span class="type-badge${large ? ' lg' : ''}" style="--tc:${t.color};--tct:${t.text}">${esc(t.name_zh)}</span>`;
  }
  function genInfo(id) {
    return (meta && meta.generations.find((g) => g.id === Number(id))) || { id: Number(id), region_zh: GEN_NAMES[id] || '' };
  }

  // ------------------------------------------------------------------ 路由
  function parseRoute() {
    const h = location.hash || '';
    const m = /^#\/pokemon\/(\d+)\/?(?:\?.*)?$/.exec(h);
    if (m) return { name: 'pokemon', id: Number(m[1]) };
    const qi = h.indexOf('?');
    return { name: 'home', params: new URLSearchParams(qi >= 0 ? h.slice(qi + 1) : '') };
  }
  function filterQuery() {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.type != null) p.set('type', state.type);
    if (state.gen != null) p.set('gen', state.gen);
    if (state.special) p.set('special', state.special);
    if (state.sort !== 'id') p.set('sort', state.sort);
    if (state.page > 1) p.set('page', state.page);
    return p;
  }
  function filterHash() {
    const qs = filterQuery().toString();
    return '#/' + (qs ? '?' + qs : '');
  }
  function syncUrl() {
    if (modal.open) return; // 弹窗打开时不覆盖弹窗地址
    const base = location.pathname + location.search;
    const next = base + filterHash();
    if (location.pathname + location.search + location.hash !== next) history.replaceState(null, '', next);
  }
  function applyQuery(params) {
    state.q = (params.get('q') || '').trim().slice(0, 30);
    const t = Number(params.get('type'));
    state.type = params.get('type') && typeMap.has(t) ? t : null;
    const g = Number(params.get('gen'));
    state.gen = params.get('gen') && meta.generations.some((x) => x.id === g) ? g : null;
    state.special = ['legendary', 'mythical'].includes(params.get('special')) ? params.get('special') : null;
    state.sort = SORT_VALUES.includes(params.get('sort')) ? params.get('sort') : 'id';
    state.page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
    syncControls();
  }

  // ------------------------------------------------------------------ 元数据与静态渲染
  function buildTypeMap() {
    typeMap.clear();
    (meta.types || []).forEach((t) => {
      const color = TYPE_COLORS[t.name_en] || '#8b9bd0';
      typeMap.set(t.id, { ...t, color, text: textOn(color) });
    });
  }

  function renderStatic() {
    const { total, forms, types, generations, updated_at: updatedAt } = meta;
    $('#heroTotal').textContent = fmt(total);
    $('#heroForms').textContent = fmt(forms);
    $('#statSpecies').textContent = fmt(total);
    $('#statForms').textContent = fmt(forms);
    $('#statTypes').textContent = String(types.length);
    $('#statGens').textContent = String(generations.length);
    $('#heroStats').setAttribute('aria-label', `共 ${total} 个图鉴编号，${forms} 个形态，${types.length} 种属性，${generations.length} 个世代`);
    const date = updatedAt ? String(updatedAt).slice(0, 10) : '';
    topbarMeta.innerHTML = `已收录 <b>${fmt(total)}</b> 只${date ? '<span class="dot-sep"></span>更新于 ' + esc(date) : ''}`;
    document.title = PAGE_TITLE;

    typeChips.innerHTML =
      `<button type="button" class="type-chip" data-type="" style="--tc:#ffcb05;--tct:#141000" aria-pressed="true"><span class="dot"></span>全部</button>` +
      types.map((t) => {
        const info = typeInfo(t.id);
        return `<button type="button" class="type-chip" data-type="${t.id}" style="--tc:${info.color};--tct:${info.text}" aria-pressed="false"><span class="dot"></span>${esc(t.name_zh)}</button>`;
      }).join('');

    genPills.innerHTML =
      `<button type="button" class="gen-pill" data-gen="" aria-pressed="true"><span>全部世代</span></button>` +
      generations.map((g) => `<button type="button" class="gen-pill" data-gen="${g.id}" aria-pressed="false"><span>第${g.id}世代</span><small>${esc(g.region_zh)}</small></button>`).join('');

    favCount.textContent = String(favs.size);
  }

  function hasActiveFilters() {
    return Boolean(state.q || state.type != null || state.gen != null || state.special || state.favOnly || state.sort !== 'id');
  }

  function syncControls() {
    typeChips.querySelectorAll('.type-chip').forEach((b) => {
      const on = b.dataset.type === '' ? state.type == null : Number(b.dataset.type) === state.type;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    genPills.querySelectorAll('.gen-pill').forEach((b) => {
      const on = b.dataset.gen === '' ? state.gen == null : Number(b.dataset.gen) === state.gen;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('[data-special]').forEach((b) => b.setAttribute('aria-pressed', String(state.special === b.dataset.special)));
    favOnlyBtn.setAttribute('aria-pressed', String(state.favOnly));
    sortSelect.value = state.sort;
    if (searchInput.value !== state.q) searchInput.value = state.q;
    searchClear.hidden = !searchInput.value;
    resetBtn.hidden = !hasActiveFilters();
    favCount.textContent = String(favs.size);
  }

  // ------------------------------------------------------------------ 列表
  function setBusy(busy) {
    grid.setAttribute('aria-busy', String(busy));
    grid.classList.toggle('is-loading', busy);
  }

  function showSkeleton() {
    empty.hidden = true;
    pager.innerHTML = '';
    if (!grid.children.length || !grid.querySelector('.skel')) {
      grid.innerHTML = Array.from({ length: 12 }, () => '<div class="skel" aria-hidden="true"></div>').join('');
    }
    resultInfo.textContent = '正在加载图鉴数据…';
  }

  async function loadList(scrollTop = false) {
    const seq = ++listSeq;
    showSkeleton();
    setBusy(true);
    try {
      await ensureList();
      if (seq !== listSeq) return;
      const arr = queryList();
      const size = PAGE_SIZE;
      const total = arr.length;
      const pages = Math.ceil(total / size);
      state.page = pages ? Math.min(Math.max(1, state.page), pages) : 1;
      const items = arr.slice((state.page - 1) * size, state.page * size);
      renderList({ total, page: state.page, pageSize: size, pages, items });
      syncUrl();
    } catch (e) {
      if (seq !== listSeq) return;
      grid.innerHTML = '';
      empty.hidden = false;
      emptyTitle.textContent = '图鉴数据加载失败';
      emptyText.textContent = '无法读取本地图鉴数据，请刷新页面重试。';
      emptyReset.textContent = '重新加载';
      emptyReset.dataset.action = 'reload';
      pager.innerHTML = '';
      resultInfo.textContent = '加载失败';
    } finally {
      if (seq === listSeq) setBusy(false);
    }
    if (scrollTop) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cardHtml(it, i) {
    const types = it.types || [];
    const t1 = typeInfo(types[0] && types[0].id);
    const t2 = typeInfo((types[1] && types[1].id) || (types[0] && types[0].id));
    const name = it.name_zh || it.name_en;
    const fav = isFav(it.id);
    const stat = sortStatInfo(it);
    return `<article class="card" style="--tc1:${t1.color};--tc2:${t2.color};--d:${Math.min(i, 16)}">
      <button type="button" class="card-fav${fav ? ' is-active' : ''}" data-fav="${it.id}" data-name="${esc(name)}" aria-pressed="${fav}" aria-label="${fav ? '取消收藏' : '收藏'} ${esc(name)}">${ICON.heart}</button>
      <button type="button" class="card-main" data-open="${it.id}" aria-label="查看 ${esc(name)} 的详细资料">
        <span class="card-num">#${pad(it.id)}</span>
        <span class="card-ghost" aria-hidden="true">${pad(it.id)}</span>
        <span class="card-art"><img src="${esc(it.artwork || PLACEHOLDER)}" alt="${esc(name)}" loading="lazy" decoding="async" width="150" height="150" data-fallback="${PLACEHOLDER}"></span>
        <span class="card-info">
          <span class="card-name">${esc(name)}</span>
          <span class="card-sub">${esc(it.name_en)}</span>
          ${stat ? `<span class="card-stat"><i>${esc(stat.label)}</i><b>${stat.value}</b></span>` : ''}
          <span class="card-types">${types.map((t) => badgeHtml(t.id)).join('')}</span>
        </span>
      </button>
    </article>`;
  }

  function renderList(data) {
    const items = data.items || [];
    emptyReset.textContent = '重置筛选';
    emptyReset.dataset.action = 'reset';
    if (!items.length) {
      grid.innerHTML = '';
      pager.innerHTML = '';
      empty.hidden = false;
      if (state.favOnly && favs.size === 0) {
        emptyTitle.textContent = '还没有收藏的宝可梦';
        emptyText.textContent = '点击卡片右上角的心形按钮，就能把喜欢的宝可梦加入收藏。';
      } else if (state.favOnly) {
        emptyTitle.textContent = '收藏夹里没有符合条件的宝可梦';
        emptyText.textContent = '当前还在按其他条件筛选，放宽条件或关闭「只看收藏」试试看。';
      } else if (state.q) {
        emptyTitle.textContent = `没有找到“${state.q}”`;
        emptyText.textContent = '可以试试中文名、英文名、图鉴编号或特性名，例如：皮卡丘、025、威吓。';
      } else {
        emptyTitle.textContent = '没有找到符合条件的宝可梦';
        emptyText.textContent = '换个关键词，或者调整一下筛选条件试试看。';
      }
      resultInfo.innerHTML = '共 <b>0</b> 只宝可梦';
      renderActiveFilters();
      resetBtn.hidden = !hasActiveFilters();
      return;
    }
    empty.hidden = true;
    grid.innerHTML = items.map(cardHtml).join('');
    resultInfo.innerHTML = `共 <b>${fmt(data.total)}</b> 只宝可梦${data.pages > 1 ? ` · 第 <b>${data.page}</b> / ${data.pages} 页` : ''}`;
    renderPager(data);
    renderActiveFilters();
    resetBtn.hidden = !hasActiveFilters();
  }

  function renderActiveFilters() {
    const chips = [];
    if (state.q) chips.push(['q', `搜索：${state.q}`]);
    if (state.type != null) chips.push(['type', `属性：${typeInfo(state.type).name_zh}`]);
    if (state.gen != null) chips.push(['gen', `世代：第${state.gen}世代`]);
    if (state.special) chips.push(['special', `分类：${state.special === 'legendary' ? '传说宝可梦' : '幻之宝可梦'}`]);
    if (state.favOnly) chips.push(['fav', `只看收藏（${favs.size}）`]);
    activeFilters.innerHTML = chips.map(([k, label]) =>
      `<span class="af-chip">${esc(label)}<button type="button" data-clear="${k}" aria-label="移除筛选条件：${esc(label)}">×</button></span>`).join('');
  }

  function renderPager(data) {
    const cur = data.page, pages = data.pages;
    if (!pages || pages <= 1) { pager.innerHTML = ''; return; }
    const nums = [];
    if (pages <= 7) {
      for (let i = 1; i <= pages; i++) nums.push(i);
    } else {
      nums.push(1);
      const start = Math.max(2, cur - 1), end = Math.min(pages - 1, cur + 1);
      if (start > 2) nums.push('…');
      for (let i = start; i <= end; i++) nums.push(i);
      if (end < pages - 1) nums.push('…');
      nums.push(pages);
    }
    const pageBtn = (n) => `<button type="button" class="pg-btn${n === cur ? ' is-current' : ''}" data-page="${n}" ${n === cur ? 'aria-current="page"' : ''} aria-label="第 ${n} 页">${n}</button>`;
    pager.innerHTML =
      `<button type="button" class="pg-btn" data-page="${cur - 1}" ${cur <= 1 ? 'disabled' : ''} aria-label="上一页">${ICON.arrowL}<span>上一页</span></button>` +
      nums.map((n) => (n === '…' ? '<span class="pg-dots" aria-hidden="true">…</span>' : pageBtn(n))).join('') +
      `<button type="button" class="pg-btn" data-page="${cur + 1}" ${cur >= pages ? 'disabled' : ''} aria-label="下一页"><span>下一页</span>${ICON.arrowR}</button>`;
  }

  // ------------------------------------------------------------------ 筛选操作
  function resetFilters() {
    state.q = ''; state.type = null; state.gen = null; state.special = null; state.sort = 'id'; state.favOnly = false; state.page = 1;
    syncControls();
    loadList(true);
  }
  function clearFilter(kind) {
    if (kind === 'q') { state.q = ''; searchInput.value = ''; }
    else if (kind === 'type') state.type = null;
    else if (kind === 'gen') state.gen = null;
    else if (kind === 'special') state.special = null;
    else if (kind === 'fav') state.favOnly = false;
    state.page = 1;
    syncControls();
    loadList();
  }
  function commitSearch(value) {
    clearTimeout(searchTimer);
    const v = String(value || '').trim().slice(0, 30);
    if (v === state.q) { syncControls(); return; }
    state.q = v;
    state.page = 1;
    loadList();
    syncControls();
  }

  // ------------------------------------------------------------------ 收藏
  function updateFavUI(id) {
    id = Number(id);
    const on = isFav(id);
    document.querySelectorAll(`[data-fav="${id}"]`).forEach((btn) => {
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
      const label = btn.querySelector('span');
      if (label) label.textContent = on ? '已收藏' : '收藏';
      if (btn.classList.contains('card-fav')) {
        const nm = btn.dataset.name || '';
        btn.setAttribute('aria-label', `${on ? '取消收藏' : '收藏'}${nm ? ' ' + nm : ''}`);
      }
    });
    favCount.textContent = String(favs.size);
    if (state.favOnly) renderActiveFilters();
  }
  function toggleFav(id) {
    id = Number(id);
    const was = isFav(id);
    if (was) favs.delete(id); else favs.add(id);
    saveFavs();
    updateFavUI(id);
    let name = '';
    const btn = document.querySelector(`.card-fav[data-fav="${id}"]`);
    if (btn) name = btn.dataset.name || '';
    if (!name && modal.detail && modal.detail.id === id) name = modal.detail.name_zh || modal.detail.name_en;
    showToast(was ? `已取消收藏${name ? '：' + name : ''}` : `已加入收藏${name ? '：' + name : ''}`);
    if (state.favOnly) { state.page = 1; loadList(); }
  }

  // ------------------------------------------------------------------ 详情弹窗
  function renderModalLoading() {
    modalBody.innerHTML = '<div class="modal-loading"><div class="spinner" aria-hidden="true"></div><p>正在翻开图鉴…</p></div>';
    modalBody.scrollTop = 0;
  }
  function renderModalError() {
    modalBody.innerHTML = `<div class="modal-error"><h3>没能加载这只宝可梦</h3><p>${esc(modal.error || '请稍后再试')}</p><button type="button" class="btn-primary" data-retry>重试</button></div>`;
  }

  function showModal(id) {
    if (!modal.open) {
      lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      modal.open = true;
      modalEl.hidden = false;
      document.documentElement.classList.add('modal-open');
    }
    modal.id = id;
    modal.detail = null;
    modal.error = null;
    modal.formIndex = 0;
    modal.movesVg = null;
    modal.movesDc = 'all';
    modal.loading = true;
    renderModalLoading();
    try { modalPanel.focus({ preventScroll: true }); } catch { /* 忽略 */ }
    fetchDetail(id);
  }

  async function fetchDetail(id) {
    const seq = ++modal.seq;
    if (modal.abort) modal.abort.abort();
    modal.abort = new AbortController();
    try {
      const res = await fetch('data/details/' + id + '.json', { signal: modal.abort.signal });
      if (!res.ok) {
        let msg = `加载失败（HTTP ${res.status}）`;
        try { const j = await res.json(); if (j.error) msg = j.error; } catch { /* 忽略 */ }
        throw new Error(msg);
      }
      const data = await res.json();
      if (seq !== modal.seq || !modal.open) return;
      modal.detail = data;
      modal.loading = false;
      modal.formIndex = 0;
      modal.movesVg = null;
      modal.movesDc = 'all';
      renderModal();
      document.title = `${data.name_zh || data.name_en} #${pad(data.id)} · 宝可梦图鉴`;
    } catch (e) {
      if (e.name === 'AbortError' || seq !== modal.seq) return;
      modal.loading = false;
      modal.error = e.message || '加载失败';
      renderModalError();
    }
  }

  function openPokemon(id, { push = true } = {}) {
    id = Number(id);
    if (!Number.isInteger(id) || id <= 0) return;
    const url = '#/pokemon/' + id;
    if (push) {
      history.pushState({ pokemon: id }, '', url);
      modal.pushed = true;
    } else {
      history.replaceState({ pokemon: id }, '', url);
    }
    showModal(id);
  }

  function closeModal() {
    if (!modal.open) return;
    if (modal.pushed) {
      modal.pushed = false;
      history.back(); // popstate 里完成真正的隐藏
    } else {
      history.replaceState(null, '', location.pathname + location.search + filterHash());
      hideModal();
    }
  }

  function hideModal() {
    stopAudio();
    modal.open = false;
    modal.seq++;
    modal.detail = null;
    if (modal.abort) { modal.abort.abort(); modal.abort = null; }
    modalEl.hidden = true;
    document.documentElement.classList.remove('modal-open');
    document.title = PAGE_TITLE;
    if (lastFocus && lastFocus.isConnected) {
      try { lastFocus.focus({ preventScroll: true }); } catch { /* 忽略 */ }
    }
  }

  // ---- 详情渲染 ----
  function flavorHtml(d) {
    const f = d.flavor || {};
    const text = f.zh || f.en;
    if (!text) return '';
    const note = f.lang === 'zh-hant' ? '繁体中文' : (f.lang === 'en' ? '英文原文' : '');
    const cite = [f.version, note].filter(Boolean).join(' · ');
    return `<blockquote class="flavor">${esc(text)}${cite ? `<cite>—— ${esc(cite)}</cite>` : ''}</blockquote>`;
  }

  function statsHtml(form) {
    const rows = STAT_META.map(([key, label], i) => {
      const v = form.stats[key] || 0;
      const pct = Math.max(3, Math.min(100, Math.round((v / 255) * 100)));
      return `<div class="stat-row">
        <span class="stat-label">${label}</span>
        <span class="stat-val">${v}</span>
        <span class="stat-bar" role="img" aria-label="${label} ${v}"><span class="stat-fill" style="--w:${pct}%;--sc:${statColor(v)};--i:${i}"></span></span>
      </div>`;
    }).join('');
    return `<section class="block" aria-label="种族值">
      <h3 class="block-title">种族值<span class="block-extra">总和 <b>${form.total}</b></span></h3>
      <div class="stats">${rows}</div>
    </section>`;
  }

  function abilitiesHtml(form) {
    const list = form.abilities || [];
    if (!list.length) return '';
    return `<section class="block" aria-label="特性">
      <h3 class="block-title">特性<span class="block-extra hint">点击展开效果说明</span></h3>
      <div class="abilities">${list.map((a) => {
        const desc = a.effect_zh || a.effect_en || '';
        const isEn = !a.effect_zh && a.effect_en;
        return `<details class="ability-item${a.is_hidden ? ' is-hidden' : ''}">
          <summary class="ability-head">
            <span class="ability-name">${esc(a.name_zh)}<small>${esc(cap(a.name_en))}</small></span>
            ${a.is_hidden ? '<span class="ability-tag">隐藏特性</span>' : ''}
            <span class="ability-caret" aria-hidden="true">${desc ? '▾' : ''}</span>
          </summary>
          ${desc
            ? `<p class="ability-desc">${esc(desc)}${isEn ? '<span class="ability-desc-note">（英文原文）</span>' : ''}</p>`
            : '<p class="ability-desc is-empty">暂无该特性的效果说明。</p>'}
        </details>`;
      }).join('')}</div>
    </section>`;
  }

  function evoNodeHtml(node, detail) {
    const cur = node.species_id === detail.id;
    const name = node.name_zh || node.name_en || `#${node.species_id}`;
    const disabled = !node.name_zh && !node.name_en;
    return `<button type="button" class="evo-node${cur ? ' is-current' : ''}" data-evo-id="${node.species_id}" ${disabled ? 'disabled' : ''} ${cur ? 'aria-current="true"' : ''} aria-label="${esc(name)} #${pad(node.species_id)}${cur ? '（当前）' : '，点击查看'}">
      <span class="evo-art"><img src="${esc(node.artwork || PLACEHOLDER)}" alt="" loading="lazy" decoding="async" width="62" height="62" data-fallback="${PLACEHOLDER}"></span>
      <span class="evo-name">${esc(name)}</span>
      <span class="evo-num">#${pad(node.species_id)}</span>
    </button>`;
  }

  function isLinearChain(node) {
    const kids = node.children || [];
    return kids.length <= 1 && kids.every(isLinearChain);
  }
  function evoLinearHtml(node, detail) {
    let html = evoNodeHtml(node, detail);
    const kids = node.children || [];
    if (kids.length) {
      const c = kids[0];
      const cond = (c.details || []).join(' / ') || '进化';
      html += `<span class="evo-arrow"><span class="evo-cond">${esc(cond)}</span>${ICON.evoArrow}</span>` + evoLinearHtml(c, detail);
    }
    return html;
  }
  function evoTreeHtml(node, detail) {
    let html = `<div class="evo-tree"><div class="evo-tree-root">${evoNodeHtml(node, detail)}</div>`;
    const kids = node.children || [];
    if (kids.length) {
      html += '<div class="evo-kids">' + kids.map((c) => {
        const cond = (c.details || []).join(' / ') || '进化';
        const sub = (c.children || []).length
          ? evoTreeHtml(c, detail)
          : `<div class="evo-tree"><div class="evo-tree-root">${evoNodeHtml(c, detail)}</div></div>`;
        return `<div class="evo-kid"><div class="evo-kid-link"><span class="evo-cond">${esc(cond)}</span>${ICON.evoArrow}</div>${sub}</div>`;
      }).join('') + '</div>';
    }
    return html + '</div>';
  }

  function evolutionHtml(d) {
    const root = d.evolution && d.evolution.root;
    if (!root) return '';
    const kids = root.children || [];
    let body;
    if (!kids.length) {
      body = `<div class="evo-wrap">${evoNodeHtml(root, d)}<span class="evo-solo-note">这只宝可梦不会进化</span></div>`;
    } else if (isLinearChain(root)) {
      body = `<div class="evo-wrap" tabindex="0" role="group" aria-label="进化链，可左右滚动">${evoLinearHtml(root, d)}</div>`;
    } else {
      body = `<div class="evo-wrap is-tree">${evoTreeHtml(root, d)}</div>`;
    }
    return `<section class="block" aria-label="进化链"><h3 class="block-title">进化链</h3>${body}</section>`;
  }

  // ---- 升级招式 ----
  function learnsetFor(d, form) {
    return (d.learnsets && d.learnsets[String(form.id)]) || null;
  }
  function learnsetVg(d, ls) {
    if (!ls || !ls.versions || !ls.versions.length) return null;
    if (modal.movesVg != null && ls.by_vg[String(modal.movesVg)]) return String(modal.movesVg);
    return String(ls.versions[0]);
  }
  function moveRowHtml(lv, mid, d) {
    const mv = d.moves && d.moves[String(mid)];
    if (!mv) return '';
    const t = typeInfo(mv.type_id);
    const dm = DAMAGE_META[mv.damage_class] || DAMAGE_META.status;
    const val = (v) => (v == null ? '<span class="is-dim">—</span>' : String(v));
    return `<div class="move-row" role="row" data-dc="${esc(mv.damage_class || 'status')}">
      <span class="move-lv" role="cell"><span class="lv-badge${lv === 0 ? ' is-evo' : ''}">${lv === 0 ? '进化时' : 'Lv.' + lv}</span></span>
      <span class="move-name" role="cell">${esc(mv.name_zh)}</span>
      <span class="move-type" role="cell"><span class="type-badge" style="--tc:${t.color};--tct:${t.text}">${esc(t.name_zh)}</span></span>
      <span class="move-cat" role="cell"><span class="cat-pill cat-${dm.cls}">${dm.zh}</span></span>
      <span class="move-stat move-power" role="cell"><span class="ms-label">威力 </span>${val(mv.power)}</span>
      <span class="move-stat move-accuracy" role="cell"><span class="ms-label">命中 </span>${val(mv.accuracy)}</span>
      <span class="move-stat move-pp" role="cell"><span class="ms-label">PP </span>${val(mv.pp)}</span>
    </div>`;
  }
  function filteredMoveRows(d, rows) {
    const dc = modal.movesDc;
    if (!dc || dc === 'all') return rows;
    return rows.filter(([, mid]) => {
      const mv = d.moves && d.moves[String(mid)];
      return mv && (mv.damage_class || 'status') === dc;
    });
  }
  function movesTableHtml(d, ls, vgId) {
    const all = ls.by_vg[vgId] || [];
    const rows = filteredMoveRows(d, all);
    const head = `<div class="moves-head" role="row">
        <span role="columnheader">等级</span><span role="columnheader">招式</span><span role="columnheader">属性</span><span role="columnheader">分类</span><span role="columnheader">威力</span><span role="columnheader">命中</span><span role="columnheader">PP</span>
      </div>`;
    if (!all.length) return head + '<div class="moves-empty">该版本下没有升级招式记录</div>';
    if (!rows.length) return head + '<div class="moves-empty">当前分类下没有招式，试试切换筛选。</div>';
    return head + rows.map(([lv, mid]) => moveRowHtml(lv, mid, d)).join('');
  }
  function refreshMoves(d, ls) {
    const vgId = modal.movesVg != null && ls.by_vg[String(modal.movesVg)]
      ? String(modal.movesVg) : String((ls.versions || [])[0]);
    const list = $('#movesList', modalBody);
    if (list) {
      list.innerHTML = movesTableHtml(d, ls, vgId);
      const cur = (d.learnset_versions || []).find((v) => String(v.id) === vgId);
      list.setAttribute('aria-label', `${cur ? cur.name_zh + ' 版本' : ''}升级招式表`);
    }
    const cnt = $('#movesCount', modalBody);
    if (cnt) cnt.innerHTML = `共 <b>${filteredMoveRows(d, ls.by_vg[vgId] || []).length}</b> 条`;
  }
  function learnsetHtml(d, form) {
    const ls = learnsetFor(d, form);
    if (!ls) {
      return `<section class="block" id="learnsetBlock" aria-label="升级招式">
        <h3 class="block-title">升级招式</h3>
        <p class="learnset-empty">暂无这只宝可梦的升级招式数据。</p>
      </section>`;
    }
    const vgId = learnsetVg(d, ls);
    if (vgId != null) modal.movesVg = vgId; // 形态切换后若原版本不存在，同步为实际显示的版本
    const allVersions = d.learnset_versions || [];
    const versions = (ls.versions || []).map((vid) => allVersions.find((v) => String(v.id) === String(vid))).filter(Boolean);
    const cur = versions.find((v) => String(v.id) === vgId);
    const rows = filteredMoveRows(d, ls.by_vg[vgId] || []);
    return `<section class="block" id="learnsetBlock" aria-label="升级招式">
      <h3 class="block-title">升级招式</h3>
      <div class="moves-tools">
        <label class="vg-picker">
          <span class="select-label">游戏版本</span>
          <span class="select-wrap">
            <select id="vgSelect" aria-label="选择要查看招式的游戏版本">
              ${versions.map((v) => `<option value="${v.id}"${String(v.id) === vgId ? ' selected' : ''}>${esc(v.name_zh)} · 第${v.generation_id}世代</option>`).join('')}
            </select>
          </span>
        </label>
        <span class="moves-count" id="movesCount">共 <b>${rows.length}</b> 条</span>
      </div>
      <div class="dc-filters" id="dcFilters" role="group" aria-label="按招式分类筛选">
        ${DC_FILTERS.map(([k, label]) => `<button type="button" class="dc-pill${modal.movesDc === k ? ' is-active' : ''}" data-dc="${k}" aria-pressed="${modal.movesDc === k}">${label}</button>`).join('')}
      </div>
      ${ls.fallback ? '<p class="learnset-note">该形态没有独立的升级招式数据，以下显示默认形态的招式表。</p>' : ''}
      <div class="moves-list" id="movesList" role="table" aria-label="${esc((cur ? cur.name_zh + ' 版本' : '') + '升级招式表')}">
        ${movesTableHtml(d, ls, vgId)}
      </div>
    </section>`;
  }

  function factsHtml(d) {
    const gen = genInfo(d.generation_id);
    const f = d.flavor || {};
    const langNote = f.lang === 'zh-hant' ? '（繁体中文）' : (f.lang === 'en' ? '（英文原文）' : '');
    const facts = [
      ['世代', `第 ${gen.id} 世代 · ${gen.region_zh}`],
      ['图鉴描述版本', f.version ? f.version + langNote : '—'],
      ['捕获率', d.capture_rate != null ? `${d.capture_rate} / 255` : '—'],
      ['基础亲密度', d.base_happiness != null ? String(d.base_happiness) : '—'],
      ['成长速度', (d.growth_rate && d.growth_rate.zh) || '—'],
      ['蛋群', (d.egg_groups || []).map((g) => g.zh).join('、') || '—'],
      ['栖息地', (d.habitat && d.habitat.zh) || '未知'],
      ['基础经验值', d.base_experience != null ? String(d.base_experience) : '—'],
    ];
    return `<section class="block" aria-label="图鉴资料">
      <h3 class="block-title">图鉴资料</h3>
      <dl class="facts">${facts.map(([k, v]) => `<div class="fact"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </section>`;
  }

  function renderModal({ keepScroll = false } = {}) {
    const d = modal.detail;
    if (!d) return;
    stopAudio();
    const form = d.forms[modal.formIndex] || d.forms[0];
    const types = (form.types || []).map(typeInfo);
    const t1 = types[0] || typeInfo(0);
    const t2 = types[1] || types[0] || t1;
    const gen = genInfo(d.generation_id);
    const fav = isFav(d.id);
    const name = d.name_zh || d.name_en;
    const prevScroll = modalBody.scrollTop;
    const height = form.height != null ? (form.height / 10).toFixed(1) + ' m' : '—';
    const weight = form.weight != null ? (form.weight / 10).toFixed(1) + ' kg' : '—';
    const canPlay = Boolean(form.cry);

    modalBody.innerHTML = `<div class="detail" style="--tc1:${t1.color};--tc2:${t2.color}">
      <div class="detail-hero">
        <div class="detail-art-wrap">
          <span class="detail-watermark" aria-hidden="true">#${pad(d.id)}</span>
          <img class="detail-art" src="${esc(form.artwork || PLACEHOLDER)}" alt="${esc(name)}${form.is_default ? '' : ' ' + esc(form.label)}" decoding="async" data-fallback="${PLACEHOLDER}">
        </div>
        ${d.forms.length > 1 ? `<div class="form-switch" role="group" aria-label="切换形态">${d.forms.map((f, i) =>
          `<button type="button" class="form-chip${i === modal.formIndex ? ' is-active' : ''}" data-form="${i}" aria-pressed="${i === modal.formIndex}">${esc(f.label)}</button>`).join('')}</div>` : ''}
        <div class="detail-quick">
          <div class="quick"><b>${height}</b><span>身高</span></div>
          <div class="quick"><b>${weight}</b><span>体重</span></div>
          <div class="quick"><b>${form.base_experience != null ? form.base_experience : '—'}</b><span>基础经验</span></div>
        </div>
        <button type="button" class="cry-btn" data-cry="${esc(form.cry || '')}" ${canPlay ? '' : 'disabled'}>${ICON.sound}<span>${canPlay ? '播放叫声' : '暂无叫声'}</span></button>
      </div>
      <div class="detail-info">
        <div class="detail-head">
          <div class="detail-num"><span>#${pad(d.id)}</span><span class="gen-tag">第 ${gen.id} 世代 · ${esc(gen.region_zh)}</span></div>
          <div class="detail-title-row">
            <h2 class="detail-title" id="mTitle">${esc(name)}<small>${esc(d.name_en)}</small></h2>
            <button type="button" class="fav-btn${fav ? ' is-active' : ''}" data-fav="${d.id}" aria-pressed="${fav}">${ICON.heart}<span>${fav ? '已收藏' : '收藏'}</span></button>
          </div>
          <p class="detail-ja">${esc([d.name_ja, d.genus_zh].filter(Boolean).join(' · '))}</p>
          <div class="detail-badges">
            ${types.map((t) => badgeHtml(t.id, true)).join('')}
            ${d.is_legendary ? '<span class="tag-badge tag-legendary">传说宝可梦</span>' : ''}
            ${d.is_mythical ? '<span class="tag-badge tag-mythical">幻之宝可梦</span>' : ''}
          </div>
        </div>
        ${flavorHtml(d)}
        ${statsHtml(form)}
        ${abilitiesHtml(form)}
        ${evolutionHtml(d)}
        ${learnsetHtml(d, form)}
        ${factsHtml(d)}
        <div class="detail-nav">
          <button type="button" class="nav-btn prev" data-goto="${d.prev_id || ''}" ${d.prev_id ? '' : 'disabled'} aria-label="${d.prev_id ? '上一号：#'.concat(pad(d.prev_id)) : '已经是第一号'}">${ICON.arrowL}<span>#${d.prev_id ? pad(d.prev_id) : '——'} <small>上一号</small></span></button>
          <button type="button" class="nav-btn next" data-goto="${d.next_id || ''}" ${d.next_id ? '' : 'disabled'} aria-label="${d.next_id ? '下一号：#'.concat(pad(d.next_id)) : '已经是最后一号'}"><span>#${d.next_id ? pad(d.next_id) : '——'} <small>下一号</small></span>${ICON.arrowR}</button>
        </div>
      </div>
    </div>`;
    modalBody.scrollTop = keepScroll ? prevScroll : 0;
  }

  // ---- 叫声 ----
  function stopAudio() {
    if (audio) {
      try { audio.onended = null; audio.pause(); } catch { /* 忽略 */ }
      audio = null;
    }
    if (audioBtn) {
      audioBtn.classList.remove('is-playing');
      const label = audioBtn.querySelector('span');
      if (label) label.textContent = '播放叫声';
      audioBtn = null;
    }
  }
  function playCry(btn) {
    const url = btn.dataset.cry;
    if (!url) return;
    if (audio && audioBtn === btn && !audio.paused) { stopAudio(); return; }
    stopAudio();
    const a = new Audio(url);
    audio = a;
    audioBtn = btn;
    btn.classList.add('is-playing');
    const label = btn.querySelector('span');
    if (label) label.textContent = '停止播放';
    a.addEventListener('ended', () => { if (audio === a) stopAudio(); });
    a.play().catch(() => {
      if (audio === a) stopAudio();
      showToast('叫声播放失败，可能该形态暂无音频');
    });
  }

  // ------------------------------------------------------------------ 事件绑定
  function bindEvents() {
    // 搜索
    searchForm.addEventListener('submit', (e) => { e.preventDefault(); commitSearch(searchInput.value); });
    searchInput.addEventListener('input', () => {
      searchClear.hidden = !searchInput.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => commitSearch(searchInput.value), 280);
    });
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      searchClear.hidden = true;
      commitSearch('');
      searchInput.focus();
    });

    // 属性
    typeChips.addEventListener('click', (e) => {
      const btn = e.target.closest('.type-chip');
      if (!btn) return;
      const v = btn.dataset.type;
      state.type = v === '' ? null : Number(v);
      state.page = 1;
      syncControls();
      loadList();
    });
    // 世代
    genPills.addEventListener('click', (e) => {
      const btn = e.target.closest('.gen-pill');
      if (!btn) return;
      const v = btn.dataset.gen;
      state.gen = v === '' ? null : Number(v);
      state.page = 1;
      syncControls();
      loadList();
    });
    // 传说 / 幻之
    document.querySelectorAll('[data-special]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.special = state.special === btn.dataset.special ? null : btn.dataset.special;
        state.page = 1;
        syncControls();
        loadList();
      });
    });
    // 只看收藏
    favOnlyBtn.addEventListener('click', () => {
      state.favOnly = !state.favOnly;
      state.page = 1;
      syncControls();
      loadList();
    });
    // 排序
    sortSelect.addEventListener('change', () => {
      state.sort = SORT_COLORS_guard(sortSelect.value);
      state.page = 1;
      loadList();
    });
    // 重置
    resetBtn.addEventListener('click', resetFilters);
    emptyReset.addEventListener('click', () => {
      if (emptyReset.dataset.action === 'reload') { location.reload(); return; }
      resetFilters();
    });

    // 已选条件 chips
    activeFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-clear]');
      if (btn) clearFilter(btn.dataset.clear);
    });

    // 卡片点击（收藏 / 打开详情）
    grid.addEventListener('click', (e) => {
      const favBtn = e.target.closest('[data-fav]');
      if (favBtn) { toggleFav(favBtn.dataset.fav); return; }
      const openBtn = e.target.closest('[data-open]');
      if (openBtn) openPokemon(Number(openBtn.dataset.open), { push: true });
    });

    // 分页
    pager.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-page]');
      if (!btn || btn.disabled || btn.classList.contains('is-current')) return;
      const page = Number(btn.dataset.page);
      if (!Number.isInteger(page) || page < 1) return;
      state.page = page;
      loadList(true);
    });

    // 弹窗关闭（背景 / 关闭按钮）
    modalEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) closeModal();
    });

    // 升级招式：切换游戏版本（只更新招式表，保留下拉框焦点）
    modalBody.addEventListener('change', (e) => {
      const sel = e.target.closest('#vgSelect');
      if (!sel || !modal.detail) return;
      const d = modal.detail;
      const form = d.forms[modal.formIndex] || d.forms[0];
      const ls = learnsetFor(d, form);
      if (!ls || !ls.by_vg[sel.value]) return; // 忽略不属于当前形态的版本值
      modal.movesVg = sel.value;
      refreshMoves(d, ls);
    });

    // 弹窗内容点击
    modalBody.addEventListener('click', (e) => {
      const dcBtn = e.target.closest('.dc-pill');
      if (dcBtn && modal.detail) {
        modal.movesDc = dcBtn.dataset.dc;
        const form = modal.detail.forms[modal.formIndex] || modal.detail.forms[0];
        const ls = learnsetFor(modal.detail, form);
        if (ls) {
          refreshMoves(modal.detail, ls);
          modalBody.querySelectorAll('.dc-pill').forEach((b) => {
            const on = b.dataset.dc === modal.movesDc;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-pressed', String(on));
          });
        }
        return;
      }
      const formBtn = e.target.closest('[data-form]');
      if (formBtn) {
        modal.formIndex = Number(formBtn.dataset.form);
        renderModal({ keepScroll: true });
        return;
      }
      const evo = e.target.closest('[data-evo-id]');
      if (evo && !evo.disabled) {
        const id = Number(evo.dataset.evoId);
        if (id !== modal.id) openPokemon(id, { push: false });
        return;
      }
      const goto = e.target.closest('[data-goto]');
      if (goto && !goto.disabled && goto.dataset.goto) {
        openPokemon(Number(goto.dataset.goto), { push: false });
        return;
      }
      const cry = e.target.closest('[data-cry]');
      if (cry) { playCry(cry); return; }
      const fav = e.target.closest('[data-fav]');
      if (fav) { toggleFav(fav.dataset.fav); return; }
      if (e.target.closest('[data-retry]')) fetchDetail(modal.id);
    });

    // 浏览器前进 / 后退
    window.addEventListener('popstate', () => {
      const route = parseRoute();
      if (route.name === 'pokemon') {
        showModal(route.id);
      } else {
        modal.pushed = false;
        if (modal.open) hideModal();
        if (route.params) {
          applyQuery(route.params);
          loadList();
        }
      }
    });

    // 键盘
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.open) {
        e.preventDefault();
        closeModal();
        return;
      }
      if (modal.open) {
        if (modal.detail && !e.altKey && !e.ctrlKey && !e.metaKey && !e.target.closest('input, textarea, select')) {
          if (e.key === 'ArrowLeft' && modal.detail.prev_id) { e.preventDefault(); openPokemon(modal.detail.prev_id, { push: false }); }
          else if (e.key === 'ArrowRight' && modal.detail.next_id) { e.preventDefault(); openPokemon(modal.detail.next_id, { push: false }); }
        }
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const t = e.target;
        const tag = t && t.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !(t && t.isContentEditable)) {
          e.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
      }
    });

    // 图片加载失败 → 占位图
    document.addEventListener('error', (e) => {
      const img = e.target;
      if (img && img.tagName === 'IMG' && img.dataset.fallback && img.src !== img.dataset.fallback) {
        img.src = img.dataset.fallback;
      }
    }, true);
  }

  // 排序值兜底（避免异常值传给后端）
  function SORT_COLORS_guard(v) { return SORT_VALUES.includes(v) ? v : 'id'; }

  // ------------------------------------------------------------------ 启动
  async function init() {
    bindEvents();
    try {
      const res = await fetch('data/meta.json');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      meta = await res.json();
    } catch (e) {
      grid.innerHTML = '';
      setBusy(false);
      empty.hidden = false;
      emptyTitle.textContent = '无法加载图鉴数据';
      emptyText.textContent = '请确认页面与 data/ 目录位于同一位置，或检查网络后刷新重试。';
      emptyReset.textContent = '重新加载';
      emptyReset.dataset.action = 'reload';
      resultInfo.textContent = '无法加载图鉴数据';
      return;
    }
    buildTypeMap();
    renderStatic();
    const route = parseRoute();
    if (route.name === 'pokemon') {
      applyQuery(new URLSearchParams());
      loadList();
      showModal(route.id);
    } else {
      applyQuery(route.params);
      loadList();
    }
  }

  init();

  // 注册 Service Worker（PWA：离线缓存 / 可安装）
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* 忽略注册失败 */ });
    });
  }
})();
