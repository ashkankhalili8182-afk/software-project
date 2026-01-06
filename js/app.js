/* Beet Club - app.js (single file for all pages)
   - Inject shared layout: sidebar + player + auth modal (optional)
   - Global search (modal + search page)
   - Player state persistence across page navigation (continues from same time)
   - Auth (login/signup/forgot) works on ALL pages (after injection)
*/

(() => {
  // =======================
  // Paths / Helpers
  // =======================
  const IN_PAGES = location.pathname.includes("/pages/");
  const BASE = IN_PAGES ? "../" : "";
  const DB_KEY = "beetclub_db_v1";
  const PLAYER_STATE_KEY = "beetclub_player_state_v2";

  const $ = (id) => document.getElementById(id);

  function withBase(p) {
    if (!p) return p;
    if (p.startsWith("http") || p.startsWith("data:") || p.startsWith("#") || p.startsWith("/")) return p;
    if (p.startsWith(BASE)) return p;
    return BASE + p;
  }

  async function safeFetchText(url) {
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) return "";
      return await res.text();
    } catch {
      return "";
    }
  }

  // =======================
  // DB
  // =======================
  function loadDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveDB(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function ensureDB() {
    let db = loadDB();
    if (!db) {
      db = {
        users: {}, // users[username] = { password }
        session: { user: null },
        favorites: {}, // favorites[user] = { [songId]: true }
        votes: {}, // votes[songId] = number
        songs: [
          {
            id: "s1",
            title: "song1",
            artist: "Beet Club",
            cover: "covers/cover1.jpg",
            src: "audio/song1.mp3",
            createdAt: Date.now() - 1000 * 60 * 60 * 12,
          },
          {
            id: "s2",
            title: "song2",
            artist: "Beet Club",
            cover: "covers/cover2.jpg",
            src: "audio/song2.mp3",
            createdAt: Date.now() - 1000 * 60 * 60 * 2,
          },
        ],
        player: { currentSongId: "s1", repeat: false },
      };
      saveDB(db);
    } else {
      // اگر نسخه قدیمی بود و songs نداشت، اضافه کن
      if (!Array.isArray(db.songs)) db.songs = [];
      if (!db.player) db.player = { currentSongId: (db.songs[0] && db.songs[0].id) || "s1", repeat: false };
      if (!db.session) db.session = { user: null };
      if (!db.users) db.users = {};
      if (!db.favorites) db.favorites = {};
      saveDB(db);
    }
    return db;
  }

  const db = ensureDB();

  // =======================
  // Shared Layout Injection
  // نیاز: هر صفحه این 3 تا div رو داشته باشه:
  // <div id="sidebarMount"></div>
  // <div id="modalMount"></div>
  // <div id="playerMount"></div>
  // =======================
  async function injectSharedLayout() {
    const sidebarMount = $("sidebarMount");
    const playerMount = $("playerMount");
    const modalMount = $("modalMount");

    // sidebar
    if (sidebarMount) {
      const sb = await safeFetchText(withBase("sidebar.html"));
      if (sb) sidebarMount.innerHTML = sb;
    }

    // player
    if (playerMount) {
      const pl = await safeFetchText(withBase("player.html"));
      if (pl) playerMount.innerHTML = pl;
    }

    // auth modal (optional but recommended)
    if (modalMount) {
      const auth = await safeFetchText(withBase("auth.html"));
      if (auth) modalMount.innerHTML = auth;
    }

    // Fix sidebar links to not create "/pages/pages/..."
    document.querySelectorAll(".nav__item").forEach((a) => {
      // اگر data-href داری، بهترین حالته:
      const dh = a.getAttribute("data-href");
      if (dh) {
        a.setAttribute("href", withBase(dh));
        return;
      }

      // اگر href داری:
      const h = a.getAttribute("href") || "";
      if (!h || h.startsWith("http") || h.startsWith("#") || h.startsWith("mailto:")) return;

      // اگر داخل pages هستیم و لینک با "pages/" شروع میشه => حذفش کن
      // مثال: pages/artists.html در صفحه داخل /pages/ میشه /pages/pages/...
      if (IN_PAGES && h.startsWith("pages/")) {
        a.setAttribute("href", "./" + h.replace(/^pages\//, ""));
        return;
      }

      // اگر داخل pages هستیم و لینک نسبی ساده است، همین بمونه
      // اگر داخل pages هستیم و لینک به index.html میره، باید ../index.html بشه
      if (IN_PAGES && h === "index.html") {
        a.setAttribute("href", "../index.html");
        return;
      }

      // اگر در ریشه هستیم و لینک به فایل‌های داخل pages است ولی بدون pages/ نوشته شده
      // اینجا کاری نمی‌کنیم چون معلوم نیست ساختارش چیه.
    });

    // Active menu item
    const cur = location.pathname.split("/").pop();
    document.querySelectorAll(".nav__item").forEach((a) => {
      const h = (a.getAttribute("href") || "").split("/").pop();
      a.classList.toggle("is-active", h === cur);
    });
  }

  // =======================
  // Modal Helpers
  // =======================
  function openModal(id) {
    const m = $(id);
    if (!m) return;
    m.classList.add("is-open");
    m.setAttribute("aria-hidden", "false");
  }

  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.remove("is-open");
    modalEl.setAttribute("aria-hidden", "true");
  }

  function bindGlobalModalClose() {
    document.addEventListener("click", (e) => {
      const t = e.target;
      if (!t) return;
      const closeBtn = t.closest("[data-close]");
      if (!closeBtn) return;
      const modal = closeBtn.closest(".modal");
      closeModal(modal);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal.is-open").forEach(closeModal);
      }
    });
  }

  // =======================
  // AUTH (login/signup/forgot) - works on ALL pages
  // =======================
  function bindAuth() {
    const openLogin = $("openLogin");
    const openSignup = $("openSignup");
    const authModal = $("authModal");

    if (!authModal) return;

    function setAuthTab(tabName) {
      document.querySelectorAll(".tab").forEach((b) =>
        b.classList.toggle("is-active", b.dataset.tab === tabName)
      );
      document.querySelectorAll(".tabPane").forEach((p) =>
        p.classList.toggle("is-active", p.dataset.pane === tabName)
      );
    }

    // فقط کلیک (نه hover)
    openLogin?.addEventListener("click", () => {
      setAuthTab("login");
      openModal("authModal");
    });

    openSignup?.addEventListener("click", () => {
      setAuthTab("signup");
      openModal("authModal");
    });

    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => setAuthTab(btn.dataset.tab));
    });

    function setUserStatusUI() {
      const el = $("userStatus");
      if (!el) return;
      const u = db.session.user;
      el.textContent = u ? `وارد شده‌ای: ${u}` : "وارد نشده‌ای.";
    }
    setUserStatusUI();

    $("doSignup")?.addEventListener("click", () => {
      const u = $("signupUser")?.value?.trim();
      const p = $("signupPass")?.value?.trim();
      if (!u || !p) return alert("نام کاربری و رمز را وارد کن.");
      if (db.users[u]) return alert("این نام کاربری قبلاً ثبت شده.");

      db.users[u] = { password: p };
      db.session.user = u;
      if (!db.favorites[u]) db.favorites[u] = {};
      saveDB(db);

      setUserStatusUI();
      closeModal(authModal);
      alert("ثبت‌نام انجام شد ✅");
    });

    $("doLogin")?.addEventListener("click", () => {
      const u = $("loginUser")?.value?.trim();
      const p = $("loginPass")?.value?.trim();
      if (!u || !p) return alert("نام کاربری و رمز را وارد کن.");
      if (!db.users[u] || db.users[u].password !== p) return alert("نام کاربری یا رمز اشتباه است.");

      db.session.user = u;
      if (!db.favorites[u]) db.favorites[u] = {};
      saveDB(db);

      setUserStatusUI();
      closeModal(authModal);
      alert("خوش آمدی ✅");
    });

    // Forgot password (optional fields in auth.html)
    $("doResetPass")?.addEventListener("click", () => {
      const u = $("forgotUser")?.value?.trim();
      const p = $("forgotNewPass")?.value?.trim();
      if (!u || !p) return alert("نام کاربری و رمز جدید را وارد کن.");
      if (!db.users[u]) return alert("این نام کاربری وجود ندارد.");

      db.users[u].password = p;
      saveDB(db);

      alert("رمز با موفقیت تغییر کرد ✅");
      setAuthTab("login");
    });
  }

  // =======================
  // SEARCH (global modal + search page)
  // =======================
  const PAGES = [
    { title: "خانه", url: IN_PAGES ? "../index.html" : "index.html", tag: "page" },
    { title: "ترندینگ", url: IN_PAGES ? "./trending.html" : "pages/trending.html", tag: "page" },
    { title: "جدید", url: IN_PAGES ? "./new.html" : "pages/new.html", tag: "page" },
    { title: "هنرمندان", url: IN_PAGES ? "./artists.html" : "pages/artists.html", tag: "page" },
    { title: "ویدیوها", url: IN_PAGES ? "./videos.html" : "pages/videos.html", tag: "page" },
    { title: "پلی‌لیست‌ها", url: IN_PAGES ? "./playlists.html" : "pages/playlists.html", tag: "page" },
    { title: "چارت‌ها", url: IN_PAGES ? "./charts.html" : "pages/charts.html", tag: "page" },
    { title: "ژانرها", url: IN_PAGES ? "./genres.html" : "pages/genres.html", tag: "page" },
    { title: "موردعلاقه‌ها", url: IN_PAGES ? "./favorites.html" : "pages/favorites.html", tag: "page" },
    { title: "پلی‌لیست‌های من", url: IN_PAGES ? "./myplaylists.html" : "pages/myplaylists.html", tag: "page" },
    { title: "کلاب‌ها", url: IN_PAGES ? "./clubs.html" : "pages/clubs.html", tag: "page" },
    { title: "Users", url: IN_PAGES ? "./users.html" : "pages/users.html", tag: "module" },
    { title: "Votes", url: IN_PAGES ? "./votes.html" : "pages/votes.html", tag: "module" },
    { title: "Songs", url: IN_PAGES ? "./songs.html" : "pages/songs.html", tag: "module" },
  ];

  function resolveAsset(path) {
    if (!path) return path;
    if (path.startsWith("http") || path.startsWith("data:") || path.startsWith("/")) return path;
    return withBase(path);
  }

  function bindSearch() {
    // اگر صفحه سرچ/مودال سرچ توی HTML نباشه، بی‌خیال میشه
    const searchForm = $("globalSearchForm");
    const searchInput = $("globalSearchInput");
    const searchClear = $("globalSearchClear");

    const searchModal = $("searchModal");
    const pagesBox = $("searchPagesResults");
    const songsBox = $("searchSongsResults");
    const openFull = $("openFullSearchPage");

    function renderEmpty(box, text) {
      if (!box) return;
      box.innerHTML = `<div class="card"><p>${text}</p></div>`;
    }

    function renderPagesResults(q) {
      if (!pagesBox) return;
      const qq = q.toLowerCase();
      const items = PAGES.filter((p) => p.title.toLowerCase().includes(qq)).slice(0, 8);
      if (!items.length) return renderEmpty(pagesBox, "چیزی تو صفحات پیدا نشد.");
      pagesBox.innerHTML = items
        .map(
          (p) => `
          <div class="result" data-go="${p.url}">
            <div class="result__left">
              <div>
                <div class="result__title">${p.title}</div>
                <div class="result__sub">${p.tag}</div>
              </div>
            </div>
            <div class="result__tag">باز کردن</div>
          </div>
        `
        )
        .join("");
    }

    function renderSongsResults(q) {
      if (!songsBox) return;
      const qq = q.toLowerCase();
      const items = db.songs
        .filter((s) => (s.title + " " + s.artist).toLowerCase().includes(qq))
        .slice(0, 12);

      if (!items.length) return renderEmpty(songsBox, "آهنگی پیدا نشد.");

      songsBox.innerHTML = items
        .map(
          (s) => `
          <div class="result" data-play="${s.id}">
            <div class="result__left">
              <img class="result__img" src="${resolveAsset(s.cover)}" alt="cover">
              <div style="min-width:0">
                <div class="result__title">${s.title}</div>
                <div class="result__sub">${s.artist}</div>
              </div>
            </div>
            <div class="result__tag">پخش</div>
          </div>
        `
        )
        .join("");
    }

    function doSearch(q) {
      const query = (q || "").trim();
      if (!query) return;
      renderPagesResults(query);
      renderSongsResults(query);

      if (openFull) {
        openFull.href = (IN_PAGES ? "./search.html?q=" : "pages/search.html?q=") + encodeURIComponent(query);
      }

      if (searchModal) openModal("searchModal");
    }

    // Ctrl+K باز کردن
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (searchModal) openModal("searchModal");
        searchInput?.focus();
      }
    });

    // submit
    searchForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      doSearch(searchInput?.value || "");
    });

    searchClear?.addEventListener("click", () => {
      if (!searchInput) return;
      searchInput.value = "";
      searchInput.focus();
    });

    // click results
    document.addEventListener("click", (e) => {
      const el = e.target.closest(".result");
      if (!el) return;

      const go = el.getAttribute("data-go");
      const play = el.getAttribute("data-play");

      if (go) {
        location.href = go;
        return;
      }
      if (play) {
        window.playSongById?.(play);
        const m = $("searchModal");
        if (m) closeModal(m);
        return;
      }
    });

    // Enter روی input (اگر فرم نداشتی)
    searchInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        doSearch(searchInput.value);
      }
    });
  }

  function renderSearchPage() {
    const isSearch =
      location.pathname.endsWith("/pages/search.html") ||
      location.pathname.endsWith("/search.html") ||
      location.pathname.endsWith("search.html");

    if (!isSearch) return;

    const params = new URLSearchParams(location.search);
    const q = (params.get("q") || "").trim();

    const box = document.querySelector("[data-search-page-results]");
    const head = document.querySelector("[data-search-page-title]");
    if (head) head.textContent = q ? `نتایج برای: ${q}` : "صفحه جستجو";
    if (!box) return;

    const items = q
      ? db.songs.filter((s) => (s.title + " " + s.artist).toLowerCase().includes(q.toLowerCase()))
      : db.songs;

    box.innerHTML =
      items
        .map(
          (s) => `
      <div class="result" data-play="${s.id}">
        <div class="result__left">
          <img class="result__img" src="${resolveAsset(s.cover)}" alt="cover">
          <div style="min-width:0">
            <div class="result__title">${s.title}</div>
            <div class="result__sub">${s.artist}</div>
          </div>
        </div>
        <div class="result__tag">پخش</div>
      </div>
    `
        )
        .join("") || `<div class="card"><p>چیزی پیدا نشد.</p></div>`;
  }

  // =======================
  // PLAYER (persist across page change)
  // =======================
  function bindPlayer() {
    const audio = $("audio");
    if (!audio) return;

    const playBtn = $("playBtn");
    const playIcon = $("playIcon");
    const prevBtn = $("prevBtn");
    const nextBtn = $("nextBtn");
    const seekBar = $("seekBar");
    const volumeBar = $("volumeBar");
    const currentTimeEl = $("currentTime");
    const durationEl = $("duration");
    const coverEl = $("playerCover");
    const titleEl = $("playerTitle");
    const artistEl = $("playerArtist");

    const likeBtn = $("likeBtn");
    const likeIcon = $("likeIcon");
    const repeatBtn = $("repeatBtn");
    const downloadBtn = $("downloadBtn");
    const downloadTopBtn = $("downloadTopBtn");

    function getSongById(id) {
      return db.songs.find((s) => s.id === id) || db.songs[0];
    }

    function fmt(t) {
      if (!isFinite(t)) return "00:00";
      const m = Math.floor(t / 60);
      const s = Math.floor(t % 60);
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    function setPlayingUI(isPlaying) {
      if (!playIcon || !playBtn) return;
      playIcon.className = isPlaying ? "bi bi-pause-fill" : "bi bi-play-fill";
      playBtn.classList.toggle("is-playing", isPlaying);
    }

    function updateLikeUI(songId) {
      const u = db.session.user;
      const liked = u && db.favorites[u] && db.favorites[u][songId];
      likeBtn?.classList.toggle("is-liked", !!liked);
      if (likeIcon) likeIcon.className = liked ? "bi bi-heart-fill" : "bi bi-heart";
    }

    function updateDownloadLinks(song) {
      const src = resolveAsset(song.src);
      const doDl = () => {
        const a = document.createElement("a");
        a.href = src;
        a.download = (song.title || "song") + ".mp3";
        a.click();
      };
      if (downloadBtn) downloadBtn.onclick = doDl;
      if (downloadTopBtn) downloadTopBtn.onclick = doDl;
    }

    function loadSong(song) {
      if (!song) return;
      db.player.currentSongId = song.id;
      saveDB(db);

      audio.src = resolveAsset(song.src);
      if (coverEl) coverEl.src = resolveAsset(song.cover);
      if (titleEl) titleEl.textContent = song.title || "Unknown";
      if (artistEl) artistEl.textContent = song.artist || "Unknown";

      updateLikeUI(song.id);
      updateDownloadLinks(song);
    }

    function savePlayerState(extra = {}) {
      try {
        const st = {
          songId: db.player.currentSongId,
          time: audio.currentTime || 0,
          wasPlaying: !audio.paused,
          volume: audio.volume ?? 0.9,
          ...extra,
        };
        localStorage.setItem(PLAYER_STATE_KEY, JSON.stringify(st));
      } catch {}
    }

    function restorePlayerState() {
      try {
        const raw = localStorage.getItem(PLAYER_STATE_KEY);
        if (!raw) {
          loadSong(getSongById(db.player.currentSongId));
          return;
        }

        const st = JSON.parse(raw);
        const sid = st.songId;
        const song = sid ? getSongById(sid) : getSongById(db.player.currentSongId);

        loadSong(song);

        if (typeof st.volume === "number") audio.volume = st.volume;

        const t = Number(st.time || 0);
        if (t > 0) {
          const apply = () => {
            audio.currentTime = Math.min(
              t,
              isFinite(audio.duration) ? Math.max(0, audio.duration - 0.2) : t
            );
            audio.removeEventListener("loadedmetadata", apply);
          };
          if (audio.readyState >= 1) apply();
          else audio.addEventListener("loadedmetadata", apply);
        }

        if (st.wasPlaying) {
          setTimeout(() => audio.play().catch(() => {}), 60);
        }
      } catch {
        loadSong(getSongById(db.player.currentSongId));
      }
    }

    // Public: search & pages can call this
    window.playSongById = (id) => {
      const s = getSongById(id);
      loadSong(s);
      audio.play().catch(() => {});
    };

    // INIT
    restorePlayerState();

    playBtn?.addEventListener("click", () => {
      if (audio.paused) audio.play().catch(() => {});
      else audio.pause();
    });

    audio.addEventListener("play", () => {
      setPlayingUI(true);
      savePlayerState({ wasPlaying: true });
    });

    audio.addEventListener("pause", () => {
      setPlayingUI(false);
      savePlayerState({ wasPlaying: false });
    });

    nextBtn?.addEventListener("click", () => {
      const i = db.songs.findIndex((s) => s.id === db.player.currentSongId);
      const next = db.songs[(i + 1) % db.songs.length];
      loadSong(next);
      audio.play().catch(() => {});
    });

    prevBtn?.addEventListener("click", () => {
      const i = db.songs.findIndex((s) => s.id === db.player.currentSongId);
      const prev = db.songs[(i - 1 + db.songs.length) % db.songs.length];
      loadSong(prev);
      audio.play().catch(() => {});
    });

    audio.addEventListener("loadedmetadata", () => {
      if (durationEl) durationEl.textContent = fmt(audio.duration);
    });

    let lastSave = 0;
    audio.addEventListener("timeupdate", () => {
      if (currentTimeEl) currentTimeEl.textContent = fmt(audio.currentTime);
      if (audio.duration && seekBar) {
        seekBar.value = String(Math.floor((audio.currentTime / audio.duration) * 100));
      }

      const now = Date.now();
      if (now - lastSave > 600) {
        savePlayerState();
        lastSave = now;
      }
    });

    seekBar?.addEventListener("input", () => {
      if (!audio.duration) return;
      const pct = Number(seekBar.value) / 100;
      audio.currentTime = pct * audio.duration;
      savePlayerState();
    });

    volumeBar?.addEventListener("input", () => {
      audio.volume = Number(volumeBar.value);
      savePlayerState();
    });

    audio.addEventListener("ended", () => {
      if (db.player.repeat) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else {
        const i = db.songs.findIndex((s) => s.id === db.player.currentSongId);
        const next = db.songs[(i + 1) % db.songs.length];
        loadSong(next);
        audio.play().catch(() => {});
      }
    });

    repeatBtn?.addEventListener("click", () => {
      db.player.repeat = !db.player.repeat;
      saveDB(db);
      repeatBtn.classList.toggle("is-liked", db.player.repeat);
    });

    likeBtn?.addEventListener("click", () => {
      likeBtn.classList.remove("shake");
      void likeBtn.offsetWidth;
      likeBtn.classList.add("shake");

      const u = db.session.user;
      if (!u) {
        alert("برای لایک باید وارد شوی.");
        openModal("authModal");
        return;
      }
      if (!db.favorites[u]) db.favorites[u] = {};

      const sid = db.player.currentSongId;
      if (db.favorites[u][sid]) delete db.favorites[u][sid];
      else db.favorites[u][sid] = true;

      saveDB(db);
      updateLikeUI(sid);
    });

    window.addEventListener("beforeunload", () => {
      savePlayerState();
    });
  }

  // =======================
  // Global: click elements to play
  // =======================
  function bindGlobalPlayClicks() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-play],[data-play-id]");
      if (!el) return;

      const id = el.getAttribute("data-play") || el.getAttribute("data-play-id");
      if (!id) return;

      window.playSongById?.(id);
    });
  }

  // =======================
  // BOOT
  // =======================
  document.addEventListener("DOMContentLoaded", async () => {
    bindGlobalModalClose();
    bindGlobalPlayClicks();

    // 1) Inject first (so buttons exist on ALL pages)
    await injectSharedLayout();

    // 2) Then bind to injected elements
    bindAuth();
    bindSearch();
    bindPlayer();

    // 3) Render search page if we are on it
    renderSearchPage();
  });
})();
