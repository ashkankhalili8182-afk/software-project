/* =========================
   Beet Club - SPA (pages/*)
========================= */

const LS_KEY = "beetclub_db_v1";

function loadDB() {
  const raw = localStorage.getItem(LS_KEY);
  if (raw) return JSON.parse(raw);

  const db = {
    session: { userId: null },
    users: [],
    clubs: [],
    votes: {},      // votes[songId] = { [userId]: true }
    favorites: {},  // favorites[userId] = { [songId]: true }
    songs: [
  {
    id: "s1",
    title: "song1",
    artist: "Beet Club",
    cover: "covers/cover1.jpg",
    src: "audio/song1.mp3",
    createdAt: Date.now() - 1000 * 60 * 60 * 12,
    voteCount: 0
  },
  {
    id: "s2",
    title: "song2",
    artist: "Beet Club",
    cover: "covers/cover2.jpg",
    src: "audio/song2.mp3",
    createdAt: Date.now() - 1000 * 60 * 60 * 2,
    voteCount: 0
  },
],

  };
  localStorage.setItem(LS_KEY, JSON.stringify(db));
  return db;
}

function saveDB() {
  localStorage.setItem(LS_KEY, JSON.stringify(db));
}

let db = loadDB();

function uid(prefix="id") {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now()}`;
}

function getCurrentUser() {
  return db.users.find(u => u.id === db.session.userId) || null;
}

function requireLogin() {
  const u = getCurrentUser();
  if (!u) throw new Error("برای این کار باید وارد حساب شوید.");
  return u;
}

/* =========================
   Elements
========================= */
const els = {
  pageTitle: document.getElementById("pageTitle"),
  pageSubtitle: document.getElementById("pageSubtitle"),
  pageBody: document.getElementById("pageBody"),
  search: document.getElementById("searchInput"),
  nav: document.getElementById("sidebarNav"),

  openAuthBtn: document.getElementById("openAuthBtn"),
  authModal: document.getElementById("authModal"),
  closeAuthBtn: document.getElementById("closeAuthBtn"),
  tabLogin: document.getElementById("tabLogin"),
  tabSignup: document.getElementById("tabSignup"),
  panelLogin: document.getElementById("panelLogin"),
  panelSignup: document.getElementById("panelSignup"),

  loginEmail: document.getElementById("loginEmail"),
  loginPass: document.getElementById("loginPass"),
  loginBtn: document.getElementById("loginBtn"),
  loginHint: document.getElementById("loginHint"),

  signupEmail: document.getElementById("signupEmail"),
  signupUser: document.getElementById("signupUser"),
  signupPass: document.getElementById("signupPass"),
  signupBtn: document.getElementById("signupBtn"),
  signupHint: document.getElementById("signupHint"),

  userBadge: document.getElementById("userBadge"),
  userName: document.getElementById("userName"),
  logoutBtn: document.getElementById("logoutBtn"),

  // Player
  audio: document.getElementById("audio"),
  cover: document.getElementById("coverImg"),
  title: document.getElementById("trackTitle"),
  artist: document.getElementById("trackArtist"),
  play: document.getElementById("playBtn"),
  playIcon: document.getElementById("playIcon"),
  prev: document.getElementById("prevBtn"),
  next: document.getElementById("nextBtn"),
  seek: document.getElementById("seekBar"),
  currentTime: document.getElementById("currentTime"),
  duration: document.getElementById("duration"),
  volume: document.getElementById("volumeBar"),
};

let state = {
  currentRoute: "home",
  filteredSongs: [],
  currentIndex: 0,
  isPlaying: false,
};

/* =========================
   Sidebar active
========================= */
function setActiveNav(route) {
  const items = els.nav.querySelectorAll(".nav__item");
  items.forEach(a => a.classList.toggle("active", a.dataset.route === route));
}

/* =========================
   Modal Dissolve
========================= */
function openModal() {
  els.authModal.classList.add("is-open");
  els.authModal.setAttribute("aria-hidden", "false");
}

function closeModal() {
  els.authModal.classList.remove("is-open");
  els.authModal.setAttribute("aria-hidden", "true");
  els.loginHint.textContent = "";
  els.signupHint.textContent = "";
}

function setTab(which) {
  const isLogin = which === "login";
  els.tabLogin.classList.toggle("active", isLogin);
  els.tabSignup.classList.toggle("active", !isLogin);
  els.panelLogin.classList.toggle("active", isLogin);
  els.panelSignup.classList.toggle("active", !isLogin);
}

els.openAuthBtn.addEventListener("click", () => {
  setTab("login");
  openModal();
});
els.closeAuthBtn.addEventListener("click", closeModal);
els.authModal.addEventListener("click", (e) => {
  if (e.target?.dataset?.close === "true") closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && els.authModal.classList.contains("is-open")) closeModal();
});
els.tabLogin.addEventListener("click", () => setTab("login"));
els.tabSignup.addEventListener("click", () => setTab("signup"));

/* =========================
   Users module (front-only)
========================= */
function hashPass(p) {
  return btoa(unescape(encodeURIComponent(p)));
}

function signup() {
  const email = (els.signupEmail.value || "").trim().toLowerCase();
  const username = (els.signupUser.value || "").trim();
  const pass = (els.signupPass.value || "").trim();

  if (!email || !username || !pass) {
    els.signupHint.textContent = "همه فیلدها الزامی است.";
    return;
  }
  if (pass.length < 6 || pass.length > 16) {
    els.signupHint.textContent = "رمز باید بین 6 تا 16 کاراکتر باشد.";
    return;
  }
  const exists = db.users.some(u => u.email === email || u.username === username);
  if (exists) {
    els.signupHint.textContent = "ایمیل یا نام کاربری قبلاً ثبت شده.";
    return;
  }

  const user = { id: uid("u"), email, username, pass: hashPass(pass), createdAt: Date.now() };
  db.users.push(user);
  db.session.userId = user.id;
  saveDB();
  updateUserUI();
  closeModal();
  location.hash = "#users";
}

function login() {
  const email = (els.loginEmail.value || "").trim().toLowerCase();
  const pass = (els.loginPass.value || "").trim();

  const user = db.users.find(u => u.email === email && u.pass === hashPass(pass));
  if (!user) {
    els.loginHint.textContent = "ایمیل یا رمز اشتباه است.";
    return;
  }

  db.session.userId = user.id;
  saveDB();
  updateUserUI();
  closeModal();
  location.hash = "#users";
}

function logout() {
  db.session.userId = null;
  saveDB();
  updateUserUI();
  route();
}

els.signupBtn.addEventListener("click", signup);
els.loginBtn.addEventListener("click", login);
els.logoutBtn.addEventListener("click", logout);

function updateUserUI() {
  const u = getCurrentUser();
  if (u) {
    els.openAuthBtn.classList.add("hidden");
    els.userBadge.classList.remove("hidden");
    els.userName.textContent = `سلام، ${u.username}`;
  } else {
    els.openAuthBtn.classList.remove("hidden");
    els.userBadge.classList.add("hidden");
    els.userName.textContent = "";
  }
}

/* =========================
   Pages loader (pages/*.html)
========================= */
async function loadPage(routeName) {
  try {
    const res = await fetch(`pages/${routeName}.html`, { cache: "no-store" });
    if (!res.ok) throw new Error("not found");
    els.pageBody.innerHTML = await res.text();
  } catch {
    els.pageBody.innerHTML = `
      <div class="grid">
        <div class="card full">
          <h3>صفحه پیدا نشد</h3>
          <p>فایل <b>pages/${routeName}.html</b> وجود ندارد.</p>
        </div>
      </div>
    `;
  }
}

function updateTitles(routeName) {
  const map = {
    home: ["خانه", "صفحه اصلی بیت‌کلاب"],
    trending: ["ترندینگ", "مرتب‌سازی بر اساس Votes"],
    new: ["جدید", "جدیدترین آهنگ‌ها"],
    artists: ["هنرمندان", "بعداً کامل می‌کنیم"],
    videos: ["ویدیوها", "بعداً کامل می‌کنیم"],
    playlists: ["پلی‌لیست‌ها", "بعداً کامل می‌کنیم"],
    charts: ["چارت‌ها", "بعداً کامل می‌کنیم"],
    genres: ["ژانرها", "بعداً کامل می‌کنیم"],
    favorites: ["موردعلاقه‌ها", "آهنگ‌های ذخیره‌شده"],
    myplaylists: ["پلی‌لیست‌های من", "بعداً کامل می‌کنیم"],
    users: ["Users", "ثبت‌نام / ورود / نشست کاربر"],
    clubs: ["Clubs", "ساخت کلاب / کد دعوت / عضویت"],
    songs: ["Songs", "افزودن / حذف / لیست آهنگ‌ها"],
    votes: ["Votes", "رای مثبت / جلوگیری از رای تکراری"],
  };
  const [t, s] = map[routeName] || ["Beet Club", ""];
  els.pageTitle.textContent = t;
  els.pageSubtitle.textContent = s;
}

/* =========================
   Songs / Votes / Favorites helpers
========================= */
function isFavorite(songId) {
  const u = getCurrentUser();
  if (!u) return false;
  return !!db.favorites[u.id]?.[songId];
}

function toggleFavorite(songId) {
  const u = requireLogin();
  db.favorites[u.id] = db.favorites[u.id] || {};
  db.favorites[u.id][songId] = !db.favorites[u.id][songId];
  saveDB();
}

function vote(songId) {
  const u = requireLogin();
  db.votes[songId] = db.votes[songId] || {};
  if (db.votes[songId][u.id]) throw new Error("شما قبلاً رأی داده‌اید.");

  db.votes[songId][u.id] = true;
  const song = db.songs.find(s => s.id === songId);
  if (song) song.voteCount = (song.voteCount || 0) + 1;
  saveDB();
}

function addSong({ title, artist, src, cover }) {
  requireLogin();
  if (!title || !artist || !src || !cover) throw new Error("همه فیلدها الزامی است.");

  db.songs.unshift({
    id: uid("s"),
    title,
    artist,
    src,
    cover,
    createdAt: Date.now(),
    voteCount: 0
  });
  saveDB();
}

function removeSong(songId) {
  requireLogin();
  db.songs = db.songs.filter(s => s.id !== songId);
  delete db.votes[songId];
  saveDB();
}

function renderSongsTable(songs, opts = {}) {
  const {
    showVote = true,
    showFav = true,
    showDelete = false,
    showTime = false,
  } = opts;

  const rows = songs.map((s, i) => {
    const voteCount = s.voteCount || 0;
    const fav = isFavorite(s.id);
    return `
      <div class="row" data-song="${s.id}">
        <div>${i + 1}</div>
        <div class="cell-title">
          <img class="thumb" src="${s.cover}" alt="cover"/>
          <div class="title-wrap">
            <div class="song-title">${s.title}</div>
            <div class="song-sub">${s.artist}</div>
          </div>
        </div>
        <div>${s.artist}</div>
        <div class="t-end">${showTime ? "--:--" : (showVote ? voteCount : "--")}</div>
        <div class="t-end">
          ${showVote ? `<button class="small-btn" data-action="vote" data-id="${s.id}">رای 👍</button>` : ""}
          ${showFav ? `<button class="small-btn" data-action="fav" data-id="${s.id}">${fav ? "★" : "☆"}</button>` : ""}
          ${showDelete ? `<button class="small-btn danger" data-action="del" data-id="${s.id}">حذف</button>` : ""}
        </div>
      </div>
    `;
  }).join("");

  return `
    <div class="table">
      <div class="table__head">
        <div>#</div>
        <div>عنوان</div>
        <div>هنرمند</div>
        <div class="t-end">${showTime ? "زمان" : (showVote ? "Votes" : "--")}</div>
        <div class="t-end">عملیات</div>
      </div>
      <div class="table__body">
        ${rows || `<div style="padding:14px;color:var(--muted)">چیزی برای نمایش نیست.</div>`}
      </div>
    </div>
  `;
}

function wireTable(container) {
  if (!container) return;

  // play row click
  container.querySelectorAll(".row").forEach(r => {
    r.addEventListener("click", (e) => {
      const act = e.target?.dataset?.action;
      if (act) return;
      const id = r.dataset.song;
      playById(id);
      container.querySelectorAll(".row").forEach(x => x.classList.remove("active"));
      r.classList.add("active");
    });
  });

  // vote
  container.querySelectorAll("button[data-action='vote']").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      try { vote(id); route(); } catch (err) { alert(err.message); }
    });
  });

  // fav
  container.querySelectorAll("button[data-action='fav']").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      try { toggleFavorite(id); route(); } catch (err) { alert(err.message); }
    });
  });

  // delete
  container.querySelectorAll("button[data-action='del']").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      if (confirm("حذف شود؟")) {
        try { removeSong(id); route(); } catch (err) { alert(err.message); }
      }
    });
  });
}

/* =========================
   Clubs
========================= */
function makeInviteCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}
function createClub(name) {
  const u = requireLogin();
  const club = {
    id: uid("c"),
    name,
    inviteCode: makeInviteCode(),
    ownerId: u.id,
    members: [u.id],
    createdAt: Date.now(),
  };
  db.clubs.push(club);
  saveDB();
}
function joinClubByCode(code) {
  const u = requireLogin();
  const club = db.clubs.find(c => c.inviteCode === code);
  if (!club) throw new Error("کد دعوت معتبر نیست.");
  if (!club.members.includes(u.id)) {
    club.members.push(u.id);
    saveDB();
  }
}

/* =========================
   Player
========================= */
function formatTime(sec) {
  if (!Number.isFinite(sec)) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
}

function setPlayingUI(on) {
  state.isPlaying = on;
  els.playIcon.textContent = on ? "⏸" : "▶";
  els.play.classList.toggle("playing", on);
}

function getSongIndexById(songId) {
  return state.filteredSongs.findIndex(s => s.id === songId);
}

function loadSongAt(index, autoplay=false) {
  if (!state.filteredSongs.length) return;
  state.currentIndex = Math.max(0, Math.min(index, state.filteredSongs.length - 1));
  const song = state.filteredSongs[state.currentIndex];

  els.audio.src = song.src;
  els.cover.src = song.cover;
  els.title.textContent = song.title;
  els.artist.textContent = song.artist;

  els.seek.value = 0;
  els.currentTime.textContent = "00:00";
  els.duration.textContent = "00:00";

  localStorage.setItem("lastSongId", song.id);

  if (autoplay) play();
}

function playById(songId) {
  state.filteredSongs = db.songs.slice(); // always play from full list by default
  const idx = db.songs.findIndex(s => s.id === songId);
  if (idx !== -1) loadSongAt(idx, true);
}

function play() {
  if (!els.audio.src) return;
  els.audio.play()
    .then(() => setPlayingUI(true))
    .catch(() => setPlayingUI(false));
}
function pause() {
  els.audio.pause();
  setPlayingUI(false);
}
function togglePlay() {
  state.isPlaying ? pause() : play();
}
function next() {
  if (!state.filteredSongs.length) return;
  const n = (state.currentIndex + 1) % state.filteredSongs.length;
  loadSongAt(n, true);
}
function prev() {
  if (!state.filteredSongs.length) return;
  const p = (state.currentIndex - 1 + state.filteredSongs.length) % state.filteredSongs.length;
  loadSongAt(p, true);
}

els.play.addEventListener("click", togglePlay);
els.next.addEventListener("click", next);
els.prev.addEventListener("click", prev);

els.volume.addEventListener("input", (e) => {
  els.audio.volume = Number(e.target.value);
  localStorage.setItem("volume", String(els.audio.volume));
});

els.audio.addEventListener("loadedmetadata", () => {
  els.duration.textContent = formatTime(els.audio.duration);
});
els.audio.addEventListener("timeupdate", () => {
  const cur = els.audio.currentTime;
  const dur = els.audio.duration || 1;
  els.currentTime.textContent = formatTime(cur);
  els.seek.value = String(Math.floor((cur / dur) * 100));
});
els.seek.addEventListener("input", (e) => {
  const dur = els.audio.duration || 0;
  const pct = Number(e.target.value) / 100;
  els.audio.currentTime = dur * pct;
});
els.audio.addEventListener("ended", next);

/* =========================
   Wire pages (after load)
========================= */
function enableSearchIfNeeded(routeName) {
  const songRoutes = new Set(["trending","new","votes","songs","favorites"]);
  els.search.disabled = !songRoutes.has(routeName);
  els.search.value = "";
  els.search.placeholder = songRoutes.has(routeName) ? "جستجوی آهنگ/هنرمند..." : "در این صفحه جستجو نداریم";
}

function wirePage(routeName) {
  // HOME
  if (routeName === "home") {
    const u = getCurrentUser();
    const el = document.getElementById("homeStatus");
    if (el) el.textContent = u ? `وارد شده‌ای: ${u.username}` : "وارد نشده‌ای. برای امکانات بیشتر وارد شو.";
    return;
  }

  // USERS
  if (routeName === "users") {
    const u = getCurrentUser();
    const el = document.getElementById("usersStatus");
    if (el) el.innerHTML = u ? `شما وارد هستید: <b>${u.username}</b> (${u.email})` : "وارد نیستید. از دکمه ورود/ثبت‌نام استفاده کنید.";
    return;
  }

  // CLUBS
  if (routeName === "clubs") {
    const listEl = document.getElementById("clubsList");
    const u = getCurrentUser();

    const myClubs = u ? db.clubs.filter(c => c.members.includes(u.id)) : [];
    if (listEl) {
      listEl.innerHTML = myClubs.map(c => `
        <div class="card full" style="margin-top:10px;">
          <h3>${c.name}</h3>
          <p>Invite Code: <b>${c.inviteCode}</b> | اعضا: ${c.members.length}</p>
        </div>
      `).join("") || `<p style="color:var(--muted)">چیزی نیست.</p>`;
    }

    const createBtn = document.getElementById("createClubBtn");
    const joinBtn = document.getElementById("joinClubBtn");

    if (createBtn) createBtn.onclick = () => {
      try {
        const name = (document.getElementById("clubName").value || "").trim();
        if (!name) return alert("نام کلاب را وارد کنید.");
        createClub(name);
        db = loadDB();
        route();
      } catch (err) { alert(err.message); }
    };

    if (joinBtn) joinBtn.onclick = () => {
      try {
        const code = (document.getElementById("inviteCode").value || "").trim().toUpperCase();
        if (!code) return alert("کد دعوت را وارد کنید.");
        joinClubByCode(code);
        db = loadDB();
        route();
      } catch (err) { alert(err.message); }
    };
    return;
  }

  // SONGS MODULE
  if (routeName === "songs") {
    const wrap = document.getElementById("songsTableWrap");
    if (wrap) {
      wrap.innerHTML = renderSongsTable(db.songs, { showVote:true, showFav:true, showDelete:true });
      wireTable(wrap);
    }

    const addBtn = document.getElementById("addSongBtn");
    if (addBtn) addBtn.onclick = () => {
      try {
        const title = (document.getElementById("songTitle").value || "").trim();
        const artist = (document.getElementById("songArtist").value || "").trim();
        const cover = (document.getElementById("songCover").value || "").trim();
        const src = (document.getElementById("songSrc").value || "").trim();
        addSong({ title, artist, src, cover });
        db = loadDB();
        route();
      } catch (err) { alert(err.message); }
    };
    return;
  }

  // FAVORITES
  if (routeName === "favorites") {
    const wrap = document.getElementById("favoritesWrap");
    const u = getCurrentUser();
    if (!wrap) return;

    if (!u) {
      wrap.innerHTML = `<div class="card full"><h3>نیاز به ورود</h3><p>برای دیدن موردعلاقه‌ها باید وارد شوید.</p></div>`;
      return;
    }

    const favMap = db.favorites[u.id] || {};
    const list = db.songs.filter(s => !!favMap[s.id]);
    wrap.innerHTML = renderSongsTable(list, { showVote:true, showFav:true, showDelete:false });
    wireTable(wrap);
    return;
  }

  // TRENDING / NEW / VOTES
  if (routeName === "trending" || routeName === "new" || routeName === "votes") {
    const wrap = document.getElementById("songsTableWrap");
    if (!wrap) return;

    let songs = db.songs.slice();
    if (routeName === "trending" || routeName === "votes") {
      songs.sort((a,b) => (b.voteCount||0) - (a.voteCount||0));
    } else {
      songs.sort((a,b) => b.createdAt - a.createdAt);
    }

    wrap.innerHTML = renderSongsTable(songs, { showVote:true, showFav:true, showDelete:false });
    wireTable(wrap);
    return;
  }
}

/* Search */
els.search.addEventListener("input", () => {
  const q = els.search.value.trim().toLowerCase();
  const routeName = state.currentRoute;

  const base = db.songs.slice();
  const filtered = base.filter(s =>
    s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
  );

  // only on certain pages
  if (!["trending","new","votes","songs","favorites"].includes(routeName)) return;

  if (routeName === "favorites") {
    const u = getCurrentUser();
    if (!u) return;
    const favMap = db.favorites[u.id] || {};
    const list = filtered.filter(s => !!favMap[s.id]);
    const wrap = document.getElementById("favoritesWrap");
    if (wrap) {
      wrap.innerHTML = renderSongsTable(list, { showVote:true, showFav:true, showDelete:false });
      wireTable(wrap);
    }
    return;
  }

  const wrap = document.getElementById("songsTableWrap");
  if (!wrap) return;

  let songs = filtered;
  if (routeName === "trending" || routeName === "votes") {
    songs = filtered.sort((a,b) => (b.voteCount||0) - (a.voteCount||0));
  } else if (routeName === "new") {
    songs = filtered.sort((a,b) => b.createdAt - a.createdAt);
  }

  wrap.innerHTML = renderSongsTable(songs, { showVote:true, showFav:true, showDelete: routeName === "songs" });
  wireTable(wrap);
});

/* =========================
   Router
========================= */
async function route() {
  db = loadDB();
  updateUserUI();

  const routeName = (location.hash || "#home").replace("#", "");
  state.currentRoute = routeName;

  setActiveNav(routeName);
  enableSearchIfNeeded(routeName);
  updateTitles(routeName);

  await loadPage(routeName);
  wirePage(routeName);
}

/* =========================
   Init
========================= */
(function init(){
  updateUserUI();

  const vol = Number(localStorage.getItem("volume"));
  if (Number.isFinite(vol)) {
    els.audio.volume = vol;
    els.volume.value = String(vol);
  } else {
    els.audio.volume = 0.9;
  }

  // init song list
  state.filteredSongs = db.songs.slice();
  const lastId = localStorage.getItem("lastSongId");
  if (lastId) {
    const idx = db.songs.findIndex(s => s.id === lastId);
    if (idx !== -1) loadSongAt(idx, false);
    else loadSongAt(0, false);
  } else {
    loadSongAt(0, false);
  }

  window.addEventListener("hashchange", route);
  route();
})();
