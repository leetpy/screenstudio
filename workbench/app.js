import { renderComponents } from './components.js';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeCssColor = (c) => (/^#[0-9a-fA-F]{3,8}$|^(?:rgb|hsl)a?\([0-9.,%\s]+\)$/.test(String(c || '').trim()) ? String(c).trim() : '#888888');

// Automatically attach per-startup local workbench CSRF token (`X-SB-Token`) to same-origin local mutations (REM-07)
if (typeof window !== 'undefined' && window.__SB_CSRF__) {
  const _origFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const urlStr = typeof input === 'string' ? input : input?.url || '';
    const method = String(init?.method || 'GET').toUpperCase();
    if ((urlStr.startsWith('/api/') || urlStr.startsWith(location.origin + '/api/')) && method !== 'GET' && method !== 'HEAD') {
      const headers = new Headers(init.headers || {});
      if (!headers.has('x-sb-token')) headers.set('x-sb-token', window.__SB_CSRF__);
      return _origFetch(input, { ...init, headers });
    }
    return _origFetch(input, init);
  };
}
const safeAvatarUrl = (s) => {
  try {
    const u = new URL(String(s || ''));
    if (u.protocol !== 'https:') return '';
    if (u.hostname.endsWith('.googleusercontent.com') || u.hostname === 'avatars.githubusercontent.com') {
      return u.toString();
    }
    return '';
  } catch {
    return '';
  }
};

const IS_PUBLIC_DEMO = !!window.__APPBENCH_STATIC__ || new URLSearchParams(location.search).get('mode') === 'public';

let state = null;
let view = 'gallery'; // 'gallery' | 'detail' | 'motion' | 'project' | 'system' | 'agent'
let activeAgent = 'codex';
let agDirEdited = false;
let cat = '全部';
let mcat = '全部';
let motions = [];
let motionRevision = 0;
let styleRevision = 0;
let galleryScroll = 0;
let detailData = null; // { style, screens, isShowcase }
let cloudProjects = [];
let cloudActiveProject = null;
let cloudMaxProjects = 1;
let cloudProjectsLoaded = false;
let cloudLoading = false;
let sharedProjectData = null; // { slug, name, style, screens, shareToken }
let defaultEmptyHtml = '';
let zoom = Number(localStorage.getItem('ab-zoom')) || 0.7;
let commenting = false;
let pending = null;
const frames = new Map(); // key -> { el, iframe, src }

/* ---------- data ---------- */
let prevScreenCount = -1;
async function load() {
  state = await (await fetch('/api/state')).json();
  const curCount = state?.screens?.length || 0;
  // 本地工作台：当首次从 0 屏生成出新页面时，自动切到「我的项目」多屏画布实时展示
  if (!IS_PUBLIC_DEMO && prevScreenCount === 0 && curCount > 0 && view === 'gallery' && !location.hash) {
    view = 'project';
  }
  prevScreenCount = curCount;
  if (!IS_PUBLIC_DEMO) renderAuthUi();
  render();
}
let loadTimer = 0;
const reload = () => { clearTimeout(loadTimer); loadTimer = setTimeout(load, 80); };

async function openDetail(styleId) {
  if (view === 'gallery') galleryScroll = $('#stage').scrollTop;
  detailData = await (await fetch(`/api/showcase/${encodeURIComponent(styleId)}`)).json();
  view = 'detail';
  $('#stage').scrollTo({ top: 0, left: 0 });
  render();
}

function backToGallery() {
  const plat = detailData?.style?.platform;
  document.body.classList.remove('is-watch-detail', 'is-fold-detail', 'is-fold-wide-detail', 'is-desk-detail', 'is-web-detail');
  view = plat && plat !== 'mobile' && WIDE_CHANNELS[plat] ? plat : 'gallery';
  const backHash = '#' + view;
  if (location.hash !== backHash) history.replaceState(null, '', `${location.pathname}${location.search}${backHash}`);
  render();
  if (view === 'gallery') requestAnimationFrame(() => $('#stage').scrollTo({ top: galleryScroll, left: 0 }));
}

function moveGlider(box) {
  if (!box || box.hidden) return;
  let g = box.querySelector(':scope > .glider');
  if (!g) { g = document.createElement('span'); g.className = 'glider'; box.prepend(g); }
  const act = box.querySelector('.is-on');
  if (!act) return;
  g.style.width = `${act.offsetWidth}px`;
  g.style.transform = `translateX(${act.offsetLeft}px)`;
}

async function copyMyCloudSyncToken() {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  if (!cloudAccount?.cloudSyncToken && authAccessToken) {
    await fetchCloudAccount();
  }
  const tok = cloudAccount?.cloudSyncToken;
  if (!tok) {
    openAuthModal();
    return;
  }
  try { await navigator.clipboard.writeText(tok); } catch {}
  toast(
    en
      ? 'Cloud sync token copied ✓ Paste it in your local workbench or AI Agent!'
      : '云同步口令已复制 ✓ 粘贴到本地工作台或发给 AI Agent 即可绑定！',
  );
}

async function fetchCloudProjects(slug = '') {
  if (!IS_PUBLIC_DEMO || !authAccessToken || !currentUser) return;
  cloudLoading = true;
  if (view === 'project') renderCloudEmptyState();
  try {
    const q = slug ? `?slug=${encodeURIComponent(slug)}` : '';
    const r = await fetch(`/api/pro/projects${q}`, {
      headers: { authorization: `Bearer ${authAccessToken}` },
    });
    const d = await r.json().catch(() => null);
    if (r.ok && d?.ok) {
      cloudProjects = Array.isArray(d.projects) ? d.projects : [];
      cloudActiveProject = d.project || null;
      cloudMaxProjects = Number(d.maxProjects || 1);
      cloudProjectsLoaded = true;
    }
  } catch {}
  cloudLoading = false;
  if (view === 'project' && state) render();
}

async function openSharedProject(shareToken) {
  const tok = String(shareToken || '').trim();
  if (!tok) return;
  try {
    const r = await fetch(`/api/pro/projects?share=${encodeURIComponent(tok)}`);
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok || !d.project) {
      toast(d?.error || (abLang === 'en' ? 'Shared project not found or removed.' : '未找到该分享项目，可能已被删除'));
      return;
    }
    sharedProjectData = d.project;
    view = 'share';
    $('#stage')?.scrollTo({ top: 0, left: 0 });
    if (state) render();
  } catch {
    toast(abLang === 'en' ? 'Failed to load shared project.' : '加载分享项目失败，请稍后重试');
  }
}

function restoreDefaultEmpty() {
  const emptyEl = $('#empty');
  if (!emptyEl) return;
  if (!defaultEmptyHtml) defaultEmptyHtml = emptyEl.innerHTML;
  else if (emptyEl.dataset.cloudMode === '1') {
    emptyEl.innerHTML = defaultEmptyHtml;
    emptyEl.dataset.cloudMode = '0';
  }
}

function renderCloudEmptyState() {
  const emptyEl = $('#empty');
  if (!emptyEl) return;
  if (!defaultEmptyHtml) defaultEmptyHtml = emptyEl.innerHTML;
  emptyEl.dataset.cloudMode = '1';
  const en = typeof abLang !== 'undefined' && abLang === 'en';

  if (!currentUser) {
    emptyEl.innerHTML = `<div class="empty-in">
      <span class="t-eyebrow">CLOUD WORKSPACE</span>
      <p class="sec-h2">${en ? 'Cloud Project Sync & Live Share' : '多屏项目云端同步与分享'}</p>
      <ol class="steps">
        <li><b>${en ? '1 Free Cloud Project Included' : '免费版支持同步 1 个项目'}</b><span>${en ? 'Sign in for free to sync 1 multi-screen project (up to 8 screens) and generate a live share link.' : '免费登录官网账号即可同步 1 个多屏项目（最多 8 屏），一键生成免登录在线分享链接。'}</span></li>
        <li><b>${en ? '1-Click Sync from Local or Agent' : '本地工作台 / AI Agent 一键上传'}</b><span>${en ? 'Click "☁️ Sync Cloud" in your local workbench or ask your Agent to call sync_cloud_project.' : '在本地工作台点击「☁️ 同步云端」，或让 Cursor / Claude Code / Codex 调用 sync_cloud_project 即可上传。'}</span></li>
      </ol>
      <div class="cloud-empty-acts">
        <button type="button" class="cloud-cta-btn is-primary" data-cloud-act="signin">${en ? 'Sign in Free (1 Project)' : '免费登录开启云空间'}</button>
      </div>
    </div>`;
    return;
  }

  if (cloudLoading && !cloudProjectsLoaded) {
    emptyEl.innerHTML = `<div class="empty-in">
      <span class="t-eyebrow">SYNCING</span>
      <p class="sec-h2">${en ? 'Loading Cloud Projects…' : '正在同步你的云端项目…'}</p>
    </div>`;
    return;
  }

  const maxQuota = cloudMaxProjects;
  const syncPrompt = en
    ? 'Call sync_cloud_project to sync my current project to ScreenStudio Cloud.'
    : '请调用 sync_cloud_project 将当前项目同步到官网云空间';
  emptyEl.innerHTML = `<div class="empty-in">
    <span class="t-eyebrow">CLOUD · 0 / ${maxQuota}</span>
    <p class="sec-h2">${en ? 'Your Cloud Workspace is Ready' : '你的个人云端空间已就绪'}</p>
    <ol class="steps">
      <li><b>${en ? 'Step 1 · Copy Your Cloud Sync Token' : '第 1 步 · 复制你的专属云同步口令'}</b><span>${en ? 'Paste it once in your local workbench (or give it to your AI Agent) to link this account.' : '首次使用只需复制下方口令，在本地工作台或对话中绑定一次即可长期生效。'}</span></li>
      <li><b>${en ? 'Step 2 · Sync from Local or AI Agent' : '第 2 步 · 本地点击「☁️ 同步云端」或发给 AI'}</b>
        <div class="code"><pre>${esc(syncPrompt)}</pre><button class="copy" type="button" data-cloud-copy="${esc(syncPrompt)}">${en ? 'Copy' : '复制'}</button></div>
      </li>
    </ol>
    <div class="cloud-empty-acts">
      <button type="button" class="cloud-cta-btn is-primary" data-cloud-act="copy-token">${en ? '📋 Copy Cloud Sync Token' : '📋 复制本地云同步口令'}</button>
    </div>
  </div>`;
}

$('#empty')?.addEventListener('click', async (e) => {
  const actBtn = e.target.closest('button[data-cloud-act]');
  if (actBtn) {
    if (actBtn.dataset.cloudAct === 'signin') openAuthModal();
    else if (actBtn.dataset.cloudAct === 'copy-token') copyMyCloudSyncToken();
    return;
  }
  const copyBtn = e.target.closest('button[data-cloud-copy]');
  if (copyBtn) {
    try { await navigator.clipboard.writeText(copyBtn.dataset.cloudCopy || ''); } catch {}
    toast(abLang === 'en' ? 'Sync prompt copied ✓' : '同步指令已复制，直接发给 Agent 即可 ✓');
  }
});

function render() {
  if (!state) return;
  const detailPlat = view === 'detail' ? (detailData?.style?.platform || 'mobile') : '';
  const activeMode = view === 'detail'
    ? (detailPlat && detailPlat !== 'mobile' && WIDE_CHANNELS[detailPlat] ? detailPlat : 'gallery')
    : (view === 'share' ? 'project' : view);
  document.querySelectorAll('#mode button[data-m]').forEach((b) =>
    b.classList.toggle('is-on', b.dataset.m === activeMode),
  );
  document.querySelectorAll('#mode .sb-tree').forEach((tree) => {
    const active = Boolean(tree.querySelector('button[data-m].is-on'));
    tree.classList.toggle('has-active', active);
    if (active && !tree.classList.contains('is-open')) {
      tree.classList.add('is-open');
      const head = tree.querySelector('.sb-tree-head');
      if (head) head.setAttribute('aria-expanded', 'true');
    }
  });
  requestAnimationFrame(() => moveGlider($('#mode')));

  const activeCloudScreens = IS_PUBLIC_DEMO ? (cloudActiveProject?.screens || []) : [];
  const hasProjectRail = IS_PUBLIC_DEMO
    ? view === 'project' && Boolean(currentUser) && activeCloudScreens.length > 0
    : view === 'project' && state.screens.length > 0;

  // top bar center & tools
  const isRail = hasProjectRail || view === 'detail' || view === 'share';
  const canAnnotate = (!IS_PUBLIC_DEMO && view === 'project') || (IS_PUBLIC_DEMO && (hasProjectRail || view === 'share'));
  document.body.classList.toggle('is-rail-view', isRail);
  if (view !== 'detail') document.body.classList.remove('is-watch-detail', 'is-fold-detail', 'is-fold-wide-detail', 'is-desk-detail', 'is-web-detail');
  const showProjBar = IS_PUBLIC_DEMO ? (view === 'project' && Boolean(currentUser) && cloudProjects.length > 0) : (view === 'project' || view === 'system');
  const isDetailView = view === 'detail' || view === 'share';
  const isWideView = view === 'watch' || view === 'fold' || view === 'dashboard' || view === 'web' || view === 'game' || view === 'datascreen';
  const isSectionBarView = isWideView || view === 'agent' || (view === 'project' && !showProjBar);
  if ($('#galleryTopBar')) $('#galleryTopBar').hidden = view !== 'gallery';
  if ($('#motionTopBar')) $('#motionTopBar').hidden = view !== 'motion';
  if ($('#sectionTopBar')) $('#sectionTopBar').hidden = !isSectionBarView;
  $('#cats').hidden = view !== 'gallery';
  $('#detailBar').hidden = !isDetailView;
  $('#projBar').hidden = !showProjBar;
  if (view === 'project' && !showProjBar) {
    const en = typeof abLang !== 'undefined' && abLang === 'en';
    setSectionTopBar({ title: en ? 'My Projects' : '我的项目' });
  } else if (view === 'agent') {
    const en = typeof abLang !== 'undefined' && abLang === 'en';
    setSectionTopBar({ title: en ? 'Connect AI Agent' : '接入 AI Agent', showDir: true });
  }
  $('#canvasBar').hidden = !isRail;
  if (!isRail) clearSelectedScreens();
  else syncSelectionUI();
  if (!isRail) { exitLive(); closePinPop(); if ($('#zoomMenu')) $('#zoomMenu').hidden = true; if ($('#qrPop')) { $('#qrPop').hidden = true; $('#qrBtn')?.setAttribute('aria-expanded', 'false'); } }
  if (!canAnnotate) {
    if (commenting) setCommenting(false);
    if (!$('#drawer').hidden) setDrawer(false);
  } else if (IS_PUBLIC_DEMO) {
    state.feedback = loadCloudFeedback();
  }
  $('#commentBtn').hidden = !canAnnotate;
  $('#qrBtn').hidden = !isRail;
  $('#fbBtn').hidden = !canAnnotate;

  if ($('#copyStyleBtn')) {
    $('#copyStyleBtn').hidden = view === 'share';
    $('#copyStyleBtn').textContent = (typeof abLang !== 'undefined' && abLang === 'en') ? 'Copy Code' : '复制源码';
  }

  // main stage sections
  $('#gallery').hidden = view !== 'gallery';
  $('#componentBar').hidden = $('#components').hidden = view !== 'components';
  $('#motionSec').hidden = view !== 'motion';
  $('#system').hidden = view !== 'system';
  if ($('#agentSec')) $('#agentSec').hidden = view !== 'agent';
  if ($('#wideSec')) $('#wideSec').hidden = !isWideView;
  if (view === 'gallery') {
    $('#rail').hidden = true;
    $('#empty').hidden = true;
    renderCats();
    renderGallery();
  } else if (isWideView) {
    $('#rail').hidden = true;
    $('#empty').hidden = true;
    renderWideChannelView(view);
  } else if (view === 'components') {
    $('#rail').hidden = $('#empty').hidden = true;
    renderComponents(abLang === 'en');
  } else if (view === 'motion') {
    $('#rail').hidden = true;
    $('#empty').hidden = true;
    renderMotions();
  } else if (view === 'agent') {
    $('#rail').hidden = true;
    $('#empty').hidden = true;
    renderAgentHub();
  } else if (view === 'share' && sharedProjectData) {
    const en = typeof abLang !== 'undefined' && abLang === 'en';
    $('#empty').hidden = true;
    $('#detailName').textContent = sharedProjectData.name || 'Shared Project';
    $('#detailEn').textContent = en
      ? `${sharedProjectData.screens?.length || 0} screens · Shared Live Preview`
      : `共 ${sharedProjectData.screens?.length || 0} 屏 · 云端公开预览`;
    $('#applyBtn').textContent = en ? 'Copy Link' : '复制链接';
    renderRail(sharedProjectData.screens || [], {
      isProject: false,
      styleId: sharedProjectData.style || 'calm',
      isShowcase: false,
      cloudKey: `share:${sharedProjectData.shareToken || sharedProjectData.slug}:${sharedProjectData.updatedAt || ''}`,
    });
  } else if (view === 'detail' && detailData) {
    const en = typeof abLang !== 'undefined' && abLang === 'en';
    const ds = detailData.style;
    $('#detailName').textContent = en ? (ds.en || ds.name) : ds.name;
    $('#detailEn').textContent = en
      ? (STYLE_SCENE_EN[ds.id] || ds.category || '')
      : (ds.en || '');
    $('#applyBtn').textContent = state.style === ds.id
      ? (en ? 'Applied' : '已应用')
      : (en ? 'Apply Style' : '应用风格');
    document.body.classList.toggle('is-watch-detail', ds.platform === 'watch');
    document.body.classList.toggle('is-fold-detail', ds.platform === 'fold' && ds.viewport !== '1180x900');
    document.body.classList.toggle('is-fold-wide-detail', ds.platform === 'fold' && ds.viewport === '1180x900');
    document.body.classList.toggle('is-desk-detail', ['dashboard', 'game', 'datascreen'].includes(ds.platform));
    document.body.classList.toggle('is-web-detail', ds.platform === 'web');
    renderRail(detailData.screens, {
      isProject: false,
      styleId: ds.id,
      isShowcase: detailData.isShowcase,
      openLiveInTab: ds.platform === 'dashboard' && detailData.isShowcase,
    });
    if (ds.platform === 'web' && !commenting) {
      const firstWebFrame = railEl.querySelector('.phone');
      if (firstWebFrame && !firstWebFrame.classList.contains('is-live')) setLive(firstWebFrame, true);
    }
  } else if (view === 'project') {
    const en = typeof abLang !== 'undefined' && abLang === 'en';
    if (IS_PUBLIC_DEMO) {
      if ($('#projStyleBtn')) $('#projStyleBtn').hidden = true;
      if ($('#projNewQuickBtn')) $('#projNewQuickBtn').hidden = true;
      if (currentUser && !cloudProjectsLoaded && !cloudLoading && authAccessToken) {
        fetchCloudProjects();
      }
      if (!currentUser || !cloudActiveProject || !(cloudActiveProject.screens?.length > 0)) {
        $('#rail').hidden = true;
        $('#empty').hidden = false;
        renderCloudEmptyState();
      } else {
        $('#proj').textContent = cloudActiveProject.name;
        if ($('#projScreenCnt')) {
          $('#projScreenCnt').textContent = en
            ? `${cloudActiveProject.screens.length} scr`
            : `${cloudActiveProject.screens.length} 屏`;
        }
        if ($('#projCloudSyncBtn')) {
          $('#projCloudSyncBtn').hidden = false;
          $('#projCloudSyncBtn').textContent = en ? 'Sync Token' : '同步口令';
        }
        if ($('#projShareBtn')) {
          $('#projShareBtn').hidden = !cloudActiveProject.shareUrl;
          $('#projShareBtn').textContent = en ? 'Share' : '分享';
        }
        renderProjectPop();
        renderRail(cloudActiveProject.screens, {
          isProject: false,
          styleId: cloudActiveProject.style || 'calm',
          isShowcase: false,
          cloudKey: `cloud:${cloudActiveProject.slug}:${cloudActiveProject.updatedAt || ''}`,
        });
      }
    } else {
      restoreDefaultEmpty();
      const cur = state.styles.find((s) => s.id === state.style);
      $('#proj').textContent = state.project;
      if ($('#projScreenCnt')) $('#projScreenCnt').textContent = en ? `${state.screens.length} scr` : `${state.screens.length} 屏`;
      if ($('#projStyleBtn')) {
        $('#projStyleBtn').hidden = false;
        $('#projStyleBtn').innerHTML = `<span class="sw">${(cur?.swatch || []).map((c) => `<i style="background:${safeCssColor(c)}"></i>`).join('')}</span>${esc(en ? cur?.en || cur?.name || state.style : cur?.name || state.style)}`;
      }
      if ($('#projNewQuickBtn')) $('#projNewQuickBtn').hidden = false;
      if ($('#projCloudSyncBtn')) {
        $('#projCloudSyncBtn').hidden = state.screens.length === 0;
        $('#projCloudSyncBtn').textContent = en ? 'Sync Cloud' : '同步云端';
      }
      if ($('#projShareBtn')) {
        $('#projShareBtn').hidden = !state.cloudShareUrl;
        $('#projShareBtn').textContent = en ? 'Share' : '分享';
      }
      renderProjectPop();
      document.body.classList.toggle('is-desk-detail', cur?.platform === 'dashboard');
      document.body.classList.toggle('is-web-detail', cur?.platform === 'web');
      renderRail(state.screens, { isProject: true, styleId: state.style, isShowcase: false });
    }
  } else if (view === 'system') {
    $('#rail').hidden = true;
    $('#empty').hidden = true;
    const cur = state.styles.find((s) => s.id === state.style);
    const en = typeof abLang !== 'undefined' && abLang === 'en';
    $('#proj').textContent = state.project;
    if ($('#projScreenCnt')) $('#projScreenCnt').textContent = en ? `${state.screens.length} scr` : `${state.screens.length} 屏`;
    $('#projStyleBtn').innerHTML = `<span class="sw">${(cur?.swatch || []).map((c) => `<i style="background:${safeCssColor(c)}"></i>`).join('')}</span>${esc(en ? cur?.en || cur?.name || state.style : cur?.name || state.style)} · ${en ? 'Style' : '换风格'}`;
    renderProjectPop();
    renderSystem();
  }

  renderFeedback();
  $('#mcpCfg').textContent = `screenstudio setup --dir ${state.dir || './design'}`;
}

const WIDE_CHANNELS = {
  watch: {
    zhTitle: '手表超小屏',
    enTitle: 'Watch & Micro-Screens',
    vp: '410 × 502 · Apple Watch / Wearable',
    zhDesc: '面向 Apple Watch、智能手环与硬件旋钮屏的超小屏交互设计系统——纯黑 OLED 省电基底、一眼可读圆环指标与大触控热区规范。',
    enDesc: 'Micro-screen UI systems for Apple Watch, wearables, and hardware dials—true-black OLED surfaces, glanceable rings, and generous tap targets.',
    zhPillars: [
      ['一眼可读（Glanceable）', '大号等宽数字、环形进度与高对比状态色'],
      ['纯黑 OLED 与表冠节奏', '边缘零裁切、圆角同心与 Digital Crown 滚动层级'],
      ['高频微交互场景', '运动监测、心率血氧、播控、提醒与快捷表盘组件'],
    ],
    enPillars: [
      ['Glanceable Hierarchy', 'Large tabular numerals, activity rings & high-contrast accents'],
      ['True-Black OLED & Crown', 'Concentric corners, edge-safe margins & crown scroll snaps'],
      ['Core Wearable Loops', 'Workouts, health vitals, media controls, timers & complications'],
    ],
  },
  fold: {
    zhTitle: '折叠屏 Duo',
    enTitle: 'iPhone Duo / Foldable',
    vp: '375 × 560 闭合外屏 ↔ 760 × 560 展开双栏',
    zhDesc: '面向 iPhone Duo 与阔折叠形态的双屏设计系统——合上是单手速用的精致外屏，展开自动延展为双栏工作台与立体收纳空间。',
    enDesc: 'Dual-form UI systems crafted for iPhone Duo & wide foldables—glanceable cover screen when folded, seamless split-view workspace when unfolded.',
    zhPillars: [
      ['开合态连续性', '闭合外屏与展开内屏共享视觉锚点，状态丝滑延展不割裂'],
      ['阔折叠双栏排版', '拒绝生硬拉伸，展开即变左目录右画布、左控台右详情'],
      ['中轴与物理质感', '兼顾铰链折痕视觉留白、双屏手势热区与拟物互动创意'],
    ],
    enPillars: [
      ['Fold-to-Unfold Continuity', 'Shared visual anchors transition smoothly between cover & inner screens'],
      ['Wide Split-View Layouts', 'Master-detail & dual-pane ergonomics instead of stretched mobile screens'],
      ['Hinge-Safe Ergonomics', 'Center-crease safe zones, thumb reachability & playful physical metaphors'],
    ],
  },
  dashboard: {
    zhTitle: 'SaaS 后台',
    enTitle: 'SaaS Dashboards',
    vp: '1440 × 900 · Desktop / iPad',
    zhDesc: '面向 AI 应用、财务运营与团队协作的 Soft Bento 叙事型仪表盘设计系统——告别死板后台表格，让关键指标与异常归因一眼可读。',
    enDesc: 'Soft Bento narrative analytics & operations dashboards for AI SaaS—built for clarity, hierarchy, and actionable insights.',
    zhPillars: [
      ['叙事型数据卡片', '瀑布图、趋势微图与自然语言归因结论'],
      ['AI 洞察焦点卡', '克制黑白灰底色 + 单张氛围渐变结论卡'],
      ['完整多页结构', '概览、明细、筛选抽屉与空状态全套规范'],
    ],
    enPillars: [
      ['Narrative Analytics', 'Waterfall breakdowns, sparklines & plain-language insights'],
      ['AI Focus Card', 'Restrained neutral canvas anchored by one gradient hero card'],
      ['Multi-Page Flows', 'Overview, drilldowns, filter drawers & empty states'],
    ],
  },
  web: {
    zhTitle: '网站设计',
    enTitle: 'Website Systems',
    vp: '1440 × 900 · Desktop & Mobile',
    zhDesc: '高转化 SaaS 官网、品牌叙事落地页与产品发布页设计系统——直接交给 AI 复刻整站视觉节奏与排版比例。',
    enDesc: 'High-conversion SaaS landing pages, editorial brand sites, and launch pages ready for AI code generation.',
    zhPillars: [
      ['首屏视觉节奏', '大字排印、产品展台与清晰 CTA 动线'],
      ['模块化分节规范', '功能 Bento、对比表、客户背书与定价区'],
      ['响应式断点体系', '桌面宽屏与移动端一致的留白和层级'],
    ],
    enPillars: [
      ['Hero Rhythm', 'Editorial typography, product stages & clear CTA hierarchy'],
      ['Modular Sections', 'Feature Bento grids, comparisons, proof & pricing'],
      ['Responsive Tokens', 'Consistent spacing and scale from desktop to mobile'],
    ],
  },
  game: {
    zhTitle: '游戏 UI',
    enTitle: 'Game UI Systems',
    vp: '1920 × 1080 · 16:9 Landscape',
    zhDesc: '覆盖大厅主界面、角色养成、背包仓库、抽卡与战斗 HUD 的成套游戏界面视觉规范，支持二次元、赛博与暗黑奇幻风格。',
    enDesc: 'Complete 16:9 game UI systems covering lobby, inventory, character stats, gacha, and live combat HUD.',
    zhPillars: [
      ['强风格化材质', '金属斜切、发光描边与半透明战术玻璃'],
      ['高频系统全覆盖', '主大厅、背包、任务战令、商城与弹窗'],
      ['清晰信息层级', '高密度数值下的可读性与状态反馈规范'],
    ],
    enPillars: [
      ['Stylized Surfaces', 'Beveled frames, tactical glass & crisp energy accents'],
      ['Core Loops', 'Lobby, inventory, battle pass, shop & modal dialogs'],
      ['HUD Readability', 'High-density stat legibility and state feedback'],
    ],
  },
  datascreen: {
    zhTitle: '数据大屏',
    enTitle: 'Data Screens',
    vp: '1920 × 1080 · Command Center',
    zhDesc: '智慧园区、工业能源、实时监控与大促指挥中心专用 16:9 沉浸式数据大屏视觉系统，高对比度暗色光效与模块化图表栅格。',
    enDesc: '16:9 real-time command centers for operations, energy, smart factories, and executive live monitoring.',
    zhPillars: [
      ['三栏指挥栅格', '主视觉态势中枢 + 左右 KPI 与实时告警流'],
      ['深空光效色板', '克制青蓝/琥珀告警色，长看不刺眼'],
      ['大屏图表组件', 'KPI 翻牌器、拓扑关系、热力与趋势面板'],
    ],
    enPillars: [
      ['Command Grid', 'Center focal map/stage flanked by KPIs and live alerts'],
      ['Balanced Dark Palette', 'Restrained cyan/amber accents built for 24/7 displays'],
      ['Widget Library', 'Live counters, gauges, status lists & trend charts'],
    ],
  },
};

function setSectionTopBar({ title = '', sub = '', count = '', showDir = false } = {}) {
  const tEl = $('#sectionTopTitle');
  const sEl = $('#sectionTopSub');
  const sepEl = $('#sectionTopSep');
  const cEl = $('#sectionTopCount');
  const dEl = $('#topAgDirBox');
  if (tEl) tEl.textContent = title;
  if (sEl) { sEl.textContent = sub; sEl.hidden = !sub; }
  if (sepEl) sepEl.hidden = !sub;
  if (cEl) { cEl.textContent = count; cEl.hidden = !count; }
  if (dEl) dEl.hidden = !showDir;
}

function renderWideChannelView(channel) {
  const box = $('#wideSec');
  if (!box) return;
  const cfg = WIDE_CHANNELS[channel] || WIDE_CHANNELS.dashboard;
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const title = en ? cfg.enTitle : cfg.zhTitle;
  const desc = en ? cfg.enDesc : cfg.zhDesc;
  const pillars = en ? cfg.enPillars : cfg.zhPillars;

  const channelStyles = sortedStyles((state?.styles || []).filter((s) => s.platform === channel));
  if (channelStyles.length > 0) {
    const isWatch = channel === 'watch';
    const isFold = channel === 'fold';
    const isWeb = channel === 'web';
    const isDesk = ['dashboard', 'game', 'datascreen'].includes(channel);
    if (isWeb) {
      setSectionTopBar({
        title,
        sub: en ? 'Live Motion Preview · Click any card for full-length interactive UI' : '动态效果实时巡演 · 点进卡片查看完整长网页 UI 与源码',
        count: en ? `${channelStyles.length} Sites` : `${channelStyles.length} 套`,
      });
      box.innerHTML = `
        <div class="web-grid" id="wideGrid">
          ${channelStyles.map((s, i) => {
            const coverName = s.cover ? String(s.cover).replace(/\.html$/i, '') : '01-fullpage';
            const src = `/showcase/${encodeURIComponent(s.id)}/${encodeURIComponent(coverName)}.html?reel=1`;
            const titlePrimary = en ? (s.en || s.name) : s.name;
            const catTxt = en ? (s.category || 'Landing Page') : (s.category || '动效官网');
            const copyLabel = en ? 'Copy' : '复制';
            return `<article class="web-card gcard" data-id="${esc(s.id)}" style="--i:${i}">
              <div class="web-stage">
                <div class="web-vp">
                  <iframe sandbox="allow-scripts" src="${esc(src)}" loading="lazy" tabindex="-1" title="${esc(titlePrimary)}"></iframe>
                </div>
                <span class="web-live-pill">LIVE MOTION</span>
              </div>
              <div class="web-bar">
                <b class="web-title">${esc(titlePrimary)}</b>
                <span class="web-cat">${esc(catTxt)}</span>
                <button class="web-copy-btn" type="button" data-copy-style="${esc(s.id)}">${esc(copyLabel)}</button>
              </div>
            </article>`;
          }).join('')}
        </div>`;
      const syncWebScale = () => {
        box.querySelectorAll('.web-vp').forEach((vp) => {
          const w = vp.clientWidth;
          if (w) vp.style.setProperty('--web-s', String(w / 1280));
        });
      };
      requestAnimationFrame(syncWebScale);
      window.addEventListener('resize', syncWebScale, { passive: true });
      box.querySelector('#wideGrid')?.addEventListener('click', (e) => {
        const copyBtn = e.target.closest('button[data-copy-style]');
        if (copyBtn) { e.stopPropagation(); copyStylePrompt(copyBtn.dataset.copyStyle, '', copyBtn); return; }
        const card = e.target.closest('.web-card');
        if (card) openDetail(card.dataset.id);
      });
      return;
    }
    setSectionTopBar({
      title,
      sub: cfg.vp || '',
      count: en ? `${channelStyles.length} Systems` : `${channelStyles.length} 套`,
    });
    box.innerHTML = `
      <div class="${isDesk || isFold ? 'wide-grid' : 'grid'}" id="wideGrid">
        ${channelStyles.map((s, i) => {
          const coverName = s.cover ? String(s.cover).replace(/\.html$/i, '') : '';
          const src = coverName ? (s.coverUrl || `/showcase/${encodeURIComponent(s.id)}/${encodeURIComponent(coverName)}.html`) : '';
          const titlePrimary = en ? (s.en || s.name) : s.name;
          const sceneTxt = en ? (STYLE_SCENE_EN[s.id] || s.en || s.category) : (s.scene || s.en);
          const scCount = s.showcaseCount || s.screens || 4;
          const pagesLabel = en ? `${scCount}p` : `${scCount} 页`;
          const copyLabel = en ? 'Copy' : '复制';
          const isFoldWide = isFold && s.viewport === '1180x900';
          const devHtml = isWatch
            ? `<div class="watch-dev"><div class="watch-bezel">${s.previewImg ? `<img class="preview-shot" src="${esc(s.previewImg)}" width="410" height="502" loading="lazy" decoding="async" alt="${esc(titlePrimary)}">` : src ? `<iframe sandbox="allow-scripts" src="${esc(src)}" loading="lazy" tabindex="-1" title="${esc(titlePrimary)}"></iframe>` : ''}</div></div>`
            : isFoldWide
              ? `<div class="fold-wide-dev"><div class="fold-wide-vp">${s.previewImg ? `<img class="preview-shot" src="${esc(s.previewImg)}" width="1180" height="900" loading="lazy" decoding="async" alt="${esc(titlePrimary)}">` : src ? `<iframe sandbox="allow-scripts" src="${esc(src)}" loading="lazy" tabindex="-1" title="${esc(titlePrimary)}"></iframe>` : ''}</div></div>`
              : isFold
                ? `<div class="duo-spread"><div class="duo-back"><div class="duo-cam-bar"><div class="duo-lens"></div><div class="duo-lens"></div><div class="duo-flash-col"><i class="duo-mic"></i><i class="duo-flash"></i></div></div><svg class="duo-mark" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><rect x="14" y="28" width="17" height="5" rx="1.8"/><rect x="20" y="31" width="5" height="38"/><rect x="14" y="67" width="17" height="5" rx="1.8"/><rect x="38" y="26" width="48" height="13.5"/><rect x="38" y="44" width="11.5" height="30"/><rect x="53.5" y="44" width="32.5" height="30"/></svg></div><div class="duo-hinge"></div><div class="duo-front"><div class="duo-vp">${s.previewImg ? `<img class="preview-shot" src="${esc(s.previewImg)}" width="466" height="678" loading="lazy" decoding="async" alt="${esc(titlePrimary)}">` : src ? `<iframe sandbox="allow-scripts" src="${esc(src)}" loading="lazy" tabindex="-1" title="${esc(titlePrimary)}"></iframe>` : ''}</div></div></div>`
                : isDesk
                  ? `<div class="desk-dev"><div class="desk-chrome"><i></i><i></i><i></i></div><div class="desk-vp">${s.previewImg ? `<img class="preview-shot" src="${esc(s.previewImg)}" width="1280" height="946" loading="lazy" decoding="async" alt="${esc(titlePrimary)}">` : src ? `<iframe sandbox="allow-scripts" src="${esc(src)}" loading="lazy" tabindex="-1" title="${esc(titlePrimary)}"></iframe>` : ''}</div></div>`
                  : `<div class="mini-dev"><div class="mini-bezel">${s.previewImg ? `<img class="preview-shot" src="${esc(s.previewImg)}" width="390" height="844" loading="lazy" decoding="async" alt="${esc(titlePrimary)}">` : src ? `<iframe sandbox="allow-scripts" src="${esc(src)}" loading="lazy" tabindex="-1" title="${esc(titlePrimary)}"></iframe>` : ''}</div></div>`;
          return `<article class="gcard${isFoldWide ? ' is-fold-wide' : ''}" data-id="${esc(s.id)}" style="--i:${i};--card-tint:${esc((s.swatches && s.swatches[0]) || '#a1a1aa')}">
            <div class="gcard-stage${isWatch ? ' watch-stage' : isFoldWide ? ' fold-wide-stage' : isFold ? ' fold-stage' : isDesk ? ' desk-stage' : ''}">
              <div class="gcard-dock">
                <button class="gcard-copy" type="button" data-copy-style="${esc(s.id)}">${esc(copyLabel)}</button>
              </div>
              ${devHtml}
            </div>
            <div class="gcard-meta">
              <div class="gcard-meta-main">
                <div class="gcard-title"><b>${esc(titlePrimary)}</b></div>
                <div class="gcard-scene">${esc(sceneTxt)} · ${esc(pagesLabel)}</div>
              </div>
            </div>
          </article>`;
        }).join('')}
      </div>`;
    if (isDesk || isFold) {
      const syncWideScale = () => {
        box.querySelectorAll('.desk-vp').forEach((vp) => {
          const w = vp.clientWidth;
          if (w) vp.style.setProperty('--desk-s', String(w / 1280));
        });
        box.querySelectorAll('.fold-wide-vp').forEach((vp) => {
          const w = vp.clientWidth;
          if (w) vp.style.setProperty('--fw-s', String(w / 1180));
        });
        box.querySelectorAll('.duo-vp').forEach((vp) => {
          const w = vp.clientWidth;
          if (w) vp.style.setProperty('--duo-s', String(w / 466));
        });
      };
      requestAnimationFrame(syncWideScale);
      window.addEventListener('resize', syncWideScale, { passive: true });
    }
    box.querySelector('#wideGrid')?.addEventListener('click', (e) => {
      const copyBtn = e.target.closest('button[data-copy-style]');
      if (copyBtn) { e.stopPropagation(); copyStylePrompt(copyBtn.dataset.copyStyle, '', copyBtn); return; }
      const card = e.target.closest('.gcard');
      if (card) openDetail(card.dataset.id);
    });
    return;
  }

  setSectionTopBar({
    title,
    sub: cfg.vp || '',
    count: en ? 'Coming Soon' : '首批制作中',
  });
  box.innerHTML = `
    <div class="wide-empty">
      <div class="wide-empty-top">
        <span class="wide-vp-pill">${esc(cfg.vp)}</span>
      </div>
      <h3>${en ? `${title} · First Flagship Pack In Production` : `${title} · 首批标杆设计系统制作中`}</h3>
      <p>${esc(desc)}</p>
      <div class="wide-pillars">
        ${pillars.map(([t, s]) => `<div class="wide-pillar"><b>${esc(t)}</b><span>${esc(s)}</span></div>`).join('')}
      </div>
      <div class="wide-acts">
        <button class="wide-btn is-primary" type="button" data-go-gallery>${en ? 'Browse 44 Mobile Styles →' : '先浏览 44 套移动端风格 →'}</button>
      </div>
    </div>`;
  box.querySelector('[data-go-gallery]')?.addEventListener('click', () => { location.hash = 'gallery'; });
}

/* ---------- gallery ---------- */
function renderCats() {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const mobStyles = sortedStyles((state.styles || []).filter((s) => !s.platform || s.platform === 'mobile'));
  const list = ['全部', ...new Set(mobStyles.map((s) => s.category).filter(Boolean))];
  const box = $('#cats');
  const sig = list.join(',') + ':' + mobStyles.length + ':' + (en ? 'en' : 'zh');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    box.innerHTML =
      `<span class="glider"></span>` +
      list
        .map((c) => {
          const n = c === '全部' ? mobStyles.length : mobStyles.filter((s) => s.category === c).length;
          const lbl = en ? (CAT_EN[c] || c) : c;
          return `<button class="cat" data-c="${esc(c)}">${esc(lbl)} <span style="opacity:.55;font-size:11px;margin-left:2px">${n}</span></button>`;
        })
        .join('');
  }
  box.querySelectorAll('.cat').forEach((b) => b.classList.toggle('is-on', b.dataset.c === cat));
  requestAnimationFrame(() => moveGlider(box));
}
$('#cats').addEventListener('click', (e) => {
  const b = e.target.closest('.cat');
  if (!b) return;
  cat = b.dataset.c;
  renderCats();
  renderGallery();
});

const lazyFrameObserver =
  typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const ifr = entry.target;
            if (ifr.dataset.src && !ifr.getAttribute('src')) {
              ifr.src = ifr.dataset.src;
              delete ifr.dataset.src;
            }
            lazyFrameObserver.unobserve(ifr);
          }
        },
        { rootMargin: '360px 0px' },
      )
    : null;

function renderGallery() {
  const grid = $('#grid');
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const mobStyles = sortedStyles((state.styles || []).filter((s) => !s.platform || s.platform === 'mobile'));
  const allSig = mobStyles.map((s) => `${s.id}:${s.previewImg || ''}`).join(',') + `:${en ? 'en' : 'zh'}`;
  if (grid.dataset.allSig !== allSig) {
    grid.dataset.allSig = allSig;
    const fallbackCover = state.screens[0]?.name;
    grid.innerHTML = mobStyles
      .map((s, idx) => {
        const src = s.hasShowcase
          ? `/showcase/${encodeURIComponent(s.id)}/${encodeURIComponent(s.cover)}`
          : fallbackCover
            ? `/screen/${encodeURIComponent(fallbackCover)}?style=${encodeURIComponent(s.id)}`
            : '';
        const pages = s.hasShowcase ? s.showcaseCount : state.screens.length;
        const eager = idx < 8;
        const iframeAttr = eager ? `src="${src}"` : `data-src="${src}"`;
        const pagesLabel = en ? `${pages}p` : `${pages} 页`;
        const copyLabel = en ? 'Copy' : '复制';
        const copyTitle = en ? 'Copy design tokens & code' : '复制设计规范与参考源码';
        const titlePrimary = en ? (s.en || s.name) : s.name;
        const titleSub = en ? '' : (s.en || '');
        const sceneTxt = en ? (STYLE_SCENE_EN[s.id] || s.en || '') : (s.scene || s.summary);
        const tintColor = safeCssColor((s.swatch && s.swatch[1]) || (s.swatch && s.swatch[0]) || '#a1a1aa');
        return `<article class="gcard" data-id="${esc(s.id)}" data-cat="${esc(s.category || '风格')}" style="--i:${idx};--card-tint:${tintColor}">
          <div class="gcard-stage">
            <div class="gcard-dock">
              <button class="gcard-copy" type="button" data-copy-style="${esc(s.id)}" title="${esc(copyTitle)}">${esc(copyLabel)}</button>
            </div>
            <div class="mini-dev"><div class="mini-bezel">${s.previewImg ? `<img class="preview-shot" src="${esc(s.previewImg)}" width="390" height="844" loading="lazy" decoding="async" alt="${esc(titlePrimary)}">` : src ? `<iframe sandbox="allow-scripts" ${iframeAttr} loading="lazy" tabindex="-1" title="${esc(titlePrimary)}"></iframe>` : ''}</div></div>
          </div>
          <div class="gcard-meta">
            <div class="gcard-meta-main">
              <div class="gcard-title"><b>${esc(titlePrimary)}</b></div>
              <div class="gcard-scene">${esc(sceneTxt)} · ${esc(pagesLabel)}</div>
            </div>
          </div>
        </article>`;
      })
      .join('');
    if (lazyFrameObserver) {
      grid.querySelectorAll('iframe[data-src]').forEach((ifr) => lazyFrameObserver.observe(ifr));
    } else {
      grid.querySelectorAll('iframe[data-src]').forEach((ifr) => { ifr.src = ifr.dataset.src; });
    }
  }

  let visible = 0;
  grid.querySelectorAll('.gcard').forEach((card) => {
    const show = cat === '全部' || card.dataset.cat === cat;
    card.hidden = !show;
    if (show) {
      visible++;
      const ifr = card.querySelector('iframe[data-src]');
      if (ifr && visible <= 8) {
        ifr.src = ifr.dataset.src;
        delete ifr.dataset.src;
        if (lazyFrameObserver) lazyFrameObserver.unobserve(ifr);
      }
    }
  });
  $('#galleryCount').textContent = en ? `${visible} Systems` : `${visible} 套`;
}
let tiltRaf = 0, tiltEvt = null;
$('#grid').addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  tiltEvt = e;
  if (tiltRaf) return;
  tiltRaf = requestAnimationFrame(() => {
    tiltRaf = 0;
    const ev = tiltEvt;
    const st = ev?.target?.closest?.('.gcard-stage');
    if (!st) return;
    const r = st.getBoundingClientRect();
    const px = (ev.clientX - r.left) / r.width;
    const py = (ev.clientY - r.top) / r.height;
    st.style.setProperty('--rx', `${((0.5 - py) * 5).toFixed(2)}deg`);
    st.style.setProperty('--ry', `${((px - 0.5) * 5).toFixed(2)}deg`);
    st.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
    st.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
  });
}, { passive: true });
$('#grid').addEventListener('pointerout', (e) => {
  const st = e.target.closest('.gcard-stage');
  if (!st || st.contains(e.relatedTarget)) return;
  st.style.setProperty('--rx', '0deg');
  st.style.setProperty('--ry', '0deg');
});
function fallbackExecCopy(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = String(text ?? '');
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return Boolean(ok);
  } catch {
    return false;
  }
}

async function copyTextReliable(text) {
  const s = String(text ?? '');
  if (!s) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(s);
      return true;
    }
  } catch {}
  return fallbackExecCopy(s);
}

// Safari / iOS / WeChat-safe async clipboard write: registers ClipboardItem(Promise)
// synchronously inside the click gesture before fetch() completes.
async function copyAsyncText(fetchTextFn) {
  let resolvedText = '';
  let fetchError = null;
  const textPromise = Promise.resolve()
    .then(fetchTextFn)
    .then((t) => {
      resolvedText = String(t ?? '');
      if (!resolvedText) throw new Error('EMPTY_COPY');
      return resolvedText;
    })
    .catch((err) => {
      fetchError = err;
      throw err;
    });

  let copied = false;
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      const item = new ClipboardItem({
        'text/plain': textPromise.then((t) => new Blob([t], { type: 'text/plain' })),
      });
      await navigator.clipboard.write([item]);
      copied = true;
    } catch {
      // Fallback below once textPromise resolves
    }
  }
  try {
    if (!resolvedText && !fetchError) resolvedText = await textPromise;
  } catch {}
  if (fetchError || !resolvedText) return { ok: false, text: '', fetchError };
  if (!copied) copied = await copyTextReliable(resolvedText);
  return { ok: copied, text: resolvedText, fetchError: null };
}

function trackStyleCopy(styleId, screenName = '') {
  if (!IS_PUBLIC_DEMO || !styleId) return;
  try {
    fetch('/api/pro/entitlement?route=copy', {
      method: 'POST',
      keepalive: true,
      headers: {
        'content-type': 'application/json',
        ...(authAccessToken ? { authorization: `Bearer ${authAccessToken}` } : {}),
      },
      body: JSON.stringify({ styleId, screen: screenName || '' }),
    }).catch(() => {});
  } catch {}
}

function flashCopyBtn(btn, en) {
  if (!btn) return;
  if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
  clearTimeout(btn._copyFlashTimer);
  btn.classList.remove('is-copying');
  btn.classList.add('is-copied');
  btn.textContent = en ? '✓ Copied' : '✓ 已复制';
  btn._copyFlashTimer = setTimeout(() => {
    btn.classList.remove('is-copied');
    if (btn.dataset.origLabel) btn.textContent = btn.dataset.origLabel;
  }, 2200);
}

async function copyStylePrompt(styleId, screenName = '', triggerBtn = null) {
  const st = state?.styles?.find((x) => x.id === styleId);
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  if (
    !requireSignInForCopy({
      label: en ? (st?.en || st?.name || styleId) : (st?.name || styleId),
      pending: { kind: 'style', styleId, screenName },
    })
  ) {
    return;
  }

  let fetchedMeta = null;
  if (triggerBtn) {
    if (!triggerBtn.dataset.origLabel) triggerBtn.dataset.origLabel = triggerBtn.textContent;
    triggerBtn.classList.add('is-copying');
    triggerBtn.textContent = en ? 'Copying…' : '复制中…';
  }

  const out = await copyAsyncText(async () => {
    const url = window.__APPBENCH_STATIC__
      ? `./prompts/${encodeURIComponent(styleId)}${screenName ? `__${encodeURIComponent(screenName)}` : ''}.json`
      : `/api/style-prompt/${encodeURIComponent(styleId)}${screenName ? `?screen=${encodeURIComponent(screenName)}` : ''}`;
    const res = await fetch(url);
    const data = await res.json().catch(() => null);
    fetchedMeta = data;
    return data?.prompt || '';
  });

  if (triggerBtn && !out.ok) {
    triggerBtn.classList.remove('is-copying');
    if (triggerBtn.dataset.origLabel) triggerBtn.textContent = triggerBtn.dataset.origLabel;
  }

  if (!fetchedMeta?.prompt) {
    toast((en ? 'Copy failed, please retry' : '加载源码失败，请刷新重试'));
    return;
  }
  if (!out.ok) {
    toast(en ? 'Browser blocked clipboard access — please try Chrome/Safari' : '当前浏览器限制自动写入剪贴板，请使用 Chrome / Safari 打开');
    return;
  }

  flashCopyBtn(triggerBtn, en);
  trackStyleCopy(styleId, screenName);
  toast(
    screenName
      ? (en ? `Copied "${fetchedMeta.style} · ${fetchedMeta.screen}" prompt for AI ✓` : `✓ 已复制「${fetchedMeta.style} · ${fetchedMeta.screen}」完整复刻代码，直接粘贴给 AI`)
      : (en ? `Copied "${fetchedMeta.style}" full design system & code for AI ✓` : `✓ 已复制「${fetchedMeta.style}」风格规范与首页复刻代码，直接粘贴给 AI`),
  );
}

function sortedStyles(list) {
  return list.sort((a, b) => (Number(b.order) || 0) - (Number(a.order) || 0));
}

$('#grid').addEventListener('click', (e) => {
  const copyBtn = e.target.closest('button[data-copy-style]');
  if (copyBtn) {
    e.stopPropagation();
    copyStylePrompt(copyBtn.dataset.copyStyle, '', copyBtn);
    return;
  }
  const card = e.target.closest('.gcard');
  if (card) openDetail(card.dataset.id);
});

/* ---------- navigation ---------- */
$('#mode').addEventListener('click', (e) => {
  const treeHead = e.target.closest('.sb-tree-head');
  if (treeHead) {
    const tree = treeHead.closest('.sb-tree');
    if (tree) {
      const open = tree.classList.toggle('is-open');
      treeHead.setAttribute('aria-expanded', String(open));
    }
    return;
  }
  const b = e.target.closest('button[data-m]');
  if (!b) return;
  if (view === 'gallery') galleryScroll = $('#stage').scrollTop;
  view = b.dataset.m;
  const nextHash = '#' + view;
  if (location.hash !== nextHash) history.replaceState(null, '', `${location.pathname}${location.search}${nextHash}`);
  if (view !== 'project' && commenting) setCommenting(false);
  render();
  if (view === 'gallery') requestAnimationFrame(() => $('#stage').scrollTo({ top: galleryScroll, left: 0 }));
  else $('#stage').scrollTo({ top: 0, left: 0 });
});
$('#backBtn').addEventListener('click', backToGallery);
$('#projStyleBtn').addEventListener('click', backToGallery);
$('#copyStyleBtn').addEventListener('click', (e) => {
  if (!detailData) return;
  copyStylePrompt(detailData.style.id, '', e.currentTarget);
});
function openMcpGuideModal({ titleZh, titleEn, promptZh, promptEn } = {}) {
  const m = $('#mcpModal');
  if (!m) return;
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  if ($('#mcpModalTitle')) {
    $('#mcpModalTitle').textContent = en
      ? (titleEn || 'Apply to Your Local Project via MCP')
      : (titleZh || '将风格应用到你的本地项目');
  }
  if ($('#mcpModalPrompt')) {
    $('#mcpModalPrompt').textContent = en
      ? (promptEn || 'Call set_style to switch the AppBench style, then call get_design_context and build my screens.')
      : (promptZh || '请调用 set_style 切换当前风格，再调用 get_design_context 读取设计规范并为我的项目生成页面。');
  }
  m.hidden = false;
}
function closeMcpGuideModal() {
  const m = $('#mcpModal');
  if (m) m.hidden = true;
}
$('#mcpClose')?.addEventListener('click', closeMcpGuideModal);
$('#mcpModal')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) closeMcpGuideModal(); });
$('#mcpCopyCfgBtn')?.addEventListener('click', async () => {
  await navigator.clipboard.writeText($('#mcpModalCfg')?.textContent || '');
  toast(abLang === 'en' ? 'Copied MCP JSON config' : '已复制本地 MCP 配置');
});
$('#mcpCopyPromptBtn')?.addEventListener('click', async () => {
  await navigator.clipboard.writeText($('#mcpModalPrompt')?.textContent || '');
  toast(abLang === 'en' ? 'Copied Agent instruction' : '已复制给 Agent 的生成指令');
});
$('#mcpOpenHubBtn')?.addEventListener('click', () => {
  closeMcpGuideModal();
  view = 'agent';
  render();
  $('#stage').scrollTo({ top: 0, left: 0 });
});

/* ---------- Agent Setup Hub (#agentSec) ---------- */
function getAgentSnippets(dirVal, en) {
  const safeDir = (dirVal || './design').trim() || './design';
  const stdJson = JSON.stringify(
    {
      mcpServers: {
        screenstudio: {
          command: 'screenstudio',
          args: ['mcp', '--dir', safeDir],
        },
      },
    },
    null,
    2,
  );
  const codexToml = `[mcp_servers.screenstudio]\ncommand = "screenstudio"\nargs = ["mcp", "--dir", ${JSON.stringify(safeDir)}]`;

  if (activeAgent === 'codex') {
    return [
      {
        title: en ? 'Option A · 1-Line Auto Setup (Recommended)' : '方式 A · 一行命令自动接入（也可直接发给 Codex 执行）',
        path: 'Terminal / Agent',
        code: `npm i -g screenstudio && screenstudio setup codex --dir ${safeDir}`,
        note: en
          ? 'Installs ScreenStudio globally and automatically registers MCP into <code>~/.codex/config.toml</code>.'
          : '自动安装并写入 <code>~/.codex/config.toml</code>，重启 Codex 对话即可生效。',
      },
      {
        title: en ? 'Option B · Manual Config Reference' : '方式 B · 手动配置文件参考',
        path: '~/.codex/config.toml',
        code: codexToml,
        note: en
          ? 'Manual fallback if you prefer editing <code>~/.codex/config.toml</code> directly.'
          : '若需手动查看或编辑 <code>~/.codex/config.toml</code> 可参考此格式。',
      },
    ];
  }
  if (activeAgent === 'claude') {
    return [
      {
        title: en ? 'Option A · 1-Line Auto Setup (Recommended)' : '方式 A · 一行命令自动接入（也可直接发给 Claude 执行）',
        path: 'Terminal / Agent',
        code: `npm i -g screenstudio && screenstudio setup claude --dir ${safeDir}`,
        note: en
          ? 'Installs ScreenStudio globally and registers MCP via <code>claude mcp add</code>.'
          : '自动安装并挂载 Claude Code MCP 服务，启动对话自动拉起本地多屏工作台。',
      },
      {
        title: en ? 'Option B · Project .mcp.json Reference' : '方式 B · 团队项目 .mcp.json 参考',
        path: '.mcp.json',
        code: stdJson,
        note: en
          ? 'Commit <code>.mcp.json</code> to share ScreenStudio across your team.'
          : '写入项目根目录 <code>.mcp.json</code> 可直接随 Git 共享给团队成员。',
      },
    ];
  }
  if (activeAgent === 'cursor') {
    return [
      {
        title: en ? 'Option A · 1-Line Auto Setup (Recommended)' : '方式 A · 一行命令自动接入（可直接发给 Cursor 智能体执行）',
        path: 'Terminal / Cursor Agent',
        code: `npm i -g screenstudio && screenstudio setup cursor --dir ${safeDir}`,
        note: en
          ? 'Automatically merges ScreenStudio into <code>.cursor/mcp.json</code> without overwriting your other MCP servers.'
          : '自动合并写入 <code>.cursor/mcp.json</code>（保留原有其他 MCP 不覆盖），在 Cursor Settings → MCP 看到绿灯即成功。',
      },
      {
        title: en ? 'Option B · Manual JSON Reference' : '方式 B · 手动 .cursor/mcp.json 参考',
        path: '.cursor/mcp.json',
        code: stdJson,
        note: en
          ? 'Manual fallback for <code>.cursor/mcp.json</code> or <code>~/.cursor/mcp.json</code>.'
          : '如需手动编辑 <code>.cursor/mcp.json</code> 可复制此配置。',
      },
    ];
  }
  if (activeAgent === 'windsurf') {
    return [
      {
        title: en ? 'Option A · 1-Line Auto Setup (Recommended)' : '方式 A · 一行命令自动接入（可直接发给智能体执行）',
        path: 'Terminal / Agent',
        code: `npm i -g screenstudio && screenstudio setup windsurf --dir ${safeDir}`,
        note: en
          ? 'Automatically merges ScreenStudio into <code>~/.codeium/windsurf/mcp_config.json</code>.'
          : '自动合并写入 Windsurf 的 <code>mcp_config.json</code>（保留原有其他 MCP 不覆盖）。',
      },
      {
        title: en ? 'Option B · Manual JSON Reference' : '方式 B · 手动 JSON 参考',
        path: 'mcp_config.json',
        code: stdJson,
        note: en
          ? 'Manual fallback for Windsurf or Trae MCP Settings → Add via JSON.'
          : '在 Trae 或其他支持标准 MCP 的编辑器中也可手动添加此 JSON。',
      },
    ];
  }
  return [
    {
      title: en ? 'Option A · 1-Line Auto Setup (Recommended)' : '方式 A · 一行命令自动接入（可直接发给反重力智能体执行）',
      path: 'Terminal / Antigravity',
      code: `npm i -g screenstudio && screenstudio setup antigravity --dir ${safeDir}`,
      note: en
        ? 'Automatically merges ScreenStudio into <code>~/.gemini/config/mcp_config.json</code> without overwriting other tools.'
        : '自动合并写入 <code>~/.gemini/config/mcp_config.json</code>（保留原有其他 MCP 不覆盖），刷新会话即可生效。',
    },
    {
      title: en ? 'Option B · Manual JSON Reference' : '方式 B · 手动 mcp_config.json 参考',
      path: '~/.gemini/config/mcp_config.json',
      code: stdJson,
      note: en
        ? 'Manual fallback for Antigravity Customizations → MCP Servers.'
        : '如需手动编辑 Antigravity 配置文件可参考此 JSON。',
    },
  ];
}

function renderAgentHub() {
  if (!$('#agentSec') || !state) return;
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const dirEl = $('#agDirInput');
  if (dirEl && !agDirEdited && !IS_PUBLIC_DEMO && state.dir) {
    dirEl.value = state.dir;
  }
  const dirVal = (dirEl?.value || './design').trim() || './design';

  if ($('#agCmdServe')) $('#agCmdServe').textContent = `npm i -g screenstudio && screenstudio serve --dir ${dirVal}`;

  // Style selector for Golden Prompt #2
  const sel = $('#agStyleSelect');
  if (sel && state.styles?.length) {
    const prevVal = sel.value || detailData?.style?.id || state.style || state.styles[0].id;
    sel.innerHTML = state.styles
      .map(
        (s) =>
          `<option value="${esc(s.id)}">${esc(s.id)} · ${esc(en ? s.en || s.name : s.name)}</option>`,
      )
      .join('');
    if (state.styles.some((s) => s.id === prevVal)) sel.value = prevVal;
  }
  const pickedId = sel?.value || state.style || 'calm';
  const pickedStyle = state.styles?.find((s) => s.id === pickedId) || state.styles?.[0];
  const pickedLabel = pickedStyle ? (en ? pickedStyle.en || pickedStyle.name : `${pickedStyle.name} (${pickedStyle.id})`) : pickedId;
  const stylePromptBtn = $('#agentSec button[data-ag-prompt="style"]');
  if (stylePromptBtn) {
    stylePromptBtn.textContent = en ? 'Copy Prompt' : '复制指令';
  }

  // Render active agent cards
  document.querySelectorAll('#agTabs button').forEach((b) => b.classList.toggle('is-on', b.dataset.agent === activeAgent));
  const cards = getAgentSnippets(dirVal, en);
  const body = $('#agAgentBody');
  if (body) {
    body.classList.toggle('is-single', cards.length === 1);
    body.innerHTML = cards
      .map(
        (c, idx) => `<div class="ag-step-card">
          <div class="ag-step-top">
            <div><b>${esc(c.title)}</b> <span class="ag-path">${esc(c.path)}</span></div>
            <button class="ag-copy-btn" type="button" data-ag-snippet="${idx}">${en ? 'Copy' : '一键复制'}</button>
          </div>
          <pre class="ag-pre">${esc(c.code)}</pre>
          <div class="ag-step-note">${c.note}</div>
        </div>`,
      )
      .join('');
    body._snippets = cards.map((c) => c.code);
  }

  // Render 3 Golden Prompts
  if ($('#agPromptFlow')) {
    $('#agPromptFlow').textContent = en
      ? `Use ScreenStudio to design a 4-screen mobile prototype for "[Your App Idea, e.g. Habit Tracker / Specialty Coffee / Personal Finance]" (01-home overview, 02-detail view, 03-action state, 04-stats insights). Call get_design_context first, pick the best-fitting style, match the layout density of the official reference showcase screens, and call open_workbench when finished.`
      : `用 ScreenStudio 设计一套「[填写你的产品定位，如：戒色自律 / 精品咖啡 / 个人记账] App」移动端核心流程原型（4 屏闭环：01 首页总览、02 核心详情、03 关键交互态、04 周期复盘统计）。先调用 get_design_context 挑选最契合气质的风格并严格看齐官方标杆参考源码的排版密度，全部写完后调用 open_workbench 打开多屏工作台。`;
  }
  if ($('#agPromptStyle')) {
    $('#agPromptStyle').textContent = en
      ? `Call ScreenStudio set_style to switch to "${pickedId}" (${pickedLabel}), then call get_design_context to read its full tokens.css and official showcase HTML references. Build 4 cohesive mobile screens for my app and open the multi-screen workbench.`
      : `请调用 ScreenStudio 的 set_style 将风格切换为 "${pickedId}"（${pickedLabel}），再调用 get_design_context 读取完整 tokens.css 与官方标杆参考屏源码，严格按同等视觉密度为我的产品生成 4 张核心移动端页面，完成后调用 open_workbench 打开多屏工作台。`;
  }
  if ($('#agPromptFeedback')) {
    $('#agPromptFeedback').textContent = en
      ? `Call ScreenStudio get_feedback to read all element annotations I left in the local workbench (via C key), update each corresponding screen, and mark them done with resolve_feedback.`
      : `请调用 ScreenStudio 的 get_feedback 读取我在本地多屏工作台（按 C 键点选元素）留下的全部修改批注，逐一精修对应屏幕后调用 resolve_feedback 标记完成。`;
  }
}

$('#agDirInput')?.addEventListener('input', () => {
  agDirEdited = true;
  renderAgentHub();
});
$('#agStyleSelect')?.addEventListener('change', () => renderAgentHub());
$('#agTabs')?.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-agent]');
  if (!b) return;
  activeAgent = b.dataset.agent;
  renderAgentHub();
});
$('#agentSec')?.addEventListener('click', async (e) => {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const qBtn = e.target.closest('button[data-ag-copy]');
  if (qBtn) {
    await navigator.clipboard.writeText($('#agCmdServe')?.textContent || '');
    toast(en ? 'Command copied to clipboard ✓' : '命令已复制，粘贴到终端执行即可 ✓');
    return;
  }
  const sBtn = e.target.closest('button[data-ag-snippet]');
  if (sBtn) {
    const code = $('#agAgentBody')?._snippets?.[Number(sBtn.dataset.agSnippet)] || '';
    await navigator.clipboard.writeText(code);
    toast(en ? `Copied ${activeAgent.toUpperCase()} MCP config ✓` : `已复制 ${activeAgent.toUpperCase()} 专属配置 ✓`);
    return;
  }
  const pBtn = e.target.closest('button[data-ag-prompt]');
  if (pBtn) {
    const k = pBtn.dataset.agPrompt;
    const pre = k === 'flow' ? $('#agPromptFlow') : k === 'style' ? $('#agPromptStyle') : $('#agPromptFeedback');
    await navigator.clipboard.writeText(pre?.textContent || '');
    toast(en ? 'Golden prompt copied — paste to your Agent ✓' : '黄金指令已复制，直接粘贴给你的 Agent ✓');
  }
});

$('#applyBtn').addEventListener('click', async () => {
  if (view === 'share' && sharedProjectData) {
    try { await navigator.clipboard.writeText(location.href); } catch {}
    toast(abLang === 'en' ? 'Live share link copied ✓' : '在线预览分享链接已复制 ✓');
    return;
  }
  if (!detailData) return;
  const st = detailData.style;
  if (window.__APPBENCH_STATIC__) {
    openMcpGuideModal({
      titleZh: `将「${st.name}」应用到你的本地项目`,
      titleEn: `Apply "${st.en || st.name}" to Your Local Project`,
      promptZh: `请调用 set_style 将 AppBench 风格切换为 "${st.id}"（${st.name}），再调用 get_design_context 读取完整规范，开始为我的项目生成页面。`,
      promptEn: `Call set_style to set AppBench style to "${st.id}" (${st.en || st.name}), then call get_design_context and generate screens for my project.`,
    });
    return;
  }
  await fetch('/api/style', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ style: st.id }) });
  toast(`已将「${st.name}」应用到你的项目`);
  await load();
});

/* ---------- motion library (UI Moments 4×6 Shadow DOM gallery) ---------- */
function mountMotionShadow(host, m, theme = 'dark') {
  const sr = host.shadowRoot || host.attachShadow({ mode: 'open' });
  const dark = theme !== 'light';
  host.classList.toggle('is-light', !dark);
  sr.innerHTML = `<style>
:host{
  --ease:cubic-bezier(.16,1,.3,1);
  --spring:cubic-bezier(.34,1.56,.64,1);
  --bg:${dark ? '#0d0d0f' : '#f5f5f3'};
  --fg:${dark ? '#f4f4f5' : '#111113'};
  --surface:${dark ? '#1b1b1f' : '#e6e6e2'};
  --muted:${dark ? '#71717a' : '#71717a'};
  --border:${dark ? 'rgba(255,255,255,.10)' : 'rgba(17,17,19,.10)'};
  display:grid;place-items:center;width:100%;height:100%;
  background:var(--bg);color:var(--fg);
  font-family:'Inter','Alibaba PuHuiTi 3.0',-apple-system,'PingFang SC',sans-serif;
  -webkit-font-smoothing:antialiased;overflow:hidden;
}
*{box-sizing:border-box;margin:0;padding:0}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
${m.css}
</style>${m.html}`;
  if (m.js && !host._booted) {
    host._booted = true;
    try {
      // Stop animation loops when a category change or hot update removes this card.
      const timers = new Set();
      const frames = new Set();
      const later = (cb, ms, ...args) => {
        const id = setTimeout(() => {
          timers.delete(id);
          if (host.isConnected) cb(...args);
        }, ms);
        timers.add(id);
        return id;
      };
      const repeat = (...args) => {
        const id = setInterval(...args);
        timers.add(id);
        return id;
      };
      const frame = cb => {
        const id = requestAnimationFrame(time => {
          frames.delete(id);
          if (host.isConnected) cb(time);
        });
        frames.add(id);
        return id;
      };
      host._dispose = () => {
        timers.forEach(id => clearTimeout(id));
        frames.forEach(id => cancelAnimationFrame(id));
      };
      const fn = new Function('root', 'setTimeout', 'setInterval', 'requestAnimationFrame', m.js);
      fn(sr, later, repeat, frame);
    } catch (err) {
      console.error('Motion init failed:', m.id, err);
    }
  }
}

async function renderMotions() {
  if (!motions.length) {
    const revision = motionRevision;
    const data = await (await fetch('/api/motions')).json();
    if (revision !== motionRevision) return;
    motions = data;
  }
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const rawCats = [...new Set(motions.map((m) => m.category))];
  const orderedCats = rawCats.includes('液态玻璃')
    ? ['液态玻璃', ...rawCats.filter((c) => c !== '液态玻璃')]
    : rawCats;
  const cats = ['全部', ...orderedCats];
  if (!cats.includes(mcat)) mcat = '全部';
  $('#mcats').innerHTML = cats
    .map((c) => {
      const count = c === '全部' ? motions.length : motions.filter((x) => x.category === c).length;
      const lbl = en ? (MCAT_EN[c] || c) : c;
      return `<button class="mcat${c === mcat ? ' is-on' : ''}" data-mc="${esc(c)}">${esc(lbl)} <span class="mcat-n">${count}</span></button>`;
    })
    .join('');
  const list = mcat === '全部' ? motions : motions.filter((m) => m.category === mcat);
  const sig = motionRevision + ':' + list.map((m) => m.id).join(',') + ':' + (en ? 'en' : 'zh');
  const grid = $('#mgrid');
  if (grid.dataset.sig === sig) return;
  grid.querySelectorAll('.mcard-host').forEach(host => host._dispose?.());
  grid.dataset.sig = sig;
  grid.innerHTML = list
    .map(
      (m) => {
        const isLight = m.defaultTheme === 'light';
        return `<article class="mcard${isLight ? ' is-light' : ''}" data-mid="${esc(m.id)}">
        <div class="mcard-stage">
          <span class="mcard-num">${esc(m.num || '')}${m.orig ? `<em class="mcard-orig">${en ? 'ORIGINAL' : '原创'}</em>` : ''}</span>
          <button class="mcard-th" data-act="theme" title="${en ? 'Toggle light / dark stage' : '切换卡片浅/暗色'}">${isLight ? '☾' : '☀'}</button>
          <div class="mcard-host${isLight ? ' is-light' : ''}"></div>
        </div>
        <div class="mcard-meta">
          <b>${esc(m.en)}</b>
          <span>${esc(en ? (MCAT_EN[m.category] || 'Physics UI') : m.name)}</span>
        </div>
        <div class="mcard-acts">
          <button data-act="apply" class="is-apply">${en ? '+ Apply' : '+ 应用'}</button>
          <button data-act="claude">Claude</button>
          <button data-act="codex">Codex</button>
          <button data-act="code">&lt;/&gt;</button>
        </div>
      </article>`;
      },
    )
    .join('');
  grid.querySelectorAll('.mcard').forEach((card) => {
    const m = list.find((x) => x.id === card.dataset.mid);
    if (m) mountMotionShadow(card.querySelector('.mcard-host'), m, m.defaultTheme === 'light' ? 'light' : 'dark');
  });
}
$('#mcats').addEventListener('click', (e) => {
  const b = e.target.closest('.mcat');
  if (!b) return;
  mcat = b.dataset.mc;
  renderMotions();
});
$('#mgrid').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const card = btn.closest('.mcard');
  const m = motions.find((x) => x.id === card?.dataset.mid);
  if (!m) return;
  const act = btn.dataset.act;
  if (act === 'theme') {
    const light = card.classList.toggle('is-light');
    btn.textContent = light ? '☾' : '☀';
    const host = card.querySelector('.mcard-host');
    host.classList.toggle('is-light', light);
    const sr = host.shadowRoot;
    if (sr) {
      const style = sr.querySelector('style');
      if (style) {
        style.textContent = style.textContent
          .replace(/--bg:[^;]+;/, `--bg:${light ? '#f5f5f3' : '#0d0d0f'};`)
          .replace(/--fg:[^;]+;/, `--fg:${light ? '#111113' : '#f4f4f5'};`)
          .replace(/--surface:[^;]+;/, `--surface:${light ? '#e6e6e2' : '#1b1b1f'};`)
          .replace(/--border:[^;]+;/, `--border:${light ? 'rgba(17,17,19,.10)' : 'rgba(255,255,255,.10)'};`);
      }
    }
    return;
  }
  if (act === 'apply') {
    if (window.__APPBENCH_STATIC__) {
      if (
        !requireSignInForCopy({
          label: abLang === 'en' ? (m.en || m.name) : m.name,
          pending: { kind: 'motion', motionId: m.id, act: 'apply' },
        })
      ) {
        return;
      }
      openMcpGuideModal({
        titleZh: `在本地项目中使用「${m.name}」动效`,
        titleEn: `Use "${m.en || m.name}" in Your Local Project`,
        promptZh: `请调用 AppBench MCP 将微动效「${m.name} (${m.id})」沉淀到当前项目组件库并融入对应页面，或者我也可以直接点卡片上的 Claude / Codex 按钮粘贴源码。`,
        promptEn: `Integrate the "${m.en || m.name}" (${m.id}) micro-motion into my project, or paste the prompt directly from the Claude / Codex button on the card.`,
      });
      return;
    }
    const compName = `motion-${m.id}`;
    const fullHtml = m.js ? `${m.html}\n<script>(()=>{const root=document;${m.js}})()</script>` : m.html;
    const res = await fetch('/api/component', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: compName, title: `${m.name} (${m.en})`, desc: m.desc, html: fullHtml, css: m.css }),
    });
    if (res.ok) {
      const en = typeof abLang !== 'undefined' && abLang === 'en';
      btn.textContent = en ? 'Added ✓' : '已加入 ✓';
      toast(
        en
          ? `Added "${m.en}" to components (<ab-comp name="${compName}" />) ✓`
          : `已将「${m.name}」加入项目组件库（<ab-comp name="${compName}" />），Agent 可直接调用`,
      );
    }
    return;
  }
  if (
    !requireSignInForCopy({
      label: abLang === 'en' ? (m.en || m.name) : m.name,
      pending: { kind: 'motion', motionId: m.id, act },
    })
  ) {
    return;
  }
  const payload = act === 'claude' ? m.claude : act === 'codex' ? m.codex : m.code;
  if (!payload) return toast(abLang === 'en' ? 'Copy failed' : '复制失败');
  const ok = await copyTextReliable(payload);
  if (!ok) return toast(abLang === 'en' ? 'Browser blocked clipboard access' : '当前浏览器限制写入剪贴板，请用 Chrome / Safari 打开');
  flashCopyBtn(btn, abLang === 'en');
  toast(
    abLang === 'en'
      ? (act === 'code' ? `Copied "${m.en}" source code ✓` : `Copied "${m.en}" prompt for ${act === 'claude' ? 'Claude' : 'Codex'} ✓`)
      : (act === 'code' ? `✓ 已复制「${m.name}」源码` : `✓ 已复制「${m.name}」专属 Prompt，直接粘贴给 ${act === 'claude' ? 'Claude' : 'Codex'}`),
  );
});

/* ---------- design system & components ---------- */
function renderSystem() {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const rEl = $('#rulesInput');
  const tEl = $('#tokensInput');
  if (document.activeElement !== rEl) rEl.value = state.customRules || '';
  if (document.activeElement !== tEl) tEl.value = state.customTokens || '';
  const comps = state.components || [];
  $('#compCount').textContent = comps.length;
  const grid = $('#compGrid');
  if (!comps.length) {
    grid.innerHTML = en
      ? `<div class="comp-empty">No reusable components yet. Ask your Agent to "save the hero card on home screen as a component", or add <code>.html</code> files under <code>design/components/</code> for live preview.</div>`
      : `<div class="comp-empty">还没有沉淀组件。对 Agent 说「把当前首页的商品卡片沉淀成组件」，或在 <code>design/components/</code> 下新增 <code>.html</code> 文件即可在这里实时预览。</div>`;
    return;
  }
  grid.innerHTML = comps
    .map(
      (c, i) => `<article class="comp-card" style="--i:${i}">
        <div class="comp-preview"><iframe sandbox="allow-scripts" src="/component/${encodeURIComponent(c.name)}?style=${encodeURIComponent(state.style)}&v=${Math.round(c.mtime)}" loading="lazy" title="${esc(c.title)}"></iframe></div>
        <div class="comp-meta">
          <div class="comp-top"><b>${esc(c.title)}</b><span class="t-caption">${esc(c.name)}</span></div>
          ${c.desc ? `<div class="comp-desc">${esc(c.desc)}</div>` : ''}
          <div class="comp-code"><code>&lt;ab-comp name="${esc(c.name)}" /&gt;</code><button data-copy='<ab-comp name="${esc(c.name)}" />'>${en ? 'Copy Tag' : '复制引用'}</button></div>
        </div>
      </article>`,
    )
    .join('');
}
$('#saveRulesBtn').addEventListener('click', async () => {
  await fetch('/api/rules', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ rules: $('#rulesInput').value, tokens: $('#tokensInput').value }),
  });
  toast(abLang === 'en' ? 'Saved project rules & brand tokens ✓' : '已保存项目私有规范与品牌 Tokens');
  await load();
});
$('#compGrid').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-copy]');
  if (!b) return;
  await navigator.clipboard.writeText(b.dataset.copy);
  toast(abLang === 'en' ? 'Component tag copied ✓' : '组件引用代码已复制');
});

/* ---------- multi-screen canvas: frames ---------- */
const pad2 = (n) => String(n).padStart(2, '0');
let pinPopId = 0;
let pinPopEditing = false;

function canAnnotateView() {
  if (!IS_PUBLIC_DEMO) return view === 'project';
  return (view === 'project' && Boolean(currentUser) && (cloudActiveProject?.screens?.length || 0) > 0) || (view === 'share' && (sharedProjectData?.screens?.length || 0) > 0);
}
function activeScreensList() {
  if (view === 'share' && sharedProjectData?.screens) return sharedProjectData.screens;
  if (IS_PUBLIC_DEMO && view === 'project' && cloudActiveProject?.screens) return cloudActiveProject.screens;
  return state?.screens || [];
}
function cloudFbKey() {
  if (view === 'share' && sharedProjectData) return `ab-cloud-fb:share:${sharedProjectData.shareToken || sharedProjectData.slug || 'default'}`;
  if (cloudActiveProject) return `ab-cloud-fb:proj:${cloudActiveProject.slug || cloudActiveProject.name || 'default'}`;
  return 'ab-cloud-fb:default';
}
function loadCloudFeedback() {
  try {
    const arr = JSON.parse(localStorage.getItem(cloudFbKey()) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}
function saveCloudFeedback(list) {
  try { localStorage.setItem(cloudFbKey(), JSON.stringify(list)); } catch {}
  if (state) state.feedback = list;
}

const CLOUD_INSPECTOR_SNIPPET = `<style>.__ab-hover{outline:2px solid #2f6bff!important;outline-offset:-2px;cursor:crosshair!important}.__ab-sel{outline:2px solid #2f6bff!important;outline-offset:-2px;box-shadow:0 0 0 5px rgba(47,107,255,.2)!important}.__ab-flash{animation:__abfl 1.6s ease 1!important}@keyframes __abfl{0%,100%{box-shadow:0 0 0 0 rgba(47,107,255,0)}25%,65%{box-shadow:0 0 0 4px #2f6bff,0 0 0 10px rgba(47,107,255,.22)}}.__ab-tag{position:fixed;z-index:10001;pointer-events:none;padding:2px 7px;border-radius:6px;background:#2f6bff;color:#fff;font:600 11px/17px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;white-space:nowrap;box-shadow:0 2px 8px rgba(47,107,255,.35)}.__ab-marquee,.__ab-box-hl{position:fixed;z-index:10002;pointer-events:none;border:2px dashed #2f6bff;background:rgba(47,107,255,.12);border-radius:8px;box-sizing:border-box}.__ab-box-hl{border-style:solid;box-shadow:0 0 0 4px rgba(47,107,255,.18)}</style><script>(()=>{if(window.__abInspectorBooted)return;window.__abInspectorBooted=true;let on=false,cur=null,picked=null,pinItems=[],drag=null,suppressClick=false,syncT=0;const tag=document.createElement('div');tag.className='__ab-tag';tag.style.display='none';document.body.appendChild(tag);const marq=document.createElement('div');marq.className='__ab-marquee';marq.style.display='none';document.body.appendChild(marq);const boxHl=document.createElement('div');boxHl.className='__ab-box-hl';boxHl.style.display='none';document.body.appendChild(boxHl);const cls=el=>[...el.classList].filter(x=>!x.startsWith('__ab'));const sel=el=>{const parts=[];while(el&&el.nodeType===1&&!el.classList.contains('screen')&&el!==document.body){let s=el.tagName.toLowerCase();const p=el.parentElement;if(p){const same=[...p.children].filter(c=>c.tagName===el.tagName);if(same.length>1)s+=':nth-of-type('+(same.indexOf(el)+1)+')'}const c=cls(el)[0];if(c)s+='.'+c;parts.unshift(s);el=p}return parts.length?'.screen > '+parts.join(' > '):'.screen'};const short=el=>{const c=cls(el)[0];return el.tagName.toLowerCase()+(c?'.'+c:'')};const label=el=>{const t=(el.innerText||el.getAttribute('aria-label')||el.getAttribute('alt')||'').split(/\\s+/).join(' ').trim();const c=cls(el).join('.');return(c?'.'+c:el.tagName.toLowerCase())+(t?' 「'+t.slice(0,40)+'」':'')};const isRoot=el=>!el||el===document.body||el===document.documentElement||el.classList.contains('screen');const info=el=>{const had=[el.classList.contains('__ab-hover'),el.classList.contains('__ab-sel')];el.classList.remove('__ab-hover','__ab-sel');const o={selector:sel(el),target:label(el),short:short(el),snippet:el.outerHTML.slice(0,400)};if(had[0])el.classList.add('__ab-hover');if(had[1])el.classList.add('__ab-sel');return o};const chain=el=>{const out=[];let n=el;while(!isRoot(n)&&out.length<5){out.push(info(n));n=n.parentElement}return out};const find=s=>{try{return s?document.querySelector(s):null}catch(_){return null}};const setSel=el=>{if(picked)picked.classList.remove('__ab-sel');picked=el||null;if(picked)picked.classList.add('__ab-sel')};const showBoxHl=b=>{if(!b){boxHl.style.display='none';return}boxHl.style.left=b.x+'px';boxHl.style.top=(b.y-scrollY)+'px';boxHl.style.width=b.w+'px';boxHl.style.height=b.h+'px';boxHl.style.display='block'};const hideTag=()=>{tag.style.display='none';if(cur)cur.classList.remove('__ab-hover');cur=null};const emitPinRects=()=>{const rects=[];for(const it of pinItems){if(it.box){const y=it.box.y-scrollY;if(y+it.box.h>=0&&y<=innerHeight)rects.push({id:it.n,x:Math.max(12,Math.min(innerWidth-12,it.box.x+it.box.w-4)),y:Math.max(12,Math.min(innerHeight-12,y+4)),box:{x:it.box.x,y,w:it.box.w,h:it.box.h}})}else if(it.selector){const el=find(it.selector);if(!el)continue;const r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)continue;rects.push({id:it.n,x:Math.max(14,Math.min(innerWidth-14,r.left+10)),y:Math.max(14,Math.min(innerHeight-14,r.top+10)),rect:{x:r.left,y:r.top,w:r.width,h:r.height}})}else{rects.push({id:it.n,x:innerWidth-26,y:56,whole:true})}}parent.postMessage({__ab:'pin-rects',rects},'*')};const schedPins=()=>{clearTimeout(syncT);syncT=setTimeout(emitPinRects,24)};addEventListener('scroll',schedPins,{passive:true});addEventListener('resize',schedPins,{passive:true});addEventListener('mouseover',e=>{if(!on||drag)return;const t=e.target;if(cur)cur.classList.remove('__ab-hover');cur=t;if(isRoot(t)){tag.style.display='none';return}t.classList.add('__ab-hover');const r=t.getBoundingClientRect();tag.textContent=short(t)+'  '+Math.round(r.width)+'×'+Math.round(r.height);tag.style.display='block';tag.style.top=(r.top>22?r.top-21:Math.min(innerHeight-20,r.bottom+3))+'px';tag.style.left=Math.max(2,Math.min(innerWidth-tag.offsetWidth-2,r.left))+'px'});document.addEventListener('mouseleave',hideTag);addEventListener('pointerdown',e=>{if(!on||e.button!==0)return;drag={x0:e.clientX,y0:e.clientY,x1:e.clientX,y1:e.clientY,moved:false,target:e.target};e.preventDefault()},true);addEventListener('pointermove',e=>{if(!drag)return;drag.x1=e.clientX;drag.y1=e.clientY;const dx=drag.x1-drag.x0,dy=drag.y1-drag.y0;if(!drag.moved&&Math.hypot(dx,dy)>10){drag.moved=true;hideTag()}if(!drag.moved)return;const x=Math.min(drag.x0,drag.x1),y=Math.min(drag.y0,drag.y1),w=Math.abs(dx),h=Math.abs(dy);marq.style.left=x+'px';marq.style.top=y+'px';marq.style.width=w+'px';marq.style.height=h+'px';marq.style.display='block';tag.textContent='区域  '+Math.round(w)+'×'+Math.round(h);tag.style.display='block';tag.style.left=Math.max(2,Math.min(innerWidth-90,x))+'px';tag.style.top=(y>22?y-21:y+h+4)+'px'},true);addEventListener('pointerup',e=>{if(!drag)return;const d=drag;drag=null;marq.style.display='none';if(!d.moved)return;suppressClick=true;setTimeout(()=>{suppressClick=false},80);const x=Math.max(0,Math.round(Math.min(d.x0,d.x1))),y=Math.max(0,Math.round(Math.min(d.y0,d.y1))),w=Math.max(12,Math.round(Math.abs(d.x1-d.x0))),h=Math.max(12,Math.round(Math.abs(d.y1-d.y0)));tag.style.display='none';const box={x,y:Math.round(y+scrollY),w,h};const midEl=document.elementFromPoint(x+w/2,y+h/2);const snip=(midEl&&!isRoot(midEl))?midEl.outerHTML.slice(0,400):'';setSel(null);showBoxHl(box);parent.postMessage({__ab:'pick',selector:null,target:'框选区域 ('+x+','+Math.round(y+scrollY)+' · '+w+'×'+h+')',snippet:snip,chain:[],box,rect:{x,y,w,h},vw:innerWidth},'*')},true);addEventListener('click',e=>{if(!on)return;e.preventDefault();e.stopPropagation();if(suppressClick)return;const el=e.target;if(isRoot(el))return;showBoxHl(null);const o=info(el);const ch=chain(el);setSel(el);tag.style.display='none';const r=el.getBoundingClientRect();parent.postMessage({__ab:'pick',selector:o.selector,target:o.target,snippet:o.snippet,chain:ch,rect:{x:r.left,y:r.top,w:r.width,h:r.height},vw:innerWidth},'*')},true);addEventListener('message',e=>{const d=e.data||{};if(d.__ab==='mode'){on=!!d.on;window.__abCommenting=on;if(!on){hideTag();marq.style.display='none';drag=null}}if(d.__ab==='pins'){pinItems=Array.isArray(d.items)?d.items:[];emitPinRects()}if(d.__ab==='select'){setSel(find(d.selector));showBoxHl(d.box||null)}if(d.__ab==='flash'){if(d.box){window.scrollTo({top:Math.max(0,d.box.y-120),behavior:'smooth'});showBoxHl(d.box);boxHl.classList.remove('__ab-flash');void boxHl.offsetWidth;boxHl.classList.add('__ab-flash');setTimeout(()=>{boxHl.classList.remove('__ab-flash');showBoxHl(null)},1700)}else{const el=find(d.selector);if(el){el.scrollIntoView({block:'nearest',behavior:'smooth'});el.classList.remove('__ab-flash');void el.offsetWidth;el.classList.add('__ab-flash');setTimeout(()=>el.classList.remove('__ab-flash'),1700)}}}});parent.postMessage({__ab:'ready'},'*')})()</script>`;

function injectCloudInspector(html) {
  const s = String(html || '');
  if (!s || s.includes('__ab-tag')) return s;
  return /<\/body>/i.test(s) ? s.replace(/<\/body>/i, `${CLOUD_INSPECTOR_SNIPPET}</body>`) : `${s}${CLOUD_INSPECTOR_SNIPPET}`;
}
function frameEntryBySource(src) {
  return [...frames.entries()].find(([, f]) => f.iframe?.contentWindow === src) || null;
}
function frameByScreen(name) {
  return [...frames.values()].find((f) => f.screenName === name) || null;
}

const selectedScreens = new Set();
function syncSelectionUI() {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const phones = [...railEl.querySelectorAll('.phone')];
  const valid = new Set(phones.map((p) => p.dataset.name));
  for (const name of [...selectedScreens]) if (!valid.has(name)) selectedScreens.delete(name);
  phones.forEach((p) => p.classList.toggle('is-selected', selectedScreens.has(p.dataset.name)));
  const bar = $('#selBar');
  if (!bar) return;
  const n = selectedScreens.size;
  const visible = n > 0 && !$('#canvasBar')?.hidden;
  bar.hidden = !visible;
  if (visible) {
    $('#selCount').textContent = en ? `${n} / ${phones.length} selected` : `已选 ${n} / ${phones.length} 页`;
    $('#selCopyBtn').textContent = en ? `Copy ${n} screen${n > 1 ? 's' : ''} for AI` : `复制选中的 ${n} 页给 AI`;
    $('#selAllBtn').textContent = n === phones.length ? (en ? 'Deselect' : '取消全选') : (en ? 'Select All' : '全选');
    $('#selClearBtn').textContent = en ? 'Clear' : '取消';
  }
}
function toggleSelectScreen(name, multi = false) {
  if (!name) return;
  if (multi) {
    if (selectedScreens.has(name)) selectedScreens.delete(name);
    else selectedScreens.add(name);
  } else {
    if (selectedScreens.size === 1 && selectedScreens.has(name)) selectedScreens.clear();
    else { selectedScreens.clear(); selectedScreens.add(name); }
  }
  syncSelectionUI();
}
function clearSelectedScreens() {
  if (!selectedScreens.size) return;
  selectedScreens.clear();
  syncSelectionUI();
}
async function copySelectedScreens() {
  const names = [...selectedScreens];
  if (!names.length) return;
  const firstEl = railEl.querySelector(`.phone[data-name="${CSS.escape(names[0])}"]`);
  const styleId = firstEl?.dataset.styleId || detailData?.style?.id || state?.style?.id;
  if (!styleId) return;
  if (names.length === 1) {
    await copyStylePrompt(styleId, names[0]);
    return;
  }
  const st = state?.styles?.find((x) => x.id === styleId);
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  if (!requireSignInForCopy({ label: `${st?.name || styleId} (${names.length} 页)`, pending: { kind: 'style', styleId, screenName: names[0] } })) return;
  const parts = [];
  for (const sc of names) {
    const url = window.__APPBENCH_STATIC__
      ? `./prompts/${encodeURIComponent(styleId)}__${encodeURIComponent(sc)}.json`
      : `/api/style-prompt/${encodeURIComponent(styleId)}?screen=${encodeURIComponent(sc)}`;
    const data = await (await fetch(url)).json().catch(() => null);
    if (data?.prompt) parts.push(`/* ===== Screen: ${sc} ===== */\n${data.prompt}`);
  }
  if (!parts.length) return toast(en ? 'Copy failed' : '复制失败');
  const ok = await copyTextReliable(parts.join('\n\n'));
  if (!ok) return toast(en ? 'Browser blocked clipboard access' : '当前浏览器限制写入剪贴板，请用 Chrome / Safari 打开');
  flashCopyBtn($('#selCopyBtn'), en);
  toast(en ? `Copied ${parts.length} selected screens for AI ✓` : `✓ 已批量复制选中的 ${parts.length} 页复刻代码，直接粘贴给 AI`);
}

function makeFrame(s) {
  const el = document.createElement('article');
  el.className = 'phone' + (/unfolded/i.test(String(s.name || '')) ? ' is-unfolded' : /flex/i.test(String(s.name || '')) ? ' is-flex' : '');
  el.dataset.name = s.name;
  el.innerHTML = `<div class="device"><div class="bezel"><iframe sandbox="allow-scripts" title="${esc(s.title)}" loading="lazy"></iframe></div><div class="pin-layer"></div></div>
    <div class="cap"><button class="cap-sel" type="button" aria-label="选择此屏" title="勾选多选此屏">✓</button><span class="num" title="点击聚焦此屏"></span><span class="ttl" title="点击聚焦此屏"></span><button class="pins" type="button"></button><button class="cap-live" type="button">交互</button><button class="cap-copy" type="button">复制此屏给 AI</button><button class="cap-btn" type="button">整屏批注</button></div>`;
  const obj = { el, iframe: el.querySelector('iframe'), pinLayer: el.querySelector('.pin-layer'), src: '' };
  el.querySelector('.cap-sel').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSelectScreen(el.dataset.name, true);
  });
  // iframes get recreated inside .bezel, so listen for load in the capture phase on the article itself
  el.addEventListener('load', (e) => {
    if (e.target?.tagName !== 'IFRAME') return;
    const entry = [...frames.entries()].find(([, v]) => v.el === el);
    if (entry) syncFrame(entry[0]);
  }, true);
  const focusThis = () => {
    const idx = [...railEl.children].indexOf(el);
    if (idx >= 0) focusScreen(idx, true);
  };
  el.querySelector('.cap .num').addEventListener('click', focusThis);
  el.querySelector('.cap .ttl').addEventListener('click', focusThis);
  el.querySelector('.cap-btn').addEventListener('click', () => {
    openComposer({ screen: el.dataset.name, selector: null, target: '整屏', snippet: '', chain: [], rect: null, box: null });
  });
  el.querySelector('.cap-copy').addEventListener('click', (e) => {
    const sid = el.dataset.styleId;
    if (sid) copyStylePrompt(sid, el.dataset.name, e.currentTarget);
  });
  el.querySelector('.cap-live').addEventListener('click', (e) => {
    if (el.classList.contains('is-live')) return exitLive();
    const url = e.currentTarget.dataset.liveUrl;
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    setLive(el);
  });
  el.querySelector('.pins').addEventListener('click', () => {
    fbTab = 'open';
    setDrawer(true);
    renderFeedback();
  });
  return obj;
}

function renderRail(list, { isProject, styleId, isShowcase, cloudKey = '', openLiveInTab = false }) {
  const rail = railEl;
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const projKey = cloudKey || (isProject ? encodeURIComponent(state?.dir || 'default') : 'sc');
  const keys = list.map((s) => `${projKey}:${styleId}:${s.name}`);
  for (const [k, f] of frames) if (!keys.includes(k)) { f.el.remove(); frames.delete(k); }

  let changed = null;
  list.forEach((s, i) => {
    const key = keys[i];
    let f = frames.get(key);
    if (!f) { f = makeFrame(s); frames.set(key, f); }
    f.screenName = s.name;
    if (rail.children[i] !== f.el) rail.insertBefore(f.el, rail.children[i] || null);
    f.el.style.setProperty('--i', i);
    f.el.dataset.styleId = styleId;
    f.el.querySelector('.num').textContent = pad2(i + 1);
    const dispTitle = en && isShowcase ? humanizeScreenSlug(s.name) : s.title;
    f.el.querySelector('.ttl').textContent = dispTitle;
    const capBtn = f.el.querySelector('.cap-btn');
    const capCopy = f.el.querySelector('.cap-copy');
    const capLive = f.el.querySelector('.cap-live');
    const canAnn = canAnnotateView();
    capBtn.hidden = !canAnn;
    capBtn.textContent = en ? 'Annotate' : '整屏批注';
    capCopy.hidden = !isShowcase;
    capCopy.textContent = en ? 'Copy for AI' : '复制此屏给 AI';
    const open = canAnn ? (state.feedback || []).filter((x) => !x.resolved && x.screen === s.name).length : 0;
    f.el.querySelector('.pins').textContent = open ? (en ? `${open} notes` : `${open} 条批注`) : '';
    const bezel = f.el.querySelector('.bezel');
    if (s.directUrl) {
      if (f.src !== s.directUrl) {
        f.src = s.directUrl;
        bezel.innerHTML = `<iframe sandbox="allow-scripts" src="${esc(s.directUrl)}" title="${esc(s.title)}"></iframe>`;
        f.iframe = bezel.querySelector('iframe');
      }
    } else if (typeof s.renderedHtml === 'string' && s.renderedHtml) {
      const docSig = `srcdoc:${projKey}:${s.name}:${s.renderedHtml.length}`;
      if (f.src !== docSig) {
        f.src = docSig;
        bezel.innerHTML = `<iframe sandbox="allow-scripts" referrerpolicy="no-referrer" title="${esc(s.title)}"></iframe>`;
        f.iframe = bezel.querySelector('iframe');
        f.iframe.srcdoc = injectCloudInspector(s.renderedHtml);
      } else if (canAnn) {
        syncFrame(key, s.name);
      }
    } else if (s.previewImg) {
      if (f.src !== s.previewImg) {
        f.src = s.previewImg;
        bezel.innerHTML = `<img class="preview-shot" src="${esc(s.previewImg)}" loading="lazy" draggable="false" alt="${esc(s.title)}">`;
        f.iframe = null;
      }
    } else {
      if (!f.iframe) {
        bezel.innerHTML = `<iframe sandbox="allow-scripts" title="${esc(s.title)}" loading="lazy"></iframe>`;
        f.iframe = bezel.querySelector('iframe');
      }
      const src = (isShowcase
        ? `/showcase/${encodeURIComponent(styleId)}/${encodeURIComponent(s.name)}?v=${Math.round(s.mtime)}`
        : `/screen/${encodeURIComponent(s.name)}?${isProject ? 'edit&' : ''}style=${encodeURIComponent(styleId)}&p=${projKey}&v=${Math.round(s.mtime)}`) + (styleRevision ? `&styleRev=${styleRevision}` : '');
      if (f.src !== src) {
        if (f.src && isProject) changed = f;
        f.src = src;
        f.iframe.src = src;
      } else if (isProject) {
        syncFrame(key, s.name);
      }
    }
    capLive.hidden = !f.iframe;
    const liveUrl = openLiveInTab && f.iframe?.src;
    if (liveUrl && /^https?:\/\//i.test(liveUrl)) {
      capLive.dataset.liveUrl = liveUrl;
      capLive.title = en ? 'Open in a new tab' : '在新标签页中打开';
    } else {
      delete capLive.dataset.liveUrl;
      capLive.removeAttribute('title');
    }
    capLive.textContent = f.el.classList.contains('is-live') ? (en ? 'Exit' : '退出交互') : (en ? 'Interact' : '交互');
  });
  $('#empty').hidden = list.length > 0;
  $('#rail').hidden = list.length === 0;
  updateRailLayout(list.length);
  const ck = isProject ? `proj:${state?.dir || ''}` : cloudKey ? cloudKey.split(':').slice(0, 2).join(':') : `sc:${styleId}`;
  renderCanvasBar(list, isProject);
  syncCanvasKey(ck, isProject, list.length);
  if (changed) flash(changed);
}

function syncFrame(key, name) {
  const f = frames.get(key);
  if (!f?.iframe?.contentWindow || !state || !canAnnotateView()) {
    if (f?.pinLayer) f.pinLayer.innerHTML = '';
    return;
  }
  const screenName = name || f.screenName || key.split(':').slice(2).join(':');
  const items = (state.feedback || [])
    .filter((x) => !x.resolved && x.screen === screenName)
    .map((x) => ({ selector: x.selector || null, box: x.box || null, n: x.id, text: String(x.text || '').slice(0, 160) }));
  f.iframe.contentWindow.postMessage({ __ab: 'mode', on: commenting }, '*');
  f.iframe.contentWindow.postMessage({ __ab: 'pins', items }, '*');
}
const syncAll = () => { for (const k of frames.keys()) syncFrame(k); };

function renderFramePins(f, rects) {
  const layer = f?.pinLayer;
  if (!layer || !state || !canAnnotateView()) return;
  const openMap = new Map(state.feedback.filter((x) => !x.resolved).map((x) => [x.id, x]));
  const frag = document.createDocumentFragment();
  let wholeIdx = 0;
  for (const r of rects || []) {
    const fb = openMap.get(Number(r.id));
    if (!fb) continue;
    if (r.box) {
      const bx = document.createElement('div');
      bx.className = `c-box${pinPopId === fb.id ? ' is-active' : ''}`;
      bx.dataset.pid = fb.id;
      bx.style.left = `${r.box.x}px`;
      bx.style.top = `${r.box.y}px`;
      bx.style.width = `${r.box.w}px`;
      bx.style.height = `${r.box.h}px`;
      frag.appendChild(bx);
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `c-pin${r.box ? ' is-region' : r.whole ? ' is-whole' : ''}${pinPopId === fb.id ? ' is-active' : ''}`;
    btn.dataset.pid = fb.id;
    const px = r.whole ? 364 : r.x;
    const py = r.whole ? 56 + wholeIdx++ * 34 : r.y;
    btn.style.left = `${px}px`;
    btn.style.top = `${py}px`;
    btn.innerHTML = `${fb.id}<span class="c-pin-tip">${esc(fb.text)}</span>`;
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      openPinPop(fb.id, btn);
    });
    btn.addEventListener('pointerenter', () => {
      if (fb.selector || fb.box) f.iframe?.contentWindow?.postMessage({ __ab: 'select', selector: fb.selector || null, box: fb.box || null }, '*');
    });
    btn.addEventListener('pointerleave', () => {
      if (pinPopId !== fb.id && !pending) f.iframe?.contentWindow?.postMessage({ __ab: 'select', selector: null, box: null }, '*');
    });
    frag.appendChild(btn);
  }
  layer.innerHTML = '';
  layer.appendChild(frag);
  if (pinPopId) positionPinPop();
}

function flash(f) {
  f.el.classList.add('is-new');
  const i = [...railEl.children].indexOf(f.el);
  if (i >= 0 && !isPhoneVisible(f.el)) panToScreen(i, true);
  setTimeout(() => f.el.classList.remove('is-new'), 1800);
}

/* ---------- infinite canvas camera (Figma-style pan / zoom-to-cursor / fit) ---------- */
const stageEl = $('#stage');
const railEl = $('#rail');
const Z_MIN = 0.08;
const Z_MAX = 2;
const cam = { x: 0, y: 0, z: zoom };
let camKey = '';
let camFitted = false;
let camAnimRaf = 0;
let camSaveTimer = 0;
let camCurRaf = 0;
let curScreenIdx = -1;
let railCount = 0;
let railLayout = localStorage.getItem('ab-rail-layout') === 'grid' ? 'grid' : 'row';

const clampZ = (z) => Math.max(Z_MIN, Math.min(Z_MAX, z));
const isRailActive = () => document.body.classList.contains('is-rail-view') && !railEl.hidden && railEl.children.length > 0;

function applyCam() {
  zoom = cam.z;
  railEl.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.z})`;
  railEl.style.setProperty('--z', cam.z);
  document.body.classList.toggle('is-zoom-low', cam.z < 0.56);
  let g = 24 * cam.z;
  while (g < 12) g *= 4;
  stageEl.style.setProperty('--grid', `${g}px`);
  stageEl.style.setProperty('--bgx', `${cam.x % g}px`);
  stageEl.style.setProperty('--bgy', `${cam.y % g}px`);
  const zv = $('#zoomVal');
  if (zv) zv.textContent = `${Math.round(cam.z * 100)}%`;
  localStorage.setItem('ab-zoom', String(cam.z));
  clearTimeout(camSaveTimer);
  camSaveTimer = setTimeout(() => {
    if (camKey) localStorage.setItem(`ab-cam:${camKey}`, JSON.stringify({ x: cam.x, y: cam.y, z: cam.z }));
  }, 300);
  if (!camCurRaf) camCurRaf = requestAnimationFrame(() => { camCurRaf = 0; updateCurrentScreen(); });
  if (pending && !$('#composer').hidden) positionComposer();
  if (pinPopId && !$('#pinPop').hidden) positionPinPop();
}
function applyZoom() { applyCam(); }

function stopCamAnim() {
  if (camAnimRaf) { cancelAnimationFrame(camAnimRaf); camAnimRaf = 0; }
}
function animateCam(target, dur = 320) {
  stopCamAnim();
  const from = { ...cam };
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    cam.x = from.x + (target.x - from.x) * e;
    cam.y = from.y + (target.y - from.y) * e;
    cam.z = from.z + (target.z - from.z) * e;
    applyCam();
    camAnimRaf = k < 1 ? requestAnimationFrame(step) : 0;
  };
  camAnimRaf = requestAnimationFrame(step);
}
function setCam(target, animate) {
  if (animate) animateCam(target);
  else { stopCamAnim(); Object.assign(cam, target); applyCam(); }
}

function zoomAt(clientX, clientY, nextZ, animate = false) {
  const r = stageEl.getBoundingClientRect();
  const sx = clientX - r.left;
  const sy = clientY - r.top;
  const z2 = clampZ(nextZ);
  const k = z2 / cam.z;
  camFitted = false;
  setCam({ x: sx - (sx - cam.x) * k, y: sy - (sy - cam.y) * k, z: z2 }, animate);
}
function setZoom(next, animate = true) {
  const r = stageEl.getBoundingClientRect();
  zoomAt(r.left + r.width / 2, r.top + r.height / 2, next, animate);
}

function viewportPad() {
  const narrow = innerWidth <= 680;
  const drawerOpen = !$('#drawer').hidden && !narrow;
  return { t: narrow ? 52 : 70, b: narrow ? 76 : 92, l: narrow ? 20 : 56, r: (narrow ? 20 : 56) + (drawerOpen ? 360 : 0) };
}
function camForBox(box, maxZ = 1) {
  const p = viewportPad();
  const vw = Math.max(80, stageEl.clientWidth - p.l - p.r);
  const vh = Math.max(80, stageEl.clientHeight - p.t - p.b);
  const z = clampZ(Math.min(vw / box.w, vh / box.h, maxZ));
  return { x: p.l + (vw - box.w * z) / 2 - box.x * z, y: p.t + (vh - box.h * z) / 2 - box.y * z, z };
}
function fitAll(animate = true) {
  if (!railEl.children.length || railEl.hidden) return;
  if (document.body.classList.contains('is-web-detail')) {
    const p = viewportPad();
    const vw = Math.max(320, stageEl.clientWidth - p.l - p.r);
    const w = railEl.offsetWidth || 1296;
    const z = clampZ(Math.min(0.86, vw / w));
    setCam({ x: p.l + (vw - w * z) / 2, y: p.t + 16, z }, animate);
    camFitted = true;
    return;
  }
  setCam(camForBox({ x: 0, y: 0, w: railEl.offsetWidth, h: railEl.offsetHeight }, 1), animate);
  camFitted = true;
}
function phoneBox(el) {
  return { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth || 414, h: el.offsetHeight || 868 };
}
function focusScreen(i, animate = true) {
  const el = railEl.children[i];
  if (!el) return;
  curScreenIdx = -1;
  setCam(camForBox(phoneBox(el), 1), animate);
  camFitted = false;
}
function panToScreen(i, animate = true) {
  const el = railEl.children[i];
  if (!el) return;
  const b = phoneBox(el);
  const p = viewportPad();
  const vw = stageEl.clientWidth - p.l - p.r;
  const vh = stageEl.clientHeight - p.t - p.b;
  const z = b.h * cam.z > vh * 1.02 ? camForBox(b, 1).z : cam.z;
  setCam({ x: p.l + vw / 2 - (b.x + b.w / 2) * z, y: p.t + vh / 2 - (b.y + b.h / 2) * z, z }, animate);
  camFitted = false;
}
function isPhoneVisible(el) {
  const b = phoneBox(el);
  const x0 = cam.x + b.x * cam.z;
  const y0 = cam.y + b.y * cam.z;
  return x0 >= 0 && y0 >= 0 && x0 + b.w * cam.z <= stageEl.clientWidth && y0 + b.h * cam.z <= stageEl.clientHeight;
}
function updateCurrentScreen() {
  if (!isRailActive()) return;
  const vp = viewportPad();
  const wx = ((vp.l + (stageEl.clientWidth - vp.r)) / 2 - cam.x) / cam.z;
  const wy = ((vp.t + (stageEl.clientHeight - vp.b)) / 2 - cam.y) / cam.z;
  let best = 0;
  let bestD = Infinity;
  [...railEl.children].forEach((el, i) => {
    const d = Math.hypot(el.offsetLeft + 207 - wx, el.offsetTop + 434 - wy);
    if (d < bestD) { bestD = d; best = i; }
  });
  if (best === curScreenIdx) return;
  curScreenIdx = best;
  [...railEl.children].forEach((el, i) => el.classList.toggle('is-current', i === best));
  const chips = $('#cbChips');
  chips?.querySelectorAll('.cb-chip').forEach((c, i) => c.classList.toggle('is-on', i === best));
  const on = chips?.children[best];
  if (on) {
    const l = on.offsetLeft;
    const r = l + on.offsetWidth;
    if (l < chips.scrollLeft) chips.scrollLeft = l - 6;
    else if (r > chips.scrollLeft + chips.clientWidth) chips.scrollLeft = r - chips.clientWidth + 6;
  }
}

function gridCols(n) {
  if (document.body.classList.contains('is-web-detail')) return 1;
  if (document.body.classList.contains('is-desk-detail')) return Math.min(2, Math.max(1, n));
  if (n <= 5) return n;
  if (n <= 12) return Math.min(6, Math.ceil(n / 2));
  return Math.ceil(Math.sqrt(n * 2));
}
function updateRailLayout(n) {
  railCount = n;
  const isGrid = railLayout === 'grid' && n > 1;
  railEl.classList.toggle('is-grid', isGrid);
  railEl.style.setProperty('--cols', gridCols(n));
  $('#cbLayout')?.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset.l === railLayout));
}

function syncCanvasKey(key, isProject, count) {
  if (key === camKey) return;
  camKey = key;
  curScreenIdx = -1;
  exitLive();
  let saved = null;
  if (isProject) {
    try { saved = JSON.parse(localStorage.getItem(`ab-cam:${key}`) || 'null'); } catch {}
  }
  requestAnimationFrame(() => {
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) && Number.isFinite(saved.z)) {
      setCam({ x: saved.x, y: saved.y, z: clampZ(saved.z) }, false);
      camFitted = false;
      // Saved camera no longer shows anything (window resized / screens removed) -> refit
      const w = railEl.offsetWidth * cam.z;
      const h = railEl.offsetHeight * cam.z;
      if (cam.x > stageEl.clientWidth - 40 || cam.y > stageEl.clientHeight - 40 || cam.x + w < 40 || cam.y + h < 40) fitAll(false);
    } else if (innerWidth <= 680 && count > 1) {
      focusScreen(0, false);
    } else {
      fitAll(false);
    }
    updateCurrentScreen();
  });
}

let cbSig = '';
function renderCanvasBar(list, isProject) {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const notesBy = {};
  if (isProject || canAnnotateView()) for (const f of state.feedback || []) if (!f.resolved) notesBy[f.screen] = (notesBy[f.screen] || 0) + 1;
  const sig = `${en}|${list.map((s) => `${s.name}:${s.title}:${notesBy[s.name] || 0}`).join('|')}`;
  if (sig === cbSig) return;
  cbSig = sig;
  $('#cbChips').innerHTML = list
    .map((s, i) => `<button class="cb-chip${notesBy[s.name] ? ' has-notes' : ''}${i === curScreenIdx ? ' is-on' : ''}" type="button" data-i="${i}" title="${esc(s.title || s.name)}">${pad2(i + 1)}</button>`)
    .join('');
  $('#cbTip').textContent = en ? 'Drag to pan · ⌘/Ctrl + scroll to zoom · Double-click a phone to interact' : '拖拽平移 · ⌘/Ctrl + 滚轮缩放 · 双击手机可交互';
  $('#cbFitTxt').textContent = en ? 'Fit' : '适应';
}
$('#cbChips').addEventListener('click', (e) => {
  const b = e.target.closest('.cb-chip');
  if (b) focusScreen(Number(b.dataset.i));
});
$('#cbPrev').addEventListener('click', () => panToScreen(Math.max(0, (curScreenIdx < 0 ? 0 : curScreenIdx) - 1)));
$('#cbNext').addEventListener('click', () => panToScreen(Math.min(railCount - 1, (curScreenIdx < 0 ? 0 : curScreenIdx) + 1)));
$('#cbFit').addEventListener('click', () => fitAll(true));
$('#cbLayout').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-l]');
  if (!b || b.dataset.l === railLayout) return;
  railLayout = b.dataset.l;
  localStorage.setItem('ab-rail-layout', railLayout);
  updateRailLayout(railCount);
  requestAnimationFrame(() => fitAll(true));
});

/* zoom controls + menu */
$('#zoomIn').addEventListener('click', () => setZoom(cam.z * 1.25));
$('#zoomOut').addEventListener('click', () => setZoom(cam.z / 1.25));
$('#zoomVal').addEventListener('click', (e) => {
  e.stopPropagation();
  $('#zoomMenu').hidden = !$('#zoomMenu').hidden;
});
$('#zoomMenu').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-zm]');
  if (!b) return;
  $('#zoomMenu').hidden = true;
  const v = b.dataset.zm;
  if (v === 'fit') fitAll(true);
  else if (v === 'focus') focusScreen(Math.max(0, curScreenIdx));
  else setZoom(Number(v));
});
document.addEventListener('click', (e) => {
  if (!$('#zoomMenu').hidden && !e.target.closest('#zoomWrap')) $('#zoomMenu').hidden = true;
});
window.addEventListener('resize', () => {
  if (!isRailActive()) return;
  if (camFitted) {
    if (innerWidth <= 680 && railCount > 1) focusScreen(Math.max(0, curScreenIdx), false);
    else fitAll(false);
  } else applyCam();
});

/* live (interactive) phone: double-click a phone to click / scroll inside it, Esc or click outside to leave */
function setLive(el, silent = false) {
  if (!el || !el.querySelector('.bezel iframe')) return;
  if (commenting) setCommenting(false);
  railEl.querySelectorAll('.phone.is-live').forEach((p) => p !== el && p.classList.remove('is-live'));
  el.classList.add('is-live');
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const btn = el.querySelector('.cap-live');
  if (btn) btn.textContent = en ? 'Exit' : '退出交互';
  if (!silent) toast(en ? 'Interactive mode · click & scroll inside the page · Esc to exit' : '交互模式：可直接点击、滚动页面 · Esc 退出');
}
function exitLive() {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  railEl.querySelectorAll('.phone.is-live').forEach((p) => {
    p.classList.remove('is-live');
    const btn = p.querySelector('.cap-live');
    if (btn) btn.textContent = en ? 'Interact' : '交互';
  });
}
const hasLive = () => Boolean(railEl.querySelector('.phone.is-live'));

/* pointer / wheel / keyboard input */
(() => {
  let panning = false;
  let moved = false;
  let spaceHeld = false;
  let startX = 0;
  let startY = 0;
  let camX0 = 0;
  let camY0 = 0;
  let lastX = 0;
  let lastY = 0;
  let lastT = 0;
  let velX = 0;
  let velY = 0;
  let downTarget = null;
  let lastTap = { t: 0, el: null };
  const touches = new Map();
  let pinch = null;

  const startInertia = () => {
    stopCamAnim();
    if (Math.abs(velX) < 0.6 && Math.abs(velY) < 0.6) return;
    const step = () => {
      velX *= 0.92;
      velY *= 0.92;
      if (Math.abs(velX) < 0.3 && Math.abs(velY) < 0.3) { camAnimRaf = 0; return; }
      cam.x += velX;
      cam.y += velY;
      applyCam();
      camAnimRaf = requestAnimationFrame(step);
    };
    camAnimRaf = requestAnimationFrame(step);
  };

  stageEl.addEventListener('pointerdown', (e) => {
    if (!isRailActive()) return;
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: cam.x, cy: cam.y };
        panning = false;
        return;
      }
    }
    const isMiddle = e.button === 1;
    const isLeft = e.button === 0;
    if (!isMiddle && !isLeft) return;
    if (!isMiddle && !spaceHeld && e.target.closest('button, a, input, textarea, select, .composer, .pin-pop, .cap .num, .cap .ttl')) return;
    stopCamAnim();
    panning = true;
    moved = false;
    downTarget = e.target;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    lastT = performance.now();
    velX = velY = 0;
    camX0 = cam.x;
    camY0 = cam.y;
    try { stageEl.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  });

  window.addEventListener('pointermove', (e) => {
    if (pinch && touches.has(e.pointerId)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...touches.values()];
      if (!b) return;
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const r = stageEl.getBoundingClientRect();
      const z2 = clampZ(pinch.z * (d / pinch.d));
      const k = z2 / pinch.z;
      const sx = pinch.mx - r.left;
      const sy = pinch.my - r.top;
      cam.z = z2;
      cam.x = sx - (sx - pinch.cx) * k + (mx - pinch.mx);
      cam.y = sy - (sy - pinch.cy) * k + (my - pinch.my);
      camFitted = false;
      applyCam();
      return;
    }
    if (!panning) return;
    const now = performance.now();
    const dt = Math.max(1, now - lastT);
    velX = (e.clientX - lastX) * (16 / dt);
    velY = (e.clientY - lastY) * (16 / dt);
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = now;
    if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) > 3) {
      moved = true;
      document.body.classList.add('is-panning');
    }
    if (!moved) return;
    cam.x = camX0 + (e.clientX - startX);
    cam.y = camY0 + (e.clientY - startY);
    camFitted = false;
    applyCam();
  });

  const endPan = (e) => {
    if (e && touches.has(e.pointerId)) {
      touches.delete(e.pointerId);
      if (touches.size < 2) pinch = null;
    }
    if (!panning) return;
    panning = false;
    document.body.classList.remove('is-panning');
    if (moved) { startInertia(); return; }
    // plain click / tap on the canvas
    const phone = downTarget?.closest?.('.phone');
    const now = performance.now();
    if (phone && lastTap.el === phone && now - lastTap.t < 340) {
      lastTap = { t: 0, el: null };
      if (!commenting) setLive(phone);
      return;
    }
    lastTap = { t: now, el: phone };
    if (hasLive() && !downTarget?.closest?.('.phone.is-live')) exitLive();
    if (pinPopId && !downTarget?.closest?.('.c-pin, .pin-pop')) closePinPop();
    if (!commenting && !hasLive() && !downTarget?.closest?.('.cap button, .c-pin, .pin-pop')) {
      if (phone) toggleSelectScreen(phone.dataset.name, Boolean(e?.shiftKey || e?.metaKey || e?.ctrlKey));
      else if (downTarget === stageEl || downTarget === railEl) clearSelectedScreens();
    }
  };
  $('#selCopyBtn')?.addEventListener('click', copySelectedScreens);
  $('#selAllBtn')?.addEventListener('click', () => {
    const phones = [...railEl.querySelectorAll('.phone')];
    if (selectedScreens.size === phones.length) selectedScreens.clear();
    else phones.forEach((p) => selectedScreens.add(p.dataset.name));
    syncSelectionUI();
  });
  $('#selClearBtn')?.addEventListener('click', clearSelectedScreens);
  window.addEventListener('pointerup', endPan);
  window.addEventListener('pointercancel', endPan);
  window.addEventListener('blur', () => {
    spaceHeld = false;
    document.body.classList.remove('is-space-pan');
    endPan();
  });

  const wheelPan = (dx, dy, shift) => {
    const fitsY = railEl.offsetHeight * cam.z <= stageEl.clientHeight;
    if (shift) { cam.x -= dy || dx; }
    else if (railLayout === 'row' && Math.abs(dx) < 1 && fitsY) { cam.x -= dy; }
    else { cam.x -= dx; cam.y -= dy; }
    camFitted = false;
    applyCam();
  };
  const wheelZoomFactor = (dy) => Math.exp(-Math.max(-60, Math.min(60, dy)) * 0.01);

  stageEl.addEventListener('wheel', (e) => {
    if (!isRailActive()) return;
    e.preventDefault();
    stopCamAnim();
    const mul = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? stageEl.clientHeight : 1;
    if (e.ctrlKey || e.metaKey) {
      zoomAt(e.clientX, e.clientY, cam.z * wheelZoomFactor(e.deltaY * mul));
      return;
    }
    wheelPan(e.deltaX * mul, e.deltaY * mul, e.shiftKey);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (!isRailActive()) return;
    const typing = e.target.closest?.('input,textarea,select,[contenteditable]');
    if (e.code === 'Space' && !typing) {
      if (!spaceHeld) { spaceHeld = true; document.body.classList.add('is-space-pan'); }
      e.preventDefault();
      return;
    }
    if (typing) return;
    if (e.key === 'Escape' && pinPopId) { closePinPop(); e.stopImmediatePropagation(); return; }
    if (e.key === 'Escape' && hasLive()) { exitLive(); e.stopImmediatePropagation(); return; }
    if (e.shiftKey && e.code === 'Digit1') { e.preventDefault(); fitAll(true); return; }
    if (e.shiftKey && e.code === 'Digit2') { e.preventDefault(); focusScreen(Math.max(0, curScreenIdx)); return; }
    if (e.shiftKey && e.code === 'Digit0') { e.preventDefault(); setZoom(1); return; }
    if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (idx < railCount) { e.preventDefault(); focusScreen(idx, true); return; }
      }
      if (e.key === 'f' || e.key === 'F') { e.preventDefault(); focusScreen(Math.max(0, curScreenIdx), true); return; }
      if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        railLayout = railLayout === 'grid' ? 'row' : 'grid';
        localStorage.setItem('ab-rail-layout', railLayout);
        updateRailLayout(railCount);
        requestAnimationFrame(() => fitAll(true));
        return;
      }
    }
    if (e.key === '=' || e.key === '+') { e.preventDefault(); setZoom(cam.z * 1.25); return; }
    if (e.key === '-' || e.key === '_') { e.preventDefault(); setZoom(cam.z / 1.25); return; }
    if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const cur = curScreenIdx < 0 ? 0 : curScreenIdx;
      panToScreen(Math.max(0, Math.min(railCount - 1, cur + (e.key === 'ArrowRight' ? 1 : -1))));
    }
  }, true);
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') { spaceHeld = false; document.body.classList.remove('is-space-pan'); }
  });

  // Events forwarded from inside phone iframes (only reachable in live / annotate mode)
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin && e.origin !== 'null') return;
    const d = e.data || {};
    const entry = frameEntryBySource(e.source);
    if (!entry) return;
    if (d.__ab === 'esc') {
      if (pinPopId) closePinPop();
      else if (pending) closeComposer();
      else if (hasLive()) exitLive();
      else if (commenting) setCommenting(false);
      return;
    }
    if (!isRailActive()) return;
    if (d.__ab === 'canvas-wheel') {
      stopCamAnim();
      if (d.zoom) {
        const ir = entry[1].iframe.getBoundingClientRect();
        const iw = entry[1].iframe.clientWidth || 390;
        const ih = entry[1].iframe.clientHeight || 844;
        const s = ir.width / iw;
        zoomAt(ir.left + (Number(d.x) || iw / 2) * s, ir.top + (Number(d.y) || ih / 2) * s, cam.z * wheelZoomFactor(Number(d.dy) || 0));
      } else {
        wheelPan(Number(d.dx) || 0, Number(d.dy) || 0, false);
      }
    } else if (d.__ab === 'space') {
      spaceHeld = !!d.down;
      document.body.classList.toggle('is-space-pan', spaceHeld);
    }
  });
})();

/* ---------- annotate mode ---------- */
function setCommenting(on) {
  commenting = on;
  if (on) { exitLive(); closePinPop(); }
  document.body.classList.toggle('commenting', on);
  $('#commentBtn').setAttribute('aria-pressed', String(on));
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  $('#hint').textContent = en
    ? 'Click an element or drag to box a region · Space + drag to pan · Esc to exit'
    : '点选元素或按住拖框选区 · 空格 + 拖动平移 · Esc 退出';
  $('#hint').hidden = !on;
  if (!on && pending) closeComposer();
  syncAll();
}
$('#commentBtn').addEventListener('click', () => setCommenting(!commenting));

window.addEventListener('message', (e) => {
  if (e.origin !== location.origin && e.origin !== 'null') return;
  const d = e.data || {};
  if (!canAnnotateView()) return;
  const entry = frameEntryBySource(e.source);
  if (!entry) return;
  if (d.__ab === 'ready') {
    syncFrame(entry[0]);
  } else if (d.__ab === 'pin-rects') {
    renderFramePins(entry[1], d.rects);
  } else if (d.__ab === 'pick') {
    closePinPop();
    const screenName = entry[1].screenName || entry[0].split(':').slice(2).join(':');
    openComposer({
      screen: screenName,
      selector: d.selector || null,
      target: d.target || '整屏',
      snippet: d.snippet || '',
      chain: Array.isArray(d.chain) ? d.chain.slice(0, 5) : [],
      rect: d.rect || null,
      box: d.box || null,
    });
    // Gently zoom in if user picked an element while zoomed far out
    if (cam.z < 0.62 && innerWidth > 680) {
      const el = entry[1].el;
      const b = phoneBox(el);
      const p = viewportPad();
      const vw = stageEl.clientWidth - p.l - p.r;
      const vh = stageEl.clientHeight - p.t - p.b;
      const targetZ = Math.min(0.78, Math.max(cam.z, (vh * 0.9) / b.h));
      const tx = p.l + Math.max(24, (vw - b.w * targetZ - 380) / 2) - b.x * targetZ;
      const ty = p.t + (vh - b.h * targetZ) / 2 - b.y * targetZ;
      setCam({ x: tx, y: ty, z: targetZ }, true);
    }
  } else if (d.__ab === 'pin-click') {
    openPinPop(Number(d.id));
  }
});

const QUICK_ZH = [
  ['改颜色', '把颜色改成 '],
  ['调间距', '间距调整为 '],
  ['改字号', '字号改为 '],
  ['换文案', '文案改成「」'],
  ['对齐', '对齐方式改为 '],
  ['圆角', '圆角改为 '],
  ['删掉它', '删除这个元素'],
];
const QUICK_EN = [
  ['Color', 'Change the color to '],
  ['Spacing', 'Adjust spacing to '],
  ['Font size', 'Change font size to '],
  ['Copy', 'Change the text to ""'],
  ['Align', 'Align it '],
  ['Radius', 'Corner radius → '],
  ['Remove', 'Remove this element'],
];

function setComposerTarget(i) {
  if (!pending) return;
  const it = pending.chain?.[i];
  if (it) {
    pending.chainIdx = i;
    pending.selector = it.selector;
    pending.target = it.target;
    pending.snippet = it.snippet;
    frameByScreen(pending.screen)?.iframe?.contentWindow?.postMessage({ __ab: 'select', selector: it.selector }, '*');
  }
  renderComposerHead();
}
function renderComposerHead() {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const title = activeScreensList().find((s) => s.name === pending.screen)?.title || pending.screen;
  const tgt = pending.selector ? pending.target : pending.box ? pending.target : en ? 'Whole screen' : '整屏';
  $('#cScreen').innerHTML = `<b>${esc(title)}</b> · ${esc(tgt)}`;
  const chain = pending.chain || [];
  $('#cChain').innerHTML = chain.length > 1
    ? chain
        .map((c, i) => `<button class="cc-chip${i === (pending.chainIdx || 0) ? ' is-on' : ''}" type="button" data-ci="${i}" title="${esc(c.target)}">${i === 0 ? '' : '↑ '}${esc(c.short || c.target)}</button>`)
        .join('')
    : '';
}
$('#cChain').addEventListener('click', (e) => {
  const b = e.target.closest('.cc-chip');
  if (b) { setComposerTarget(Number(b.dataset.ci)); $('#cText').focus(); }
});
$('#cQuick').addEventListener('click', (e) => {
  const b = e.target.closest('.cq-chip');
  if (!b) return;
  const ta = $('#cText');
  const ins = b.dataset.ins || '';
  const s = ta.selectionStart ?? ta.value.length;
  const pre = ta.value.slice(0, s);
  const glue = pre && !/\s$/.test(pre) ? '；' : '';
  ta.value = pre + glue + ins + ta.value.slice(ta.selectionEnd ?? s);
  const caret = (pre + glue + ins).length - (ins.endsWith('」') || ins.endsWith('"') ? 1 : 0);
  ta.focus();
  ta.setSelectionRange(caret, caret);
});

function openComposer(p) {
  if (!state) return;
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  pending = { ...p, chainIdx: 0 };
  renderComposerHead();
  $('#cQuick').innerHTML = (en ? QUICK_EN : QUICK_ZH)
    .map(([l, ins]) => `<button class="cq-chip" type="button" data-ins="${esc(ins)}">${esc(l)}</button>`)
    .join('');
  $('#cText').placeholder = en ? 'What should change here?' : '这里要怎么改？例如：按钮改成深色实心胶囊，字号 15px';
  $('#cText').value = '';
  $('#composer').hidden = false;
  positionComposer();
  requestAnimationFrame(() => $('#cText').focus());
}
function positionComposer() {
  const box = $('#composer');
  if (!pending || box.hidden) return;
  box.classList.add('is-anchored');
  if (innerWidth <= 680) return;
  const f = frameByScreen(pending.screen);
  if (!f) return;
  const pr = f.el.querySelector('.bezel').getBoundingClientRect();
  let er = pr;
  if (pending.rect && f.iframe) {
    const ir = f.iframe.getBoundingClientRect();
    const s = ir.width / 390;
    er = { left: ir.left + pending.rect.x * s, top: ir.top + pending.rect.y * s, right: ir.left + (pending.rect.x + pending.rect.w) * s, bottom: ir.top + (pending.rect.y + pending.rect.h) * s };
  }
  const W = box.offsetWidth || 360;
  const H = box.offsetHeight || 220;
  const topMin = stageEl.getBoundingClientRect().top + 10;
  const rightLimit = innerWidth - 12 - (!$('#drawer').hidden ? 360 : 0);
  let x = pr.right + 16;
  let y = er.top - 14;
  if (x + W > rightLimit) x = pr.left - 16 - W;
  if (x < 12) {
    x = Math.max(12, Math.min(rightLimit - W, er.left));
    y = er.bottom + 10;
    if (y + H > innerHeight - 12) y = er.top - H - 10;
  }
  y = Math.max(topMin, Math.min(innerHeight - H - 12, y));
  box.style.left = `${Math.round(x)}px`;
  box.style.top = `${Math.round(y)}px`;
}
function closeComposer() {
  if (pending) frameByScreen(pending.screen)?.iframe?.contentWindow?.postMessage({ __ab: 'select', selector: null, box: null }, '*');
  $('#composer').hidden = true;
  pending = null;
}
async function sendComment() {
  const text = $('#cText').value.trim();
  if (!text || !pending) return;
  const { screen, selector, target, snippet, box } = pending;
  const btn = $('#cSend');
  btn.disabled = true;
  try {
    if (IS_PUBLIC_DEMO) {
      const list = loadCloudFeedback();
      const id = list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
      list.push({ id, created: new Date().toISOString(), resolved: false, screen, selector: selector || null, target: target || '整屏', snippet: snippet || '', ...(box ? { box } : {}), text });
      saveCloudFeedback(list);
      closeComposer();
      render();
      toast(abLang === 'en' ? 'Note saved · click "Copy for Agent" in Feedback to send to your AI' : '已记录 · 可继续批注，或在「反馈」中一键复制给 Agent');
      return;
    }
    const r = await fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ screen, selector, target, snippet, ...(box ? { box } : {}), text }) });
    if (!r.ok) throw new Error(String(r.status));
    closeComposer();
    toast(abLang === 'en' ? 'Note saved · keep clicking to add more, or tell your Agent "call get_feedback"' : '已记录 · 可继续点选下一处，或对 Agent 说「调用 get_feedback 处理批注」');
    load();
  } catch {
    toast(abLang === 'en' ? 'Save failed, please retry' : '保存失败，请重试');
  } finally {
    btn.disabled = false;
  }
}
$('#cSend').addEventListener('click', sendComment);
$('#cCancel').addEventListener('click', closeComposer);
$('#cClose').addEventListener('click', closeComposer);
$('#cText').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    sendComment();
  }
});

/* ---------- inline pin popover (#pinPop) ---------- */
function openPinPop(id) {
  const fb = state?.feedback?.find((x) => x.id === Number(id));
  if (!fb) { closePinPop(); return; }
  pinPopId = fb.id;
  pinPopEditing = false;
  renderPinPop();
  $('#pinPop').hidden = false;
  syncPinActiveState();
  const f = frameByScreen(fb.screen);
  if (f?.iframe?.contentWindow) {
    f.iframe.contentWindow.postMessage({ __ab: 'select', selector: fb.selector || null, box: fb.box || null }, '*');
  }
  requestAnimationFrame(positionPinPop);
}
function closePinPop() {
  if (!pinPopId) return;
  const fb = state?.feedback?.find((x) => x.id === pinPopId);
  if (fb) frameByScreen(fb.screen)?.iframe?.contentWindow?.postMessage({ __ab: 'select', selector: null, box: null }, '*');
  pinPopId = 0;
  pinPopEditing = false;
  if ($('#pinPop')) $('#pinPop').hidden = true;
  syncPinActiveState();
}
function syncPinActiveState() {
  railEl.querySelectorAll('.c-pin, .c-box').forEach((n) => n.classList.toggle('is-active', Number(n.dataset.pid) === pinPopId));
}
function renderPinPop() {
  const fb = state?.feedback?.find((x) => x.id === pinPopId);
  if (!fb) { closePinPop(); return; }
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const title = activeScreensList().find((s) => s.name === fb.screen)?.title || fb.screen;
  $('#ppId').textContent = fb.id;
  $('#ppMeta').textContent = `${title}${fb.box ? (en ? ' · Region' : ' · 框选区域') : fb.selector ? '' : (en ? ' · Whole screen' : ' · 整屏')}`;
  const tgt = $('#ppTarget');
  if (fb.selector || fb.box) {
    tgt.textContent = fb.target || fb.selector || '';
    tgt.hidden = false;
  } else {
    tgt.hidden = true;
  }
  const body = $('#ppBody');
  const edit = $('#ppEdit');
  if (pinPopEditing) {
    body.hidden = true;
    edit.hidden = false;
    edit.value = fb.text;
    $('#ppActs').innerHTML = `<button type="button" data-ppa="cancel">${en ? 'Cancel' : '取消'}</button><button type="button" class="is-primary" data-ppa="save">${en ? 'Save' : '保存'}</button>`;
    requestAnimationFrame(() => edit.focus());
  } else {
    body.hidden = false;
    body.textContent = fb.text;
    edit.hidden = true;
    $('#ppActs').innerHTML = `<button type="button" data-ppa="list">${en ? 'All notes' : '全部批注'}</button><span class="pp-spacer"></span><button type="button" data-ppa="edit">${en ? 'Edit' : '编辑'}</button><button type="button" class="is-danger" data-ppa="delete">${en ? 'Delete' : '删除'}</button>${fb.resolved ? '' : `<button type="button" class="is-primary" data-ppa="resolve">${en ? 'Done' : '完成'}</button>`}`;
  }
}
function positionPinPop() {
  const box = $('#pinPop');
  if (!pinPopId || !box || box.hidden) return;
  const pin = railEl.querySelector(`.c-pin[data-pid="${pinPopId}"]`);
  const fb = state?.feedback?.find((x) => x.id === pinPopId);
  const f = fb ? frameByScreen(fb.screen) : null;
  const anchor = pin ? pin.getBoundingClientRect() : f ? f.el.querySelector('.bezel').getBoundingClientRect() : null;
  if (!anchor) return;
  const W = box.offsetWidth || 304;
  const H = box.offsetHeight || 170;
  const topMin = stageEl.getBoundingClientRect().top + 10;
  const rightLimit = innerWidth - 12 - (!$('#drawer').hidden ? 360 : 0);
  let x = anchor.right + 12;
  let y = anchor.top - 12;
  if (x + W > rightLimit) x = anchor.left - 12 - W;
  if (x < 12) {
    x = Math.max(12, Math.min(rightLimit - W, anchor.left - W / 2));
    y = anchor.bottom + 12;
  }
  y = Math.max(topMin, Math.min(innerHeight - H - 12, y));
  box.style.left = `${Math.round(x)}px`;
  box.style.top = `${Math.round(y)}px`;
}
$('#ppClose')?.addEventListener('click', closePinPop);
$('#ppActs')?.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-ppa]');
  if (!b || !pinPopId) return;
  const id = pinPopId;
  const act = b.dataset.ppa;
  if (act === 'edit') { pinPopEditing = true; renderPinPop(); return; }
  if (act === 'cancel') { pinPopEditing = false; renderPinPop(); return; }
  if (act === 'list') {
    const fb = state?.feedback?.find((x) => x.id === id);
    closePinPop();
    if (fb) {
      fbTab = fb.resolved ? 'done' : 'open';
      setDrawer(true);
      renderFeedback();
      highlightFeedbackItem(fb.id);
    }
    return;
  }
  if (act === 'save') {
    const text = $('#ppEdit')?.value.trim();
    if (!text) return;
    if (IS_PUBLIC_DEMO) {
      const list = loadCloudFeedback();
      const it = list.find((x) => x.id === id);
      if (it) it.text = text;
      saveCloudFeedback(list);
      pinPopEditing = false;
      render();
      renderPinPop();
      return;
    }
    await fetch(`/api/feedback/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
    pinPopEditing = false;
    await load();
    renderPinPop();
    return;
  }
  if (act === 'resolve') {
    if (IS_PUBLIC_DEMO) {
      const list = loadCloudFeedback();
      const it = list.find((x) => x.id === id);
      if (it) it.resolved = true;
      saveCloudFeedback(list);
      closePinPop();
      render();
      return;
    }
    await fetch(`/api/feedback/${id}/resolve`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    closePinPop();
    load();
    return;
  }
  if (act === 'delete') {
    if (IS_PUBLIC_DEMO) {
      saveCloudFeedback(loadCloudFeedback().filter((x) => x.id !== id));
      closePinPop();
      render();
      return;
    }
    await fetch(`/api/feedback/${id}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: '{}' });
    closePinPop();
    load();
  }
});
$('#ppEdit')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('#ppActs button[data-ppa="save"]')?.click(); }
  if (e.key === 'Escape') { e.stopPropagation(); pinPopEditing = false; renderPinPop(); }
});

/* ---------- feedback drawer ---------- */
let fbTab = 'open';
let fbEditing = 0;
function renderFeedback() {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const open = state.feedback.filter((f) => !f.resolved);
  const done = state.feedback.filter((f) => f.resolved);
  const c = $('#fbCount');
  c.textContent = open.length;
  c.classList.toggle('has', open.length > 0);
  $('#fbTabOpen').textContent = open.length;
  $('#fbTabDone').textContent = done.length;
  $('#fbTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset.t === fbTab));
  const tabLbls = $('#fbTabs').querySelectorAll('.fb-tab-lbl');
  if (tabLbls[0]) tabLbls[0].textContent = en ? 'Open' : '待处理';
  if (tabLbls[1]) tabLbls[1].textContent = en ? 'Resolved' : '已完成';
  $('#fbCopyAll').textContent = en ? 'Copy for Agent' : '复制给 Agent';
  $('#fbCopyAll').hidden = open.length === 0;
  const titleOf = (n) => activeScreensList().find((s) => s.name === n)?.title || n;
  const list = (fbTab === 'open' ? open : done).sort((a, b) => b.id - a.id);
  $('#fbList').innerHTML = list.length
    ? list.map((f) => `<li class="fb${f.resolved ? ' is-done' : ''}" data-fid="${f.id}">
        <div class="fb-top"><span class="fb-id">${f.id}</span><span>${esc(titleOf(f.screen))}</span>${f.box ? `<span>· ${en ? 'Region' : '框选区域'}</span>` : f.selector ? '' : `<span>· ${en ? 'Whole screen' : '整屏'}</span>`}</div>
        ${f.selector || f.box ? `<div class="fb-target" title="${esc(f.selector || f.target)}">${esc(f.target)}</div>` : ''}
        ${fbEditing === f.id
          ? `<textarea class="fb-edit" data-edit="${f.id}">${esc(f.text)}</textarea>`
          : `<div class="fb-text">${esc(f.text)}</div>`}
        ${f.note ? `<div class="fb-note">Agent: ${esc(f.note)}</div>` : ''}
        <div class="fb-acts">${fbEditing === f.id
          ? `<button data-act="cancel-edit" data-id="${f.id}">${en ? 'Cancel' : '取消'}</button><button data-act="save-edit" data-id="${f.id}">${en ? 'Save' : '保存'}</button>`
          : `${f.resolved ? '' : `<button data-act="edit" data-id="${f.id}">${en ? 'Edit' : '编辑'}</button><button data-act="resolve" data-id="${f.id}">${en ? 'Mark Done' : '标记完成'}</button>`}<button data-act="delete" data-id="${f.id}">${en ? 'Delete' : '删除'}</button>`}</div>
      </li>`).join('')
    : fbTab === 'open'
      ? (en
          ? '<li class="fb-empty">No open notes. Turn on Annotate (C) and click any element on a screen.</li>'
          : '<li class="fb-empty">暂无待处理批注。按 C 打开「批注」，点选手机里的任意元素即可留言。</li>')
      : `<li class="fb-empty">${en ? 'Nothing resolved yet.' : '还没有已完成的批注。'}</li>`;
  if (fbEditing) requestAnimationFrame(() => $(`.fb-edit[data-edit="${fbEditing}"]`)?.focus());
}
function highlightFeedbackItem(id) {
  requestAnimationFrame(() => {
    const li = $(`#fbList .fb[data-fid="${id}"]`);
    if (!li) return;
    $('#fbList').querySelectorAll('.fb.is-focus').forEach((n) => n.classList.remove('is-focus'));
    li.classList.add('is-focus');
    li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}
function focusFeedback(fb) {
  const idx = [...railEl.children].findIndex((el) => el.dataset.name === fb.screen);
  if (idx < 0) return;
  focusScreen(idx, true);
  if (fb.selector || fb.box) {
    setTimeout(() => frameByScreen(fb.screen)?.iframe?.contentWindow?.postMessage({ __ab: 'flash', selector: fb.selector || null, box: fb.box || null }, '*'), 360);
  }
}
$('#fbTabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-t]');
  if (!b) return;
  fbTab = b.dataset.t;
  fbEditing = 0;
  renderFeedback();
});
$('#fbList').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) {
    if (e.target.closest('textarea')) return;
    const li = e.target.closest('.fb[data-fid]');
    const fb = li && state.feedback.find((x) => x.id === Number(li.dataset.fid));
    if (fb) { highlightFeedbackItem(fb.id); focusFeedback(fb); }
    return;
  }
  const id = Number(b.dataset.id);
  const act = b.dataset.act;
  if (act === 'edit') { fbEditing = id; renderFeedback(); return; }
  if (act === 'cancel-edit') { fbEditing = 0; renderFeedback(); return; }
  if (act === 'save-edit') {
    const text = $(`.fb-edit[data-edit="${id}"]`)?.value.trim();
    if (!text) return;
    if (IS_PUBLIC_DEMO) {
      const list = loadCloudFeedback();
      const it = list.find((x) => x.id === id);
      if (it) it.text = text;
      saveCloudFeedback(list);
      fbEditing = 0;
      render();
      return;
    }
    await fetch(`/api/feedback/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
    fbEditing = 0;
  } else if (act === 'resolve') {
    if (IS_PUBLIC_DEMO) {
      const list = loadCloudFeedback();
      const it = list.find((x) => x.id === id);
      if (it) it.resolved = true;
      saveCloudFeedback(list);
      render();
      return;
    }
    await fetch(`/api/feedback/${id}/resolve`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  } else if (act === 'delete') {
    if (IS_PUBLIC_DEMO) {
      saveCloudFeedback(loadCloudFeedback().filter((x) => x.id !== id));
      render();
      return;
    }
    await fetch(`/api/feedback/${id}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: '{}' });
  }
  load();
});
$('#fbList').addEventListener('keydown', (e) => {
  const ta = e.target.closest('.fb-edit');
  if (!ta) return;
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $(`button[data-act="save-edit"][data-id="${ta.dataset.edit}"]`)?.click(); }
  if (e.key === 'Escape') { e.stopPropagation(); fbEditing = 0; renderFeedback(); }
});
$('#fbCopyAll').addEventListener('click', async () => {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const open = state.feedback.filter((f) => !f.resolved).sort((a, b) => a.id - b.id);
  if (!open.length) return;
  const titleOf = (n) => activeScreensList().find((s) => s.name === n)?.title || n;
  const lines = open.map((f) => {
    const loc = f.box
      ? `${en ? 'Region' : '框选区域'} (${f.box.x},${f.box.y} ${f.box.w}×${f.box.h})`
      : f.selector
        ? `${en ? 'Target' : '目标'}：${f.target}（${f.selector}）`
        : en ? 'Whole screen' : '整屏';
    return `#${f.id} [${titleOf(f.screen)} · ${f.screen}] ${loc}\n   → ${f.text}`;
  });
  const txt = en
    ? `Please resolve these ScreenStudio annotations (${open.length}). Edit design/<screen>.html accordingly, then call resolve_feedback for each id:\n\n${lines.join('\n')}`
    : `请处理以下 ScreenStudio 批注（共 ${open.length} 条），修改对应 design/<屏幕>.html，完成后逐条调用 resolve_feedback 标记：\n\n${lines.join('\n')}`;
  try { await navigator.clipboard.writeText(txt); toast(en ? 'Copied — paste it to your Agent' : '已复制，直接粘贴给 Agent 即可'); } catch { toast(en ? 'Copy failed' : '复制失败'); }
});
function setDrawer(open) {
  $('#drawer').hidden = !open;
  document.body.classList.toggle('drawer-open', open);
  $('#fbBtn').setAttribute('aria-expanded', String(open));
  if (!open) fbEditing = 0;
}
$('#fbBtn').addEventListener('click', () => setDrawer($('#drawer').hidden));
$('#drawerClose').addEventListener('click', () => setDrawer(false));

/* ---------- multi-project workspace switcher ---------- */
function shortenDir(d) {
  const s = String(d || '');
  return s.replace(/^\/Users\/[^/]+/, '~').replace(/^\/home\/[^/]+/, '~');
}

function renderProjectPop() {
  const listEl = $('#projList');
  if (!listEl || !state) return;
  const en = typeof abLang !== 'undefined' && abLang === 'en';

  if (IS_PUBLIC_DEMO) {
    const maxP = cloudMaxProjects || 1;
    if ($('#projPopTitle')) {
      $('#projPopTitle').textContent = en
        ? `Cloud Projects (${cloudProjects.length} / ${maxP})`
        : `云端项目（${cloudProjects.length} / ${maxP}）`;
    }
    if ($('#projPopNewBtn')) $('#projPopNewBtn').hidden = true;
    if ($('#projRenameBtn')) {
      $('#projRenameBtn').hidden = true;
    }
    if ($('#projPopDir')) {
      $('#projPopDir').textContent = en ? 'Cloud Workspace' : '云空间';
    }
    listEl.innerHTML = cloudProjects
      .map((p) => {
        const isAct = cloudActiveProject?.slug === p.slug;
        const stObj = state.styles?.find((s) => s.id === p.style);
        const stLabel = en ? (stObj?.en || p.style) : (stObj?.name || p.style);
        const swatch = stObj?.swatch || [];
        return `<div class="proj-item${isAct ? ' is-active' : ''}" data-cloud-slug="${esc(p.slug)}">
        <div class="proj-item-main">
          <div class="proj-item-top">
            <span class="sw">${swatch.slice(0, 3).map((c) => `<i style="background:${safeCssColor(c)}"></i>`).join('')}</span>
            <b>${esc(p.name)}</b>
            ${isAct ? `<span class="proj-active-tag">${en ? 'Active' : '当前'}</span>` : ''}
          </div>
          <div class="proj-item-sub">
            <span>${Number(p.screenCount || 0)} ${en ? 'screens' : '屏'} · ${esc(stLabel)}</span>
          </div>
        </div>
        <button type="button" class="proj-item-rm" data-rm-cloud="${esc(p.slug)}" title="${en ? 'Delete from cloud' : '从云端删除'}">×</button>
      </div>`;
      })
      .join('');
    return;
  }

  if ($('#projPopNewBtn')) $('#projPopNewBtn').hidden = false;
  if ($('#projRenameBtn')) $('#projRenameBtn').hidden = false;
  const projs = state.projects || [];
  if ($('#projPopTitle')) {
    $('#projPopTitle').textContent = en ? `Projects (${projs.length})` : `我的项目列表（${projs.length}）`;
  }
  if ($('#projPopNewBtn')) $('#projPopNewBtn').textContent = en ? '+ New Project' : '+ 新建项目';
  if ($('#projNewQuickBtn')) $('#projNewQuickBtn').textContent = en ? '+ New Project' : '+ 新建项目';
  if ($('#projRenameBtn')) $('#projRenameBtn').textContent = en ? 'Rename' : '重命名当前';
  if ($('#projPopDir')) $('#projPopDir').textContent = shortenDir(state.dir);

  listEl.innerHTML = projs
    .map(
      (p) => {
        const stObj = state.styles?.find((s) => s.id === p.style);
        const stLabel = en ? (stObj?.en || p.styleName) : p.styleName;
        return `<div class="proj-item${p.active ? ' is-active' : ''}" data-proj-dir="${esc(p.dir)}">
        <div class="proj-item-main">
          <div class="proj-item-top">
            <span class="sw">${(p.swatch || []).slice(0, 3).map((c) => `<i style="background:${safeCssColor(c)}"></i>`).join('')}</span>
            <b>${esc(p.name)}</b>
            ${p.active ? `<span class="proj-active-tag">${en ? 'Active' : '当前'}</span>` : ''}
          </div>
          <div class="proj-item-sub">
            <span>${p.screenCount} ${en ? 'screens' : '屏'} · ${esc(stLabel)}</span>
            <span>· ${esc(shortenDir(p.dir))}</span>
          </div>
        </div>
        ${projs.length > 1 ? `<button type="button" class="proj-item-rm" data-rm-dir="${esc(p.dir)}" title="${en ? 'Remove from list (keeps files)' : '从列表移除（保留本地文件）'}">×</button>` : ''}
      </div>`;
      },
    )
    .join('');
}

function setProjPop(open) {
  const pop = $('#projPop');
  if (!pop) return;
  pop.hidden = !open;
  $('#projSwitchBtn')?.setAttribute('aria-expanded', String(open));
  if (open) renderProjectPop();
}

function openNewProjModal() {
  setProjPop(false);
  const m = $('#newProjModal');
  if (!m) return;
  const sel = $('#npStyleSelect');
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  if (sel && state?.styles?.length) {
    sel.innerHTML = state.styles
      .map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.en || s.id)}) — ${esc(s.scene || s.category || '')}</option>`)
      .join('');
    sel.value = state.style || state.styles[0].id;
  }
  if ($('#npNameInput')) $('#npNameInput').value = '';
  if ($('#npDirInput')) $('#npDirInput').value = '';
  if ($('#newProjTitle')) $('#newProjTitle').textContent = en ? 'Create or Link a Project' : '新建或关联独立项目';
  m.hidden = false;
  setTimeout(() => $('#npNameInput')?.focus(), 40);
}
function closeNewProjModal() {
  const m = $('#newProjModal');
  if (m) m.hidden = true;
}

$('#projSwitchBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  setProjPop(!!$('#projPop')?.hidden);
});
$('#projPopNewBtn')?.addEventListener('click', openNewProjModal);
$('#projNewQuickBtn')?.addEventListener('click', openNewProjModal);
$('#newProjClose')?.addEventListener('click', closeNewProjModal);
$('#npCancelBtn')?.addEventListener('click', closeNewProjModal);
$('#newProjModal')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) closeNewProjModal(); });

$('#projList')?.addEventListener('click', async (e) => {
  const rmCloudBtn = e.target.closest('button[data-rm-cloud]');
  if (rmCloudBtn && IS_PUBLIC_DEMO) {
    e.stopPropagation();
    const slug = rmCloudBtn.dataset.rmCloud;
    const en = typeof abLang !== 'undefined' && abLang === 'en';
    if (!window.confirm(en ? 'Delete this cloud project and its share link?' : '确定从官网云空间删除该项目及其分享链接吗？（本地文件不受影响）')) return;
    const r = await fetch('/api/pro/projects', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${authAccessToken}`,
      },
      body: JSON.stringify({ action: 'delete', slug }),
    });
    if (r.ok) {
      cloudProjectsLoaded = false;
      await fetchCloudProjects();
      setProjPop(false);
      toast(en ? 'Cloud project deleted ✓' : '已从云空间移除 ✓');
    }
    return;
  }
  const cloudRow = e.target.closest('.proj-item[data-cloud-slug]');
  if (cloudRow && IS_PUBLIC_DEMO) {
    const slug = cloudRow.dataset.cloudSlug;
    setProjPop(false);
    if (slug && slug !== cloudActiveProject?.slug) {
      await fetchCloudProjects(slug);
      $('#stage')?.scrollTo({ top: 0, left: 0 });
    }
    return;
  }
  const rmBtn = e.target.closest('button[data-rm-dir]');
  if (rmBtn) {
    e.stopPropagation();
    const dir = rmBtn.dataset.rmDir;
    await fetch('/api/projects/remove', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ dir }),
    });
    await load();
    renderProjectPop();
    toast(abLang === 'en' ? 'Removed from list (files kept on disk)' : '已从项目列表移除（本地文件已保留）');
    return;
  }
  const row = e.target.closest('.proj-item[data-proj-dir]');
  if (!row) return;
  const dir = row.dataset.projDir;
  setProjPop(false);
  if (dir === state?.dir) return;
  const r = await fetch('/api/projects/switch', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ dir }),
  });
  if (r.ok) {
    await load();
    $('#stage')?.scrollTo({ top: 0, left: 0 });
    toast(abLang === 'en' ? `Switched to "${state.project}"` : `已切换至项目「${state.project}」（Agent 已自动同步）`);
  }
});

function openCloudAuthModal() {
  const m = $('#cloudAuthModal');
  if (!m) return;
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  if ($('#cloudAuthTitle')) $('#cloudAuthTitle').textContent = en ? 'Connect Cloud Workspace' : '连接官网个人云空间';
  if ($('#cloudStep1Lbl')) {
    $('#cloudStep1Lbl').textContent = en
      ? '1 · Sign in & Copy Sync Token'
      : '1 · 登录官网复制同步口令';
  }
  if ($('#cloudOpenWebBtn')) $('#cloudOpenWebBtn').textContent = en ? 'Open Studio ↗' : '打开官网 ↗';
  if ($('#cloudAuthGuide')) {
    $('#cloudAuthGuide').textContent = en
      ? 'Open https://screenstudio.dev/studio/#project → click "Copy Cloud Sync Token"'
      : '打开 https://screenstudio.dev/studio/#project 登录后点击「复制云同步口令」';
  }
  if ($('#cloudStep2Lbl')) $('#cloudStep2Lbl').textContent = en ? '2 · Paste Cloud Sync Token (SBSYNC-...)' : '2 · 粘贴云同步口令（SBSYNC-...）';
  if ($('#cloudTokenInput')) {
    $('#cloudTokenInput').value = '';
    $('#cloudTokenInput').placeholder = en ? 'Paste SBSYNC-... token' : '粘贴 SBSYNC-... 口令';
  }
  if ($('#cloudAuthCancelBtn')) $('#cloudAuthCancelBtn').textContent = en ? 'Cancel' : '取消';
  if ($('#cloudAuthSubmitBtn')) $('#cloudAuthSubmitBtn').textContent = en ? 'Connect & Sync Now →' : '绑定并立即同步 →';
  m.hidden = false;
  setTimeout(() => $('#cloudTokenInput')?.focus(), 40);
}
function closeCloudAuthModal() {
  const m = $('#cloudAuthModal');
  if (m) m.hidden = true;
}
$('#cloudAuthClose')?.addEventListener('click', closeCloudAuthModal);
$('#cloudAuthCancelBtn')?.addEventListener('click', closeCloudAuthModal);
$('#cloudAuthModal')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) closeCloudAuthModal(); });
$('#cloudOpenWebBtn')?.addEventListener('click', () => {
  window.open('https://screenstudio.dev/studio/#project', '_blank', 'noopener');
});

async function runLocalCloudSync(inlineToken = '') {
  const btn = $('#projCloudSyncBtn');
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  if (btn) {
    btn.disabled = true;
    btn.textContent = en ? '☁️ Syncing…' : '☁️ 同步中…';
  }
  try {
    const r = await fetch('/api/cloud-sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(inlineToken ? { token: inlineToken } : {}),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) {
      if (d.code === 'CLOUD_AUTH_REQUIRED' || d.code === 'INVALID_SYNC_TOKEN') {
        openCloudAuthModal();
        if (inlineToken) toast(d.error || (en ? 'Invalid sync token' : '同步口令无效，请重新复制'));
        return false;
      }
      toast(d.error || (en ? 'Cloud sync failed' : '云端同步失败'));
      return false;
    }
    closeCloudAuthModal();
    if (state) {
      state.cloudConnected = true;
      state.cloudShareUrl = d.shareUrl || '';
    }
    if ($('#projShareBtn') && d.shareUrl) {
      $('#projShareBtn').hidden = false;
    }
    if (d.shareUrl) {
      try { await navigator.clipboard.writeText(d.shareUrl); } catch {}
    }
    toast(
      en
        ? `✓ Synced "${d.name}" (${d.usedProjects}/${d.maxProjects} cloud quota)! Share link copied.`
        : `✓ 已将「${d.name}」同步至官网云空间（配额 ${d.usedProjects}/${d.maxProjects}）！分享链接已复制`,
    );
    return true;
  } catch {
    toast(en ? 'Network error while syncing' : '云端同步网络异常，请稍后重试');
    return false;
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = en ? '☁️ Sync Cloud' : '☁️ 同步云端';
    }
  }
}

$('#cloudAuthForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const tok = ($('#cloudTokenInput')?.value || '').trim();
  if (!tok) return;
  const sub = $('#cloudAuthSubmitBtn');
  if (sub) sub.disabled = true;
  try {
    await runLocalCloudSync(tok);
  } finally {
    if (sub) sub.disabled = false;
  }
});

$('#projCloudSyncBtn')?.addEventListener('click', async () => {
  if (IS_PUBLIC_DEMO) {
    await copyMyCloudSyncToken();
    return;
  }
  await runLocalCloudSync();
});

$('#projShareBtn')?.addEventListener('click', async () => {
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const shareUrl = IS_PUBLIC_DEMO ? cloudActiveProject?.shareUrl : state?.cloudShareUrl;
  if (!shareUrl) return;
  try { await navigator.clipboard.writeText(shareUrl); } catch {}
  toast(en ? 'Live share link copied ✓' : '在线多屏预览分享链接已复制 ✓');
});

$('#projRenameBtn')?.addEventListener('click', async () => {
  if (IS_PUBLIC_DEMO) {
    setProjPop(false);
    return;
  }
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const next = window.prompt(en ? 'Rename current project:' : '输入新的项目名称：', state?.project || '');
  if (!next || !next.trim()) return;
  const r = await fetch('/api/projects/rename', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: next.trim() }),
  });
  if (r.ok) {
    await load();
    renderProjectPop();
    toast(en ? 'Project renamed ✓' : `项目已重命名为「${next.trim()}」✓`);
  }
});

$('#newProjForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = ($('#npNameInput')?.value || '').trim();
  if (!name) return;
  const style = $('#npStyleSelect')?.value || state?.style || 'calm';
  const dir = ($('#npDirInput')?.value || '').trim();
  const btn = $('#npSubmitBtn');
  if (btn) btn.disabled = true;
  try {
    const r = await fetch('/api/projects/create', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, style, dir }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) {
      toast(d.error || '新建项目失败');
      return;
    }
    closeNewProjModal();
    view = 'project';
    await load();
    $('#stage')?.scrollTo({ top: 0, left: 0 });
    toast(
      abLang === 'en'
        ? `Created & switched to "${name}" — tell your Agent to start designing!`
        : `已新建并切换到「${name}」✓ 现在直接让你的 Agent 开始画新项目即可！`,
    );
  } finally {
    if (btn) btn.disabled = false;
  }
});

/* ---------- qr ---------- */
let qrModPromise = null;
function loadQrModule() {
  if (!qrModPromise) qrModPromise = import(IS_PUBLIC_DEMO ? './qrcode.esm.js' : '/qrcode.esm.js').then((m) => m.default || m);
  return qrModPromise;
}
function getPublicPreviewUrl() {
  if (view === 'project' && cloudActiveProject?.shareUrl) return cloudActiveProject.shareUrl;
  if (view === 'detail' && detailData?.style?.id) return `${location.origin}${location.pathname}#style=${encodeURIComponent(detailData.style.id)}`;
  return location.href;
}
$('#qrBtn').addEventListener('click', async () => {
  const pop = $('#qrPop');
  const open = pop.hidden;
  pop.hidden = !open;
  $('#qrBtn').setAttribute('aria-expanded', String(open));
  if (!open) return;
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  $('#qr').replaceChildren();
  $('#lan').textContent = '';
  let url;
  if (IS_PUBLIC_DEMO) {
    url = getPublicPreviewUrl();
    $('#qrPop span').textContent = en ? 'Scan with phone camera (4G/5G)' : '手机直接扫码预览（不限局域网）';
  } else {
    const mobile = state.lan && new URL(state.lan);
    if (!mobile || mobile.hostname === 'localhost') {
      $('#qrPop span').textContent = mobile
        ? (en ? 'No LAN IPv4 address found' : '未检测到局域网 IPv4 地址')
        : (en ? 'Open the port printed by screenstudio serve --lan' : '请打开 screenstudio serve --lan 输出的工作台端口');
      return;
    }
    if (view === 'detail') mobile.searchParams.set('style', detailData.style.id);
    url = mobile.href;
    $('#qrPop span').textContent = en ? 'Same Wi-Fi network' : '同一局域网';
  }
  $('#lan').textContent = url;
  try {
    const QR = await loadQrModule();
    const svg = await QR.toString(url, { type: 'svg', margin: 4, color: { dark: '#111111', light: '#ffffff' } });
    if ($('#lan').textContent === url) $('#qr').innerHTML = svg;
  } catch {
    $('#qr').textContent = en ? 'QR load failed' : '二维码加载失败';
  }
});
$('#lan')?.addEventListener('click', async () => {
  const txt = $('#lan')?.textContent?.trim();
  if (!txt) return;
  try { await navigator.clipboard.writeText(txt); toast(abLang === 'en' ? 'Preview URL copied ✓' : '预览链接已复制 ✓'); } catch {}
});
document.addEventListener('click', (e) => {
  if (!$('#qrPop').hidden && !e.target.closest('#qrPop,#qrBtn')) { $('#qrPop').hidden = true; $('#qrBtn').setAttribute('aria-expanded', 'false'); }
  if ($('#projPop') && !$('#projPop').hidden && !e.target.closest('#projPop,#projSwitchBtn')) { setProjPop(false); }
});

/* ---------- theme toggle ---------- */
if (localStorage.getItem('ab-dark') === '1') document.body.classList.add('is-dark');
$('#themeBtn')?.addEventListener('click', () => {
  const dark = document.body.classList.toggle('is-dark');
  localStorage.setItem('ab-dark', dark ? '1' : '0');
});

/* ---------- misc ---------- */
$('#copyCfg').addEventListener('click', async () => {
  await navigator.clipboard.writeText($('#mcpCfg').textContent);
  toast('MCP 配置已复制');
});
let toastTimer = 0;
function toast(t) {
  const el = $('#toast');
  el.textContent = t;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 2600);
}
document.addEventListener('keydown', (e) => {
  if (e.target.closest('textarea,input')) { if (e.key === 'Escape') { closeComposer(); closeAuthModal(); closeNewProjModal(); } return; }
  if (view === 'project' && (e.key === 'c' || e.key === 'C')) setCommenting(!commenting);
  if (e.key === 'Escape') {
    if ($('#newProjModal') && !$('#newProjModal').hidden) { closeNewProjModal(); return; }
    if ($('#projPop') && !$('#projPop').hidden) { setProjPop(false); return; }
    if ($('#authModal') && !$('#authModal').hidden) { closeAuthModal(); return; }
    if (view === 'detail') { backToGallery(); return; }
    closeComposer(); setCommenting(false); setDrawer(false);
  }
});

/* ---------- Global Supabase Auth (Google / GitHub / Email Magic Link) ---------- */
let sbClient = null;
let currentUser = null;
let currentProfile = null;
let authAccessToken = null;

function setAuthMsg(text, tone = '') {
  const el = $('#authMsg');
  if (!el) return;
  if (!text) { el.hidden = true; el.textContent = ''; el.className = 'auth-msg'; return; }
  el.hidden = false;
  el.textContent = text;
  el.className = `auth-msg${tone ? ' is-' + tone : ''}`;
}

function openAuthModal({ titleZh = '', titleEn = '', subZh = '', subEn = '' } = {}) {
  if (!IS_PUBLIC_DEMO) {
    return;
  }
  const m = $('#authModal');
  if (!m) return;
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  const ttlEl = $('#authModalTitle');
  if (ttlEl) {
    ttlEl.textContent = en
      ? (titleEn || 'Sign in to ScreenStudio')
      : (titleZh || '登录 ScreenStudio');
  }
  const subEl = $('#authModalSub');
  if (subEl) {
    const subTxt = en ? subEn : subZh;
    subEl.textContent = subTxt || '';
    subEl.hidden = !subTxt;
  }
  setAuthMsg('');
  m.hidden = false;
  $('#authMenu') && ($('#authMenu').hidden = true);
}

function requireSignInForCopy({ label = '', pending = null } = {}) {
  if (!IS_PUBLIC_DEMO) return true;
  if (currentUser && authAccessToken) return true;
  const en = typeof abLang !== 'undefined' && abLang === 'en';
  try {
    if (pending) sessionStorage.setItem('ab-pending-copy', JSON.stringify(pending));
    sessionStorage.setItem(
      'ab-return-view',
      JSON.stringify({ view, styleId: detailData?.style?.id || '' }),
    );
  } catch {}
  openAuthModal({
    titleZh: label ? `免费登录以复制「${label}」` : '免费登录以复制代码',
    titleEn: label ? `Sign in for free to copy "${label}"` : 'Sign in for free to copy',
    subZh: '免费注册/登录即可一键复制全部风格与微动效源码，并附赠 1 个云同步分享项目额度。',
    subEn: 'Sign in for free to copy all UI systems & micro-motions (includes 1 free cloud project).',
  });
  toast(en ? 'Please sign in for free before copying' : '请先免费登录账号后再复制');
  return false;
}
function closeAuthModal() {
  const m = $('#authModal');
  if (m) m.hidden = true;
}

let cloudAccount = null;

async function fetchCloudAccount() {
  if (!window.__APPBENCH_STATIC__ || !authAccessToken) return null;
  try {
    const url = '/api/pro/entitlement';
    const r = await fetch(url, {
      headers: { authorization: `Bearer ${authAccessToken}` },
    });
    const d = await r.json().catch(() => null);
    if (r.ok && d?.ok) {
      cloudAccount = { cloudSyncToken: d.cloudSyncToken, isAdmin: d.isAdmin };
    }
  } catch {}
  return cloudAccount;
}

function setMenuLbl(sel, txt) {
  const el = $(sel);
  if (!el) return;
  const lbl = el.querySelector('.am-lbl');
  if (lbl) lbl.textContent = txt;
  else el.textContent = txt;
}

function renderAuthUi() {
  const btn = $('#authBtn');
  if (!btn) return;
  if (!IS_PUBLIC_DEMO) {
    btn.hidden = true;
    $('#authMenu') && ($('#authMenu').hidden = true);
    return;
  }
  btn.hidden = false;
  if (!currentUser) {
    btn.className = 'auth-btn';
    btn.textContent = abLang === 'en' ? 'Sign in' : '登录';
    $('#authMenu') && ($('#authMenu').hidden = true);
    if ($('#authAdminBtn')) $('#authAdminBtn').hidden = true;
    return;
  }
  const meta = currentUser.user_metadata || {};
  const name = currentProfile?.full_name || meta.full_name || meta.name || (currentUser.email || 'User').split('@')[0];
  const avatar = safeAvatarUrl(currentProfile?.avatar_url || meta.avatar_url || meta.picture || '');
  const isOwner = Boolean(cloudAccount?.isAdmin);
  btn.className = 'auth-btn is-user';
  btn.title = `${name} (${currentUser.email || ''})`;
  btn.innerHTML = `${avatar ? `<img class="auth-avatar" src="${esc(avatar)}" referrerpolicy="no-referrer" alt="">` : `<span class="auth-avatar">${esc(name.slice(0, 1).toUpperCase())}</span>`}<span class="auth-user-name">${esc(name)}</span><svg class="auth-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5"/></svg>`;
  if ($('#authMenuName')) $('#authMenuName').textContent = name;
  if ($('#authMenuEmail')) $('#authMenuEmail').textContent = currentUser.email || '';
  if ($('#authAdminBtn')) {
    $('#authAdminBtn').hidden = !isOwner;
    setMenuLbl('#authAdminBtn', abLang === 'en' ? 'Admin Console' : '管理后台');
  }
  if ($('#authSyncTokBtn')) {
    $('#authSyncTokBtn').hidden = false;
    setMenuLbl('#authSyncTokBtn', abLang === 'en' ? 'Cloud Sync Token' : '云同步口令');
  }
  if (view === 'agent') renderAgentHub();
}

async function syncUserProfile(session) {
  currentUser = session?.user || null;
  authAccessToken = session?.access_token || null;
  currentProfile = null;
  cloudAccount = null;
  if (!currentUser && IS_PUBLIC_DEMO) {
    cloudProjects = [];
    cloudActiveProject = null;
    cloudProjectsLoaded = false;
  }
  if (currentUser && sbClient) {
    try {
      const { data } = await sbClient
        .from('profiles')
        .select('id,email,full_name,avatar_url')
        .eq('id', currentUser.id)
        .maybeSingle();
      if (data) {
        currentProfile = data;
      }
      await fetchCloudAccount();
    } catch {}
  }
  renderAuthUi();
  if (IS_PUBLIC_DEMO && view === 'project' && state) render();
  if (currentUser) {
    closeAuthModal();
    await resumePostLoginActions();
  }
}

async function resumePostLoginActions() {
  if (!currentUser || !state) return;
  try {
    const rawRet = sessionStorage.getItem('ab-return-view');
    if (rawRet) {
      sessionStorage.removeItem('ab-return-view');
      const ret = JSON.parse(rawRet);
      if (ret?.view === 'detail' && ret.styleId && state.styles?.some((s) => s.id === ret.styleId)) {
        await openDetail(ret.styleId);
      } else if (ret?.view === 'motion') {
        view = 'motion';
        render();
      }
    }
    const rawPending = sessionStorage.getItem('ab-pending-copy');
    if (rawPending) {
      sessionStorage.removeItem('ab-pending-copy');
      const pend = JSON.parse(rawPending);
      const en = typeof abLang !== 'undefined' && abLang === 'en';
      if (pend?.kind === 'style' && pend.styleId) {
        try {
          await copyStylePrompt(pend.styleId, pend.screenName || '');
        } catch {
          toast(en ? 'Signed in ✓ Click Copy again to copy prompt' : '登录成功 ✓ 现在点击复制即可获取源码');
        }
      } else if (pend?.kind === 'motion' && pend.motionId) {
        if (!motions.length) motions = await (await fetch('/api/motions')).json().catch(() => []);
        const mm = motions.find((x) => x.id === pend.motionId);
        const payload = pend.act === 'claude' ? mm?.claude : pend.act === 'codex' ? mm?.codex : mm?.code;
        if (payload) {
          try {
            await navigator.clipboard.writeText(payload);
            toast(en ? `Signed in & copied "${mm.en}" ✓` : `登录成功，已自动复制「${mm.name}」✓`);
          } catch {
            toast(en ? 'Signed in ✓ Click the motion button to copy' : '登录成功 ✓ 现在点击按钮即可复制动效源码');
          }
        } else {
          toast(en ? 'Signed in ✓' : '登录成功 ✓');
        }
      }
    }
  } catch {}
}

async function ensureSupabase() {
  if (sbClient) return sbClient;
  let cfg = window.__APPBENCH_AUTH__ || {};
  if (IS_PUBLIC_DEMO && (!cfg.supabaseUrl || !cfg.supabaseAnonKey)) {
    try {
      // The hosted studio also serves its public authentication settings here.
      const apiCfg = await fetch('/api/checkout/config').then(r => r.ok ? r.json() : null);
      if (apiCfg?.supabase?.url && apiCfg?.supabase?.anonKey) {
        cfg = { supabaseUrl: apiCfg.supabase.url, supabaseAnonKey: apiCfg.supabase.anonKey };
        window.__APPBENCH_AUTH__ = cfg;
      }
    } catch {}
  }
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
  let createClient = null;
  const localModPath = window.__APPBENCH_STATIC__ ? './supabase.min.js' : '/supabase.min.js';
  try {
    const mod = await import(localModPath);
    if (mod?.createClient) createClient = mod.createClient;
  } catch {}
  if (!createClient) return null;
  sbClient = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return sbClient;
}

async function initAuth() {
  const sb = await ensureSupabase();
  if (!sb) { renderAuthUi(); return; }
  const { data } = await sb.auth.getSession();
  await syncUserProfile(data?.session || null);
  sb.auth.onAuthStateChange((_event, session) => {
    syncUserProfile(session || null);
  });
}

async function startOAuth(provider) {
  if (!IS_PUBLIC_DEMO) {
    window.open('https://screenstudio.dev/studio/#project', '_blank', 'noopener');
    closeAuthModal();
    return;
  }
  const sb = await ensureSupabase();
  if (!sb) {
    setAuthMsg(
      abLang === 'en'
        ? 'Auth service failed to initialize — please hard-refresh the page (Cmd+Shift+R) and try again.'
        : '登录模块加载失败，请按 Cmd+Shift+R 强制刷新一次页面后重试。',
      'warn',
    );
    return;
  }
  let redirectUrl = location.origin + location.pathname;
  try {
    if (sessionStorage.getItem('ab-reopen-buy') === '1') redirectUrl += '?buy=1';
  } catch {}
  setAuthMsg(
    abLang === 'en'
      ? `Redirecting to ${provider === 'google' ? 'Google' : 'GitHub'}…`
      : `正在跳转到 ${provider === 'google' ? 'Google' : 'GitHub'} 登录…`,
  );
  const { error } = await sb.auth.signInWithOAuth({
    provider,
    options: { redirectTo: redirectUrl },
  });
  if (error) setAuthMsg(abLang === 'en' ? `Sign-in failed: ${error.message}` : `登录失败：${error.message}`, 'warn');
}

$('#authBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!currentUser) { openAuthModal(); return; }
  const menu = $('#authMenu');
  if (menu) menu.hidden = !menu.hidden;
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('#authWrap') && $('#authMenu')) $('#authMenu').hidden = true;
});
$('#authClose')?.addEventListener('click', closeAuthModal);
$('#authModal')?.addEventListener('click', (e) => { if (e.target === e.currentTarget) closeAuthModal(); });
$('#googleLoginBtn')?.addEventListener('click', () => startOAuth('google'));
$('#githubLoginBtn')?.addEventListener('click', () => startOAuth('github'));
$('#emailLoginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = ($('#authEmailInput')?.value || '').trim();
  if (!email) return;
  if (!IS_PUBLIC_DEMO) {
    window.open('https://screenstudio.dev/studio/#project', '_blank', 'noopener');
    closeAuthModal();
    return;
  }
  const sb = await ensureSupabase();
  if (!sb) {
    setAuthMsg(
      abLang === 'en'
        ? 'Auth service failed to initialize — please hard-refresh the page (Cmd+Shift+R) and try again.'
        : '登录模块加载失败，请按 Cmd+Shift+R 强制刷新一次页面后重试。',
      'warn',
    );
    return;
  }
  let emailRedir = location.origin + location.pathname;
  try {
    if (sessionStorage.getItem('ab-reopen-buy') === '1') emailRedir += '?buy=1';
  } catch {}
  setAuthMsg(abLang === 'en' ? 'Sending magic link…' : '正在发送登录链接…');
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: emailRedir },
  });
  if (error) setAuthMsg(abLang === 'en' ? `Failed to send: ${error.message}` : `发送失败：${error.message}`, 'warn');
  else setAuthMsg(
    abLang === 'en'
      ? `Magic link sent to ${email} — check your inbox and click to sign in.`
      : `已发送免密登录链接至 ${email}，请在邮箱查收并点击登录。`,
    'ok',
  );
});
$('#authAgentSetupBtn')?.addEventListener('click', () => {
  $('#authMenu') && ($('#authMenu').hidden = true);
  view = 'agent';
  render();
  $('#stage').scrollTo({ top: 0, left: 0 });
});
$('#authSyncTokBtn')?.addEventListener('click', async () => {
  $('#authMenu') && ($('#authMenu').hidden = true);
  await copyMyCloudSyncToken();
});
$('#authLogoutBtn')?.addEventListener('click', async () => {
  if (sbClient) await sbClient.auth.signOut();
  currentUser = null;
  currentProfile = null;
  authAccessToken = null;
  cloudAccount = null;
  adminData = null;
  if ($('#admList')) $('#admList').innerHTML = '';
  if ($('#adminModal')) $('#adminModal').hidden = true;
  renderAuthUi();
  toast(abLang === 'en' ? 'Signed out' : '已退出登录');
});

/* ---------- Global EN / ZH i18n for Workbench ---------- */
const _urlLang = new URLSearchParams(location.search).get('lang');
let abLang = (_urlLang === 'en' || _urlLang === 'zh') ? _urlLang : (localStorage.getItem('ab-lang') || (/^zh/i.test(navigator.language || '') ? 'zh' : 'en'));
const CAT_EN = { '全部': 'All', '材质': 'Tactile', '极简': 'Minimal', '潮流': 'Trendy', '商业': 'Commercial', '科技': 'Tech', '生活': 'Lifestyle', '艺术': 'Art', '风格': 'Style' };
const MCAT_EN = {
  '全部': 'All',
  '液态玻璃': 'Liquid Optics',
  'AI 原生': 'AI Native',
  '移动手势': 'Gestures',
  '原创': 'Originals',
  '加载': 'Loaders',
  '滑块': 'Sliders',
  '按钮': 'Buttons',
  '输入': 'Inputs',
  '卡片': 'Cards',
  '基础反馈': 'Feedback',
  '导航转场': 'Navigation',
  '手势卡片': 'Gestures',
  'AI 交互': 'AI Motion',
  '数据微动': 'Data',
  '机械工业': 'Mechanical',
  '纸艺拟物': 'Paper',
  '物理材质': 'Materials',
  '实用特效': 'Effects',
};
const STYLE_SCENE_EN = {
  calm: 'Soundscapes · Sleep Podcasts',
  waylight: 'City Walks · Travel Companion',
  hera: 'Artisan Objects · Clean D2C',
  bento: 'Creator Schedule · Reading Blocks',
  studio: 'Architecture · Project Timeline',
  receipt: 'Avant-Garde Retail · Swiss Mono',
  editorial: 'Boutique Hotels · Luxury Stay',
  soft: 'Artisan Bakery · Local Delivery',
  matcha: 'Specialty Tea & Coffee · Ordering',
  paper: 'Trip Dossier · Tactile Tickets',
  aurora: 'AI Sleep Aid · Sound Coach',
  optics: 'Art Museum · Exhibition Pass',
  porcelain: 'Botanical Fragrance · Soft Luxury',
  doodle: 'Habit Streak · Playful Mascot',
  fintech: 'Carbon Assets · Live Telemetry',
  pastelblock: 'Personal Ledger · Soft Wallet',
  neumorph: 'Smart Home · Tactile Controls',
  volt: 'Strength Coaching · HIIT Tracker',
  pureai: 'AI Coding Agent · Workspace',
  gamify: 'Pour-Over Ranks · Blind Tasting',
  citrus: 'Wood-Fired Bistro · Table Order',
  crystal: 'Mobility VIP · SuperApp Hub',
  sunny: 'Social Group-Buy · Deal Market',
  limeclub: 'Outdoor Camping · Trail Crew',
  'watch-pulse': 'Apple Watch · OLED Bio-Telemetry & Breathwork 4-Screen',
  'watch-summit': 'Apple Watch · Daylight Ceramic Alpine Dial 4-Screen',
  'watch-transit': 'Apple Watch · Metro, Flight & EV Charge HUD 4-Screen',
  'watch-focus': 'Apple Watch · Swiss Pomodoro & Warm Paper 4-Screen',
  'saas-relaydesk': 'Editorial Newsletter SaaS · Warm Linen & Pine Teal 4-Screen',
  'saas-studioform': 'Creative Ops SaaS · Warm Porcelain & Sunlit Amber 4-Screen',
  'saas-backline': 'Kitchen Inventory SaaS · Warm Stone & Cobalt Ops 4-Screen',
  'setlist': 'Minimalist Strength Training · Dieter Rams & Liquid Glass 6-Screen',
  'yiqiban': 'Family Co-Op · Warm Pearl & Apricot Glow 6-Screen',
  'morrow': 'Gentle Planner · Lavender Rose Mist & Quiet Focus 6-Screen',
};

function humanizeScreenSlug(slugStr) {
  const clean = String(slugStr || '').replace(/^\d+[-_]?/, '');
  if (!clean) return String(slugStr || 'Screen');
  return clean
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => (w.toLowerCase() === 'ai' ? 'AI' : w.toLowerCase() === 'id' ? 'ID' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

function trCat(raw, map, en) {
  if (!en) return raw;
  const m = raw.match(/^(.+?)(\s+\d+)$/);
  if (m && map[m[1]]) return `${map[m[1]]}${m[2]}`;
  return map[raw] || raw;
}

function applyWorkbenchLang(nextLang) {
  abLang = nextLang === 'en' ? 'en' : 'zh';
  localStorage.setItem('ab-lang', abLang);
  document.documentElement.lang = abLang === 'en' ? 'en' : 'zh-CN';
  const en = abLang === 'en';
  const lb = $('#langBtn');
  if (lb) lb.textContent = en ? '中文' : 'EN';

  const modeLabels = en
    ? { gallery: 'Mobile Apps', watch: 'Watch / Micro', fold: 'iPhone Duo', dashboard: 'Dashboards', web: 'Websites', game: 'Game UI', datascreen: 'Data Screens', components: 'Components', motion: 'Micro Motions', project: 'Projects', system: 'System', agent: 'Agent' }
    : { gallery: '移动端 App', watch: '手表超小屏', fold: '折叠屏 Duo', dashboard: 'SaaS 后台', web: '网站设计', game: '游戏 UI', datascreen: '数据大屏', components: '组件', motion: '微动效', project: '我的项目', system: '规范', agent: 'AI 接入' };
  document.querySelectorAll('#mode button').forEach((b) => {
    const lbl = b.querySelector('.nav-lbl');
    if (modeLabels[b.dataset.m]) {
      if (lbl) lbl.textContent = modeLabels[b.dataset.m];
      else b.textContent = modeLabels[b.dataset.m];
    }
  });
  if ($('#sbNavSec1')) $('#sbNavSec1').textContent = en ? 'Design Systems' : '设计系统';
  if ($('#sbTreeMobile')) $('#sbTreeMobile').textContent = en ? 'Mobile & Wearables' : '移动与穿戴';
  if ($('#sbTreeDesktop')) $('#sbTreeDesktop').textContent = en ? 'Desktop & Screens' : '桌面与大屏';
  if ($('#sbNavSecWork')) $('#sbNavSecWork').textContent = en ? 'Workflow' : '工作流';
  requestAnimationFrame(() => moveGlider($('#mode')));

  const commentBtn = $('#commentBtn');
  if (commentBtn) {
    const svg = commentBtn.querySelector('svg')?.outerHTML || '';
    commentBtn.innerHTML = `${svg}${en ? 'Annotate' : '批注'}`;
    commentBtn.title = en ? 'Annotate (C)' : '批注模式（C）';
  }
  const qrBtn = $('#qrBtn');
  if (qrBtn) {
    const svg = qrBtn.querySelector('svg')?.outerHTML || '';
    qrBtn.innerHTML = `${svg}${en ? 'Mobile' : '真机'}`;
  }
  const fbBtn = $('#fbBtn');
  if (fbBtn) {
    const cnt = $('#fbCount')?.outerHTML || '<span class="count" id="fbCount">0</span>';
    fbBtn.innerHTML = `${en ? 'Notes' : '反馈'}${cnt}`;
  }
  if ($('#hint')) $('#hint').textContent = en ? 'Click any element to annotate · Esc to exit' : '点击任意元素添加批注 · Esc 退出';
  if ($('#drawer .drawer-head b')) $('#drawer .drawer-head b').textContent = en ? 'Notes' : '批注';
  if ($('#drawer .drawer-tip')) $('#drawer .drawer-tip').innerHTML = en ? '<q>Call get_feedback to resolve notes</q>' : '<q>调用 get_feedback 处理批注</q>';
  if ($('#qrPop b')) $('#qrPop b').textContent = en ? 'Preview on Phone' : '手机扫码预览';
  if ($('#qrPop span')) $('#qrPop span').textContent = en ? 'Same Wi-Fi network' : '同一局域网';
  if ($('#cText')) $('#cText').placeholder = en ? 'Add a note…' : '输入修改意见…';
  if ($('#composer .kbd')) $('#composer .kbd').textContent = en ? 'Enter to save · Shift+Enter newline' : 'Enter 保存 · Shift+Enter 换行';
  if ($('#zoomMenu')) {
    const zl = { fit: en ? 'Fit all' : '适应全部', focus: en ? 'Fit current screen' : '适应当前屏' };
    $('#zoomMenu').querySelectorAll('[data-i18n-zm]').forEach((s) => { s.textContent = zl[s.dataset.i18nZm] || s.textContent; });
  }
  if ($('#cCancel')) $('#cCancel').textContent = en ? 'Cancel' : '取消';
  if ($('#cSend')) $('#cSend').textContent = en ? 'Save' : '保存';

  if ($('#system .sys-head .sec-h2')) $('#system .sys-head .sec-h2').textContent = en ? 'System & Components' : '规范与组件';
  if ($('#saveRulesBtn')) $('#saveRulesBtn').textContent = en ? 'Save' : '保存';
  const sysBoxes = document.querySelectorAll('#system .sys-box-head b');
  if (sysBoxes[0]) sysBoxes[0].textContent = en ? 'Design Rules' : '设计规范';
  if (sysBoxes[1]) sysBoxes[1].textContent = en ? 'Brand Tokens' : '品牌变量';
  if ($('#rulesInput')) {
    $('#rulesInput').placeholder = en
      ? '- Primary color deep forest green; no neon\n- Tabular numerals for prices'
      : '- 主色深森林绿，禁用高饱和荧光色\n- 价格一律使用等宽数字';
  }
  if ($('#system .sys-comp-head h2')) {
    const badge = $('#compCount')?.outerHTML || '<span class="sys-badge" id="compCount">0</span>';
    $('#system .sys-comp-head h2').innerHTML = `${en ? 'Components' : '组件库'} ${badge}`;
  }

  if ($('#empty .t-eyebrow')) $('#empty .t-eyebrow').textContent = 'READY';
  if ($('#empty .sec-h2')) $('#empty .sec-h2').textContent = en ? 'Start Your First Screen' : '开始你的第一屏';
  const emptySteps = document.querySelectorAll('#empty .steps li');
  if (emptySteps[0]) { const b = emptySteps[0].querySelector('b'); if (b) b.textContent = en ? 'Connect Agent' : '连接 Agent'; }
  if (emptySteps[1]) {
    const b = emptySteps[1].querySelector('b'), sp = emptySteps[1].querySelector('span');
    if (b) b.textContent = en ? 'Choose Style' : '选择风格';
    if (sp) sp.textContent = en ? 'Select a visual system from Styles.' : '从风格库选定一套视觉系统。';
  }
  if (emptySteps[2]) {
    const b = emptySteps[2].querySelector('b'), sp = emptySteps[2].querySelector('span');
    if (b) b.textContent = en ? 'Send Prompt' : '发送指令';
    if (sp) sp.textContent = en ? '"Call get_design_context and design a 4-screen app."' : '“调用 get_design_context，生成 4 屏应用界面。”';
  }
  if ($('#copyCfg')) $('#copyCfg').textContent = en ? 'Copy' : '复制';

  if ($('#newProjTitle')) $('#newProjTitle').textContent = en ? 'New Project' : '新建项目';
  const npLabels = document.querySelectorAll('#newProjForm .np-field span');
  if (npLabels[0]) npLabels[0].textContent = en ? 'Name' : '名称';
  if (npLabels[1]) npLabels[1].textContent = en ? 'Style' : '初始风格';
  if (npLabels[2]) npLabels[2].textContent = en ? 'Folder (optional)' : '目录路径（选填）';
  if ($('#npNameInput')) $('#npNameInput').placeholder = en ? 'e.g. Matcha Cafe' : '例如：雾白茶室';
  if ($('#npDirInput')) $('#npDirInput').placeholder = en ? 'Default ~/.appbench/projects/' : '默认 ~/.appbench/projects/';
  if ($('#npCancelBtn')) $('#npCancelBtn').textContent = en ? 'Cancel' : '取消';
  if ($('#npSubmitBtn')) $('#npSubmitBtn').textContent = en ? 'Create →' : '创建 →';
  if ($('#projNewQuickBtn')) $('#projNewQuickBtn').textContent = en ? '+ New' : '+ 新建';
  if ($('#projPopTitle')) $('#projPopTitle').textContent = en ? 'Projects' : '项目';
  if ($('#projPopNewBtn')) $('#projPopNewBtn').textContent = en ? '+ New' : '+ 新建';
  if ($('#projRenameBtn')) $('#projRenameBtn').textContent = en ? 'Rename' : '重命名';

  setMenuLbl('#authAgentSetupBtn', en ? 'Agent Setup' : 'Agent 接入');
  setMenuLbl('#authLogoutBtn', en ? 'Sign out' : '退出登录');

  const authDivSpan = $('#authModal .auth-divider span');
  if (authDivSpan) authDivSpan.textContent = en ? 'or email magic link' : '或邮箱免密链接';
  if ($('#mcpModalTitle')) $('#mcpModalTitle').textContent = en ? 'Apply to Local Project' : '应用到本地项目';

  if ($('#agTitle')) $('#agTitle').textContent = en ? 'Connect AI Agent' : '接入 AI Agent';
  if ($('#agDirLbl')) $('#agDirLbl').textContent = en ? 'Folder' : '目录';
  if ($('#agQuick1Title')) $('#agQuick1Title').textContent = en ? 'Local Workbench' : '本地工作台';
  if ($('#agMcpTitle')) $('#agMcpTitle').textContent = en ? '1 · Connect MCP' : '1 · 挂载 MCP';
  if ($('#agPromptTitle')) $('#agPromptTitle').textContent = en ? '2 · Prompts' : '2 · 生成指令';
  if ($('#agStylePickLbl')) $('#agStylePickLbl').textContent = en ? 'Style' : '风格';
  if ($('#agP1Badge')) $('#agP1Badge').textContent = en ? 'Recommended' : '推荐';
  if ($('#agP1Title')) $('#agP1Title').textContent = en ? '4-Screen App Flow' : '4 屏完整流程';
  if ($('#agP2Badge')) $('#agP2Badge').textContent = en ? 'Specific Style' : '指定风格';
  if ($('#agP2Title')) $('#agP2Title').textContent = en ? '1:1 Style Build' : '1:1 风格复刻';
  if ($('#agP3Badge')) $('#agP3Badge').textContent = en ? 'Refine' : '批注精修';
  if ($('#agP3Title')) $('#agP3Title').textContent = en ? 'Resolve Annotations' : '处理元素批注';
  const serveCopyBtn = $('#agentSec button[data-ag-copy="serve"]');
  if (serveCopyBtn) serveCopyBtn.textContent = en ? 'Copy' : '复制';
  document.querySelectorAll('#agentSec button[data-ag-prompt="flow"], #agentSec button[data-ag-prompt="feedback"]').forEach((b) => { b.textContent = en ? 'Copy' : '复制'; });
  if (state) renderAgentHub();
  if ($('#mcpOpenHubBtn')) $('#mcpOpenHubBtn').textContent = en ? 'More Agent setups →' : '更多 Agent 配置 →';

  const gH1 = $('#galleryTopTitle, #gallery .gallery-head h1');
  if (gH1) gH1.textContent = en ? 'UI Design Systems' : 'UI 设计系统';
  const mH1 = $('#motionTopTitle, #motionSec .gallery-head .sec-h2, #motionSec .gallery-head h1');
  if (mH1) mH1.textContent = en ? 'Micro-Motions' : '微交互动效';
  if (view === 'agent') setSectionTopBar({ title: en ? 'Connect AI Agent' : '接入 AI Agent', showDir: true });
  else if (view === 'project' && $('#projBar')?.hidden) setSectionTopBar({ title: en ? 'My Projects' : '我的项目' });

  if ($('#backBtn')) $('#backBtn').textContent = en ? '← Back' : '← 返回';
  if ($('#copyStyleBtn')) $('#copyStyleBtn').textContent = en ? 'Copy Code' : '复制源码';
  if ($('#applyBtn')) $('#applyBtn').textContent = en ? 'Apply Style' : '应用风格';

  if (!currentUser && $('#authBtn')) $('#authBtn').textContent = en ? 'Sign in' : '登录';
  const authH2 = $('#authModalTitle, #authModal h2');
  if (authH2) authH2.textContent = en ? 'Sign in to ScreenStudio' : '登录 ScreenStudio';
  if ($('#emailLoginBtn')) $('#emailLoginBtn').textContent = en ? 'Send link' : '发送链接';

  if ($('#mcpStep1Lbl')) $('#mcpStep1Lbl').textContent = en ? '1 · Install & Connect' : '1 · 安装接入';
  if ($('#mcpStep2Lbl')) $('#mcpStep2Lbl').textContent = en ? '2 · Send Prompt' : '2 · 发送指令';
  if ($('#mcpCopyCfgBtn')) $('#mcpCopyCfgBtn').textContent = en ? 'Copy' : '复制';
  if ($('#mcpCopyPromptBtn')) $('#mcpCopyPromptBtn').textContent = en ? 'Copy' : '复制';

  renderAuthUi();
  if (state) {
    render();
    if (motions.length && view !== 'motion') {
      const mg = $('#mgrid');
      if (mg) delete mg.dataset.sig;
    }
  }
  requestAnimationFrame(() => moveGlider($('#cats')));
}

$('#langBtn')?.addEventListener('click', () => applyWorkbenchLang(abLang === 'en' ? 'zh' : 'en'));

function setMobNavOpen(open) {
  document.body.classList.toggle('mob-nav-open', !!open);
  const bd = $('#sbBackdrop');
  const btn = $('#mobMenuBtn');
  if (bd) bd.hidden = !open;
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}
$('#mobMenuBtn')?.addEventListener('click', () => setMobNavOpen(!document.body.classList.contains('mob-nav-open')));
$('#sbCloseBtn')?.addEventListener('click', () => setMobNavOpen(false));
$('#sbBackdrop')?.addEventListener('click', () => setMobNavOpen(false));
$('#sbSidebar')?.addEventListener('click', (e) => {
  if (e.target.closest('button, a')) setMobNavOpen(false);
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('mob-nav-open')) setMobNavOpen(false);
});

function syncTopBarHeight() {
  const top = $('.top');
  if (!top) return;
  const h = Math.ceil(top.getBoundingClientRect().bottom || top.offsetHeight);
  if (h) document.documentElement.style.setProperty('--top-h', `${h}px`);
}
if (typeof ResizeObserver !== 'undefined' && $('.top')) {
  new ResizeObserver(syncTopBarHeight).observe($('.top'));
} else {
  window.addEventListener('resize', syncTopBarHeight);
}
syncTopBarHeight();

async function onWorkbenchChange(event) {
  const msg = JSON.parse(event.data);
  if (msg.type !== 'library') return reload();
  if (msg.kind === 'css') {
    const link = document.querySelector('link[href^="/app.css"]');
    if (link) link.href = '/app.css?v=' + Date.now();
    return;
  }
  if (msg.kind === 'motions') {
    motionRevision++;
    motions = [];
    if (view === 'motion') await renderMotions();
    return;
  }
  if (msg.kind === 'styles') {
    const revision = ++styleRevision;
    const id = view === 'detail' && detailData?.style?.id;
    if (id) {
      const res = await fetch('/api/showcase/' + encodeURIComponent(id));
      const data = res.ok ? await res.json() : null;
      if (revision !== styleRevision) return;
      if (view === 'detail' && detailData?.style?.id === id) {
        if (data?.style) detailData = data;
        else view = 'gallery';
      }
    }
    delete $('#grid').dataset.allSig;
    await load();
  }
}
new EventSource('/events').onmessage = event => onWorkbenchChange(event).catch(console.error);
applyZoom();
applyWorkbenchLang(abLang);
load().then(() => {
  applyWorkbenchLang(abLang);
  const qs = new URLSearchParams(location.search);
  const targetStyle = qs.get('style') || (location.hash.startsWith('#style=') ? decodeURIComponent(location.hash.slice(7)) : '');
  const shareTok = qs.get('share') || (location.hash.startsWith('#share=') ? decodeURIComponent(location.hash.slice(7)) : '');
  const projSlug = location.hash.startsWith('#project=') ? decodeURIComponent(location.hash.slice(9)) : '';
  if (location.hash === '#gallery') {
    view = 'gallery';
    render();
  } else if (shareTok) {
    openSharedProject(shareTok);
  } else if (location.hash === '#project' || projSlug || qs.get('view') === 'project') {
    view = 'project';
    render();
    if (projSlug && IS_PUBLIC_DEMO && currentUser) fetchCloudProjects(projSlug);
  } else if (['#watch', '#fold', '#dashboard', '#web', '#game', '#datascreen', '#components', '#motion', '#system'].includes(location.hash)) {
    view = location.hash.slice(1);
    render();
  } else if (location.hash === '#agent' || qs.get('view') === 'agent') {
    view = 'agent';
    render();
  } else if (targetStyle && state?.styles?.some((s) => s.id === targetStyle)) {
    openDetail(targetStyle);
  } else if (!IS_PUBLIC_DEMO && state?.screens?.length > 0 && !location.hash) {
    view = 'project';
    render();
  }
  resumePostLoginActions();
});
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#share=')) {
    openSharedProject(decodeURIComponent(location.hash.slice(7)));
  } else if (location.hash === '#project' || location.hash.startsWith('#project=')) {
    const slug = location.hash.startsWith('#project=') ? decodeURIComponent(location.hash.slice(9)) : '';
    view = 'project';
    render();
    if (slug && IS_PUBLIC_DEMO && currentUser) fetchCloudProjects(slug);
  } else if (['#gallery', '#watch', '#fold', '#dashboard', '#web', '#game', '#datascreen', '#components', '#motion', '#system'].includes(location.hash)) {
    view = location.hash.slice(1);
    render();
    $('#stage')?.scrollTo({ top: 0, left: 0 });
  } else if (!location.hash) {
    view = 'gallery';
    render();
  } else if (location.hash === '#agent') {
    view = 'agent';
    render();
  } else if (location.hash.startsWith('#style=')) {
    const stId = decodeURIComponent(location.hash.slice(7));
    if (stId && state?.styles?.some((s) => s.id === stId)) openDetail(stId);
  }
});
initAuth();
