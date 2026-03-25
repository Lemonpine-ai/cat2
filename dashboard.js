import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// 다보냥 cat2 — 귀여운 편지 버전 · 동일 Supabase 프로젝트 사용
const SUPABASE_PROJECT_URL = 'https://nqcipfozkdedklqnkzju.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5xY2lwZm96a2RlZGtscW5remp1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQzNTk4MDcsImV4cCI6MjA4OTkzNTgwN30.Zh-f9lWT5K48RP7PRN3_44-bNnjJ9nRFB3Nr3QymTX0';

const supabase = createClient(SUPABASE_PROJECT_URL, SUPABASE_ANON_KEY, {
  auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, storage: window.localStorage },
  realtime: { params: { eventsPerSecond: 10 } },
});

// ─── DOM 참조 ────────────────────────────────────────────
const splashScreen   = document.getElementById('splashScreen');
const appShell       = document.getElementById('appShell');
const splashStartBtn = document.getElementById('splashStartBtn');
const splashSkipBtn  = document.getElementById('splashSkipBtn');
const showSplashAgainButton = document.getElementById('showSplashAgainButton');

const loginBtn    = document.getElementById('loginBtn');
const logoutBtn   = document.getElementById('logoutBtn');
const sessionChip = document.getElementById('sessionChip');

const letterTitle       = document.getElementById('letterTitle');
const catAvatarEmoji    = document.getElementById('catAvatarEmoji');
const catMoodText       = document.getElementById('catMoodText');
const affectionHearts   = document.getElementById('affectionHearts');
const catNameInTitle    = document.getElementById('catNameInTitle');
const thoughtsList      = document.getElementById('thoughtsList');
const thoughtsEmpty     = document.getElementById('thoughtsEmpty');
const careRecommendation = document.getElementById('careRecommendation');
const statusMessage     = document.getElementById('statusMessage');
const refreshBtn        = document.getElementById('refreshBtn');
const catReportGrid     = document.getElementById('catReportGrid');
const emptyState        = document.getElementById('emptyState');
const realtimeStatus    = document.getElementById('realtimeStatus');

const tabButtons = document.querySelectorAll('.tab-item[data-tab]');
const tabPanels  = document.querySelectorAll('.tab-panel[data-panel]');

const communityStatusMessage  = document.getElementById('communityStatusMessage');
const refreshCommunityButton  = document.getElementById('refreshCommunityButton');
const communityTopicFilters   = document.getElementById('communityTopicFilters');
const communityComposer       = document.getElementById('communityComposer');
const communityPostForm       = document.getElementById('communityPostForm');
const communityPostTitle      = document.getElementById('communityPostTitle');
const communityPostTopic      = document.getElementById('communityPostTopic');
const communityPostBody       = document.getElementById('communityPostBody');
const communityPostSubmitButton = document.getElementById('communityPostSubmitButton');
const communityPostList       = document.getElementById('communityPostList');
const communityEmptyState     = document.getElementById('communityEmptyState');

const healthReportRangeTitle = document.getElementById('healthReportRangeTitle');
const healthActivitySummary  = document.getElementById('healthActivitySummary');
const healthPainSummary      = document.getElementById('healthPainSummary');
const healthAiSummaryText    = document.getElementById('healthAiSummaryText');

const accountProfileName    = document.getElementById('accountProfileName');
const accountProfileSub     = document.getElementById('accountProfileSub');
const accountSessionDetail  = document.getElementById('accountSessionDetail');

// ─── 상태 ────────────────────────────────────────────────
let behaviorEventsChannel = null;
let cachedAppUserProfileId = null;
let cachedCommunityTopics = [];
let selectedTopicFilterId = null;
const ONBOARDING_KEY = 'dabonyang2_onboarding';
const TABS = ['letter', 'community', 'health', 'account'];

// ─── 유틸 ─────────────────────────────────────────────────
function escapeHtml(raw) {
  return String(raw)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
function formatTimestamp(iso) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleString('ko-KR'); } catch { return String(iso); }
}
function formatScore(val) {
  if (val == null || Number.isNaN(Number(val))) return '—';
  return Number(val).toFixed(1);
}

// ─── 스플래시 ─────────────────────────────────────────────
function showSplash() {
  splashScreen.classList.remove('hidden');
  appShell.classList.add('hidden');
}
function hideSplash() {
  try { localStorage.setItem(ONBOARDING_KEY, '1'); } catch {}
  splashScreen.classList.add('hidden');
  appShell.classList.remove('hidden');
  window.history.replaceState(null, '', `${location.pathname}${location.search}#letter`);
  switchTab('letter');
  supabase.auth.getSession().then(({ data: { session } }) => {
    if (session?.user) { loadReports(); subscribeRealtime(); }
  });
}

// ─── 탭 전환 ──────────────────────────────────────────────
function switchTab(targetTabId, { updateHash = true } = {}) {
  if (!TABS.includes(targetTabId)) return;
  tabPanels.forEach(panel => panel.classList.toggle('hidden', panel.dataset.panel !== targetTabId));
  tabButtons.forEach(btn => {
    const isActive = btn.dataset.tab === targetTabId;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
  if (updateHash) {
    const hash = targetTabId === 'letter' ? '' : `#${targetTabId}`;
    if (location.hash !== hash) window.history.replaceState(null, '', `${location.pathname}${location.search}${hash}`);
  }
}

function readHashTab() {
  const raw = location.hash.replace(/^#/, '');
  if (raw === 'splash') return 'letter';
  return TABS.includes(raw) ? raw : 'letter';
}

// ─── 세션 UI ──────────────────────────────────────────────
function updateSessionUi(session) {
  const signedIn = Boolean(session?.user);
  loginBtn.classList.toggle('hidden', signedIn);
  logoutBtn.classList.toggle('hidden', !signedIn);
  if (refreshBtn) refreshBtn.disabled = !signedIn;
  if (refreshCommunityButton) refreshCommunityButton.disabled = false;
  if (communityComposer) communityComposer.hidden = !signedIn;
  if (communityPostSubmitButton) communityPostSubmitButton.disabled = !signedIn;

  if (signedIn) {
    const email = session.user.email ?? '';
    const provider = session.user.app_metadata?.provider ?? 'oauth';
    if (sessionChip) sessionChip.textContent = `${provider} · ${email || session.user.id.slice(0,8)}…`;
    if (accountSessionDetail) accountSessionDetail.textContent = `${provider} · ${email || session.user.id}`;
  } else {
    if (sessionChip) sessionChip.textContent = '';
    if (accountSessionDetail) accountSessionDetail.textContent = '로그인하면 커뮤니티 글 작성과 고양이 요약을 이용할 수 있습니다.';
    cachedAppUserProfileId = null;
  }
  void loadAccountProfile();
}

// ─── 고양이 리포트 ────────────────────────────────────────
async function fetchCatReports() {
  const { data, error } = await supabase
    .from('cat_reports')
    .select('cat_id,cat_name,sex,breed,meals_7d,toilets_7d,jumps_7d,avg_pain_score_7d,last_event_time')
    .order('cat_name', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

function renderLetterFromReports(reports) {
  if (!reports.length) {
    if (letterTitle) letterTitle.textContent = '오늘 냥이의 하루 편지';
    if (catAvatarEmoji) catAvatarEmoji.textContent = '🐱';
    if (catNameInTitle) catNameInTitle.textContent = '냥이';
    if (thoughtsList) thoughtsList.innerHTML = '';
    if (thoughtsEmpty) thoughtsEmpty.classList.remove('hidden');
    return;
  }
  const primaryCat = reports[0];
  const catName = primaryCat.cat_name?.trim() || '냥이';
  if (letterTitle) letterTitle.textContent = `오늘 ${catName}의 하루 편지`;
  if (catNameInTitle) catNameInTitle.textContent = catName;
  if (thoughtsEmpty) thoughtsEmpty.classList.add('hidden');

  // 행동 이벤트 → 속마음 문장 생성
  const moodEmojis = ['😊', '😸', '😺', '🥰', '😄'];
  const moodEmoji = moodEmojis[Math.floor(Math.random() * moodEmojis.length)];
  if (catMoodText) catMoodText.textContent = `기분 좋음 ${moodEmoji}`;

  // 통증 점수 → 애정 점수
  const avgPain = Number(primaryCat.avg_pain_score_7d) || 0;
  const affectionScore = Math.max(1, Math.round(5 - avgPain));
  if (affectionHearts) {
    affectionHearts.innerHTML = Array.from({ length: 5 }, (_, i) =>
      `<span class="heart">${i < affectionScore ? '🩷' : '🤍'}</span>`
    ).join('');
  }

  // 타임라인 → 속마음 번역
  if (thoughtsList) {
    const lines = reports.slice(0, 3).map((report) => {
      const timeStr = formatTimestamp(report.last_event_time);
      const meals   = report.meals_7d   ?? 0;
      const toilets = report.toilets_7d ?? 0;
      const jumps   = report.jumps_7d   ?? 0;
      const painNote = Number(report.avg_pain_score_7d) > 3
        ? ' (통증 신호 감지 🩺)'
        : '';
      return `<li class="thought-item">
        <span class="thought-time">${escapeHtml(timeStr.split(' ')[0] ?? '')}</span>
        <span class="thought-text">${escapeHtml(report.cat_name ?? '')} — 식사 ${meals}회 · 화장실 ${toilets}회 · 점프 ${jumps}회${painNote}</span>
      </li>`;
    });
    thoughtsList.innerHTML = lines.join('');
  }

  // 케어 추천
  if (careRecommendation) {
    const highPainCat = reports.find(r => Number(r.avg_pain_score_7d) > 3);
    if (highPainCat) {
      careRecommendation.textContent = `${highPainCat.cat_name ?? '냥이'}의 통증 수치가 높아요. 근처 동물병원 예약을 추천드려요 🐾`;
    } else {
      careRecommendation.textContent = '냥이들 모두 건강한 편이에요! 오늘도 간식 한 번 어떨까요? 😊';
    }
  }
}

function renderCatCards(reports) {
  catReportGrid.innerHTML = '';
  if (!reports.length) {
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');
  const frag = document.createDocumentFragment();
  for (const r of reports) {
    const article = document.createElement('article');
    article.className = 'cat-card';
    const letter = String(r.cat_name ?? '🐱')[0] || '🐱';
    article.innerHTML = `
      <div class="cat-card-inner">
        <div class="cat-card-row">
          <div class="cat-card-avatar">${escapeHtml(letter)}</div>
          <header class="cat-card-header">
            <h2 class="cat-name">${escapeHtml(r.cat_name ?? '')}</h2>
            <span class="cat-meta">${escapeHtml([r.sex, r.breed].filter(Boolean).join(' · '))}</span>
          </header>
        </div>
        <dl class="cat-stats">
          <div class="stat"><dt>식사 (7일)</dt><dd>${r.meals_7d ?? 0}</dd></div>
          <div class="stat"><dt>화장실 (7일)</dt><dd>${r.toilets_7d ?? 0}</dd></div>
          <div class="stat"><dt>점프 (7일)</dt><dd>${r.jumps_7d ?? 0}</dd></div>
          <div class="stat stat-highlight"><dt>평균 통증 (7일)</dt><dd>${formatScore(r.avg_pain_score_7d)}</dd></div>
        </dl>
        <footer class="cat-card-footer">
          <span>최근 이벤트</span>
          <time datetime="${r.last_event_time ?? ''}">${formatTimestamp(r.last_event_time)}</time>
        </footer>
      </div>`;
    frag.appendChild(article);
  }
  catReportGrid.appendChild(frag);
}

async function loadReports() {
  if (statusMessage) statusMessage.textContent = '냥이 리포트 불러오는 중… 🐾';
  try {
    const reports = await fetchCatReports();
    renderCatCards(reports);
    renderLetterFromReports(reports);
    if (statusMessage) statusMessage.textContent = `최신 요약 · ${new Date().toLocaleTimeString('ko-KR')}`;
  } catch (err) {
    console.error(err);
    if (statusMessage) statusMessage.textContent = `불러오기 실패: ${err.message}`;
  }
}

// ─── 실시간 구독 ──────────────────────────────────────────
function subscribeRealtime() {
  if (behaviorEventsChannel) { supabase.removeChannel(behaviorEventsChannel); behaviorEventsChannel = null; }
  behaviorEventsChannel = supabase
    .channel('cat2-behavior-events')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'behavior_events' }, () => {
      if (realtimeStatus) realtimeStatus.textContent = '이벤트 수신 · 갱신 중';
      loadReports();
    })
    .subscribe(status => {
      if (realtimeStatus) {
        realtimeStatus.textContent = status === 'SUBSCRIBED' ? '실시간 연결됨' : status;
      }
    });
}

// ─── 커뮤니티 ─────────────────────────────────────────────
async function fetchTopics() {
  const { data, error } = await supabase.from('community_topics').select('id,slug,label_ko,sort_order').order('sort_order');
  if (error) throw error;
  return data ?? [];
}

function renderTopicChips() {
  communityTopicFilters.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `topic-chip${selectedTopicFilterId === null ? ' is-active' : ''}`;
  allBtn.setAttribute('role', 'tab');
  allBtn.setAttribute('data-topic-filter', '');
  allBtn.textContent = '전체';
  communityTopicFilters.appendChild(allBtn);
  for (const t of cachedCommunityTopics) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `topic-chip${selectedTopicFilterId === t.id ? ' is-active' : ''}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('data-topic-filter', t.id);
    btn.textContent = t.label_ko;
    communityTopicFilters.appendChild(btn);
  }
}

function populateTopicSelect() {
  communityPostTopic.innerHTML = '';
  const empty = document.createElement('option'); empty.value = ''; empty.textContent = '주제 선택 안 함';
  communityPostTopic.appendChild(empty);
  for (const t of cachedCommunityTopics) {
    const opt = document.createElement('option'); opt.value = t.id; opt.textContent = t.label_ko;
    communityPostTopic.appendChild(opt);
  }
}

async function loadTopics() {
  try {
    cachedCommunityTopics = await fetchTopics();
    renderTopicChips();
    populateTopicSelect();
  } catch (err) {
    console.error(err);
    if (communityPostTopic) communityPostTopic.innerHTML = '<option value="">주제 로드 실패</option>';
  }
}

async function fetchPosts() {
  let q = supabase
    .from('community_posts_feed')
    .select('id,user_id,title,body,category,topic_id,topic_slug,topic_label_ko,like_count,comment_count,created_at,author_display_name')
    .order('created_at', { ascending: false });
  if (selectedTopicFilterId) q = q.eq('topic_id', selectedTopicFilterId);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

function renderPosts(posts) {
  communityPostList.innerHTML = '';
  if (!posts.length) { communityEmptyState.classList.remove('hidden'); return; }
  communityEmptyState.classList.add('hidden');
  const frag = document.createDocumentFragment();
  for (const post of posts) {
    const article = document.createElement('article');
    article.className = 'community-post-card';
    const authorLetter = String(post.author_display_name ?? 'C')[0];
    const topicLabel = post.topic_label_ko ?? post.category ?? '';
    article.innerHTML = `
      <div class="community-post-inner">
        <div class="community-post-top">
          <div class="community-post-avatar">${escapeHtml(authorLetter)}</div>
          <div class="community-post-head">
            <h3 class="community-post-title">${escapeHtml(post.title ?? '')}</h3>
            <span class="community-post-meta">${escapeHtml(post.author_display_name ?? '')} · ${formatTimestamp(post.created_at)}</span>
            ${topicLabel ? `<span class="community-post-category">${escapeHtml(topicLabel)}</span>` : ''}
          </div>
        </div>
        <p class="community-post-body">${escapeHtml(post.body ?? '')}</p>
        <div class="community-post-stats">좋아요 ${post.like_count ?? 0} · 댓글 ${post.comment_count ?? 0}</div>
      </div>`;
    frag.appendChild(article);
  }
  communityPostList.appendChild(frag);
}

async function loadPosts() {
  if (communityStatusMessage) communityStatusMessage.textContent = '글 목록 불러오는 중…';
  try {
    const posts = await fetchPosts();
    renderPosts(posts);
    if (communityStatusMessage) communityStatusMessage.textContent = `커뮤니티 · ${new Date().toLocaleTimeString('ko-KR')}`;
  } catch (err) {
    console.error(err);
    if (communityStatusMessage) communityStatusMessage.textContent = `실패: ${err.message}`;
  }
}

// ─── 건강 ─────────────────────────────────────────────────
function setHealthWeekTitle() {
  if (!healthReportRangeTitle) return;
  const end = new Date();
  const start = new Date(end); start.setDate(end.getDate() - 6);
  const fmt = d => `${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`;
  healthReportRangeTitle.textContent = `${fmt(start)} – ${fmt(end)} (7일)`;
}

async function loadHealth() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) {
    if (healthActivitySummary) healthActivitySummary.textContent = '—';
    if (healthPainSummary) healthPainSummary.textContent = '—';
    if (healthAiSummaryText) healthAiSummaryText.textContent = '로그인 후 Supabase 뷰에서 집계됩니다.';
    return;
  }
  try {
    const { data, error } = await supabase
      .from('my_cat_health_weekly')
      .select('cat_id,cat_name,avg_pain_score_7d,behavior_events_7d,pain_samples_7d,latest_pain_score,latest_pain_at')
      .order('cat_name');
    if (error) throw error;
    const rows = data ?? [];
    if (!rows.length) {
      if (healthActivitySummary) healthActivitySummary.textContent = '0건';
      if (healthPainSummary) healthPainSummary.textContent = '0건';
      if (healthAiSummaryText) healthAiSummaryText.textContent = '연결된 고양이 데이터가 없습니다.';
      return;
    }
    const totalBehavior = rows.reduce((s, r) => s + (Number(r.behavior_events_7d) || 0), 0);
    const totalPain     = rows.reduce((s, r) => s + (Number(r.pain_samples_7d) || 0), 0);
    if (healthActivitySummary) healthActivitySummary.textContent = `${totalBehavior}건`;
    if (healthPainSummary) healthPainSummary.textContent = `${totalPain}건`;
    if (healthAiSummaryText) {
      healthAiSummaryText.innerHTML = rows.map(r =>
        `<p class="health-ai-line">${escapeHtml(r.cat_name ?? '')} : 7일 평균 통증 ${escapeHtml(String(r.avg_pain_score_7d ?? '—'))} · 최근 ${escapeHtml(formatScore(r.latest_pain_score))} (${escapeHtml(formatTimestamp(r.latest_pain_at))})</p>`
      ).join('');
    }
  } catch (err) {
    console.error(err);
    if (healthActivitySummary) healthActivitySummary.textContent = '오류';
  }
}

// ─── 계정 ─────────────────────────────────────────────────
async function fetchAppUserId(authUserId) {
  if (!authUserId) { cachedAppUserProfileId = null; return null; }
  const { data, error } = await supabase.from('app_users').select('id').eq('auth_user_id', authUserId).maybeSingle();
  if (error) { console.error(error); cachedAppUserProfileId = null; return null; }
  cachedAppUserProfileId = data?.id ?? null;
  return cachedAppUserProfileId;
}

async function loadAccountProfile() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) {
    if (accountProfileName) accountProfileName.textContent = '로그인 · 프로필';
    if (accountProfileSub) accountProfileSub.textContent = '로그인 후 Supabase my_app_profile 뷰로 조회됩니다.';
    return;
  }
  try {
    const { data: profileRow, error } = await supabase.from('my_app_profile').select('id,email,nickname,timezone,created_at').maybeSingle();
    if (error) throw error;
    if (!profileRow) {
      if (accountProfileName) accountProfileName.textContent = '프로필 없음';
      if (accountProfileSub) accountProfileSub.textContent = 'app_users에 행이 없습니다.';
      return;
    }
    const nickname  = profileRow.nickname?.trim();
    const emailLocal = (session.user.email ?? profileRow.email ?? '').split('@')[0] || '사용자';
    if (accountProfileName) accountProfileName.textContent = nickname ? `${nickname} 님` : `${emailLocal} 님`;
    if (accountProfileSub) accountProfileSub.textContent = `${profileRow.email ?? session.user.email ?? '—'} · ${profileRow.timezone ?? 'Asia/Seoul'}`;
  } catch (err) {
    console.error(err);
    if (accountProfileSub) accountProfileSub.textContent = `불러오기 실패: ${err.message}`;
  }
}

// ─── 탭별 데이터 로드 ─────────────────────────────────────
function loadTabData(tabId) {
  if (tabId === 'community') loadPosts();
  if (tabId === 'health')    loadHealth();
  if (tabId === 'account')   loadAccountProfile();
}

// ─── OAuth ────────────────────────────────────────────────
async function signInWithGitHub() {
  if (statusMessage) statusMessage.textContent = 'GitHub 로그인으로 이동합니다…';
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: { redirectTo: `${location.origin}${location.pathname}` },
  });
  if (error && statusMessage) statusMessage.textContent = `로그인 실패: ${error.message}`;
}

async function signOut() {
  await supabase.auth.signOut();
  renderCatCards([]);
  renderLetterFromReports([]);
  renderPosts([]);
  if (communityEmptyState) communityEmptyState.classList.remove('hidden');
  if (realtimeStatus) realtimeStatus.textContent = '연결 대기';
}

// ─── 이벤트 바인딩 ────────────────────────────────────────
function bindEvents() {
  splashStartBtn?.addEventListener('click', hideSplash);
  splashSkipBtn?.addEventListener('click', hideSplash);
  showSplashAgainButton?.addEventListener('click', () => { location.hash = 'splash'; showSplash(); });

  loginBtn?.addEventListener('click', signInWithGitHub);
  logoutBtn?.addEventListener('click', signOut);
  refreshBtn?.addEventListener('click', loadReports);
  refreshCommunityButton?.addEventListener('click', loadPosts);

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.tab;
      switchTab(targetTab);
      loadTabData(targetTab);
    });
  });

  communityTopicFilters?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-topic-filter]');
    if (!chip) return;
    const rawId = chip.getAttribute('data-topic-filter');
    selectedTopicFilterId = rawId === '' ? null : rawId;
    communityTopicFilters.querySelectorAll('.topic-chip').forEach(c => {
      const active = c === chip;
      c.classList.toggle('is-active', active);
      c.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    loadPosts();
  });

  communityPostForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) { if (communityStatusMessage) communityStatusMessage.textContent = '로그인이 필요합니다.'; return; }
    let appUserId = cachedAppUserProfileId;
    if (!appUserId) appUserId = await fetchAppUserId(session.user.id);
    if (!appUserId) { if (communityStatusMessage) communityStatusMessage.textContent = 'app_users에 프로필이 없습니다.'; return; }
    const title = communityPostTitle?.value.trim();
    const body  = communityPostBody?.value.trim();
    const topicId = communityPostTopic?.value.trim() || null;
    if (!title || !body) { if (communityStatusMessage) communityStatusMessage.textContent = '제목과 내용을 입력해 주세요.'; return; }
    if (communityPostSubmitButton) communityPostSubmitButton.disabled = true;
    if (communityStatusMessage) communityStatusMessage.textContent = '게시 중…';
    const matchedTopic = cachedCommunityTopics.find(t => t.id === topicId);
    const { error } = await supabase.from('community_posts').insert({
      user_id: appUserId, title, body, topic_id: topicId, category: matchedTopic?.label_ko ?? null,
    });
    if (communityPostSubmitButton) communityPostSubmitButton.disabled = false;
    if (error) { if (communityStatusMessage) communityStatusMessage.textContent = `게시 실패: ${error.message}`; return; }
    communityPostForm.reset();
    if (communityStatusMessage) communityStatusMessage.textContent = '게시됐어요 🐾';
    await loadPosts();
  });

  window.addEventListener('hashchange', () => {
    if (location.hash === '#splash') { showSplash(); return; }
    if (!appShell.classList.contains('hidden')) {
      const tabId = readHashTab();
      switchTab(tabId, { updateHash: false });
      loadTabData(tabId);
    }
  });
}

// ─── 초기화 ───────────────────────────────────────────────
async function init() {
  bindEvents();
  setHealthWeekTitle();

  if (location.hash === '#splash') showSplash();

  if (!appShell.classList.contains('hidden')) {
    const initialTab = readHashTab();
    switchTab(initialTab, { updateHash: false });
  }

  await loadTopics();

  const { data: { session: initialSession } } = await supabase.auth.getSession();
  updateSessionUi(initialSession);
  if (initialSession?.user) await fetchAppUserId(initialSession.user.id);

  if (!initialSession) {
    renderCatCards([]);
    renderLetterFromReports([]);
    renderPosts([]);
    if (communityEmptyState) communityEmptyState.classList.remove('hidden');
    if (statusMessage) statusMessage.textContent = 'GitHub로 로그인하면 냥이 리포트가 표시됩니다.';
  }

  if (!appShell.classList.contains('hidden')) {
    loadTabData(readHashTab());
  }

  supabase.auth.onAuthStateChange(async (_event, session) => {
    updateSessionUi(session);
    if (session?.user) {
      await fetchAppUserId(session.user.id);
      await loadReports();
      subscribeRealtime();
      loadTabData(readHashTab());
    } else {
      if (behaviorEventsChannel) { supabase.removeChannel(behaviorEventsChannel); behaviorEventsChannel = null; }
      renderCatCards([]);
      renderLetterFromReports([]);
      renderPosts([]);
      if (communityEmptyState) communityEmptyState.classList.remove('hidden');
      if (realtimeStatus) realtimeStatus.textContent = '연결 대기';
    }
  });
}

init().catch(err => {
  console.error(err);
  if (statusMessage) statusMessage.textContent = `초기화 실패: ${err.message}`;
});
