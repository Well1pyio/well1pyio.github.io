const configPath = "config/quran-download.config.json";
const bookmarkStorageKey = "quraanly.bookmarks.v1";

const statusEl = document.getElementById("status");
const chapterSelect = document.getElementById("chapterSelect");
const ayahSelect = document.getElementById("ayahSelect");
const homeCard = document.getElementById("homeCard");
const singleAyah = document.getElementById("singleAyah");
const searchInput = document.getElementById("searchInput");
const searchResults = document.getElementById("searchResults");
const newRandomBtn = document.getElementById("newRandomBtn");
const bookmarksList = document.getElementById("bookmarksList");
const tabButtons = Array.from(document.querySelectorAll(".tab-btn"));
const screens = {
  home: document.getElementById("screen-home"),
  read: document.getElementById("screen-read"),
  search: document.getElementById("screen-search")
};

let appConfig;
let localSurahs = [];
let loadedVerses = [];
let currentChapter = null;
let bookmarks = [];

function setStatus(message) {
  statusEl.textContent = message;
}

function verseIdentity(chapterId, ayah) {
  return `${chapterId}:${ayah}`;
}

function chapterDisplayName(chapter) {
  if (!chapter) {
    return "";
  }
  return `${chapter.id}. ${chapter.nameSimple} (${chapter.nameArabic})`;
}

function stripHtml(htmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlText || "", "text/html");
  return doc.body.textContent || "";
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

function showScreen(screenKey) {
  tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.screen === screenKey);
  });

  Object.entries(screens).forEach(([key, screenEl]) => {
    screenEl.classList.toggle("active", key === screenKey);
  });
}

function populateChapters(chapters) {
  chapterSelect.innerHTML = "";
  chapters.forEach((chapter) => {
    const option = document.createElement("option");
    option.value = String(chapter.id);
    option.textContent = chapterDisplayName(chapter);
    chapterSelect.append(option);
  });
}

function populateAyat(verses) {
  ayahSelect.innerHTML = "";
  verses.forEach((verse) => {
    const option = document.createElement("option");
    option.value = String(verse.ayah);
    option.textContent = `Ayah ${verse.ayah}`;
    ayahSelect.append(option);
  });
}

function getCurrentVerseLink(verse) {
  if (!currentChapter || !verse) {
    return "";
  }
  return `https://quran.com/${currentChapter.id}/${verse.ayah}`;
}

function loadBookmarks() {
  try {
    const raw = localStorage.getItem(bookmarkStorageKey);
    if (!raw) {
      bookmarks = [];
      return;
    }
    const parsed = JSON.parse(raw);
    bookmarks = Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    bookmarks = [];
    setStatus(`Bookmark read warning: ${error.message}`);
  }
}

function saveBookmarks() {
  localStorage.setItem(bookmarkStorageKey, JSON.stringify(bookmarks));
}

function isBookmarked(chapterId, ayah) {
  const id = verseIdentity(chapterId, ayah);
  return bookmarks.some((bookmark) => bookmark.id === id);
}

function addBookmark(verse) {
  if (!currentChapter || !verse) {
    return;
  }

  const id = verseIdentity(currentChapter.id, verse.ayah);
  if (bookmarks.some((bookmark) => bookmark.id === id)) {
    setStatus(`Already bookmarked ${id}.`);
    return;
  }

  bookmarks.unshift({
    id,
    chapterId: currentChapter.id,
    chapterNameSimple: currentChapter.nameSimple,
    chapterNameArabic: currentChapter.nameArabic,
    ayah: verse.ayah,
    arabic: verse.arabic,
    english: verse.english
  });

  saveBookmarks();
  renderBookmarks();
  setStatus(`Bookmarked ${id}.`);
}

async function shareVerse(verse) {
  if (!currentChapter || !verse) {
    return;
  }

  const reference = `${currentChapter.id}:${verse.ayah}`;
  const link = getCurrentVerseLink(verse);
  const englishText = stripHtml(verse.english);
  const shareText = `${reference}\n${verse.arabic}\n${englishText}\n${link}`;

  if (navigator.share) {
    try {
      await navigator.share({
        title: `Quraanly - ${reference}`,
        text: `${verse.arabic}\n${englishText}`,
        url: link
      });
      setStatus(`Shared ${reference}.`);
      return;
    } catch (error) {
      if (error && error.name === "AbortError") {
        setStatus("Share canceled.");
        return;
      }
    }
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(shareText);
    setStatus(`Copied ${reference} to clipboard.`);
    return;
  }

  setStatus(`Share not supported for ${reference}.`);
}

function createVerseCard(verse, chapter, showActions) {
  const wrapper = document.createElement("article");
  wrapper.className = "verse";

  const number = document.createElement("p");
  number.className = "verse-number";
  number.textContent = chapter ? `${chapter.id}:${verse.ayah}` : `Ayah ${verse.ayah}`;

  const arabic = document.createElement("p");
  arabic.className = "arabic";
  arabic.textContent = verse.arabic;

  const english = document.createElement("p");
  english.className = "english";
  english.innerHTML = verse.english;

  wrapper.append(number, arabic, english);

  if (showActions && chapter) {
    const actions = document.createElement("div");
    actions.className = "verse-actions";

    const bookmarkBtn = document.createElement("button");
    bookmarkBtn.type = "button";
    bookmarkBtn.className = "secondary-btn action-btn";
    bookmarkBtn.textContent = isBookmarked(chapter.id, verse.ayah)
      ? "Bookmarked"
      : "Bookmark";
    bookmarkBtn.disabled = isBookmarked(chapter.id, verse.ayah);
    bookmarkBtn.addEventListener("click", () => addBookmark(verse));

    const shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.className = "secondary-btn action-btn";
    shareBtn.textContent = "Share";
    shareBtn.addEventListener("click", async () => {
      try {
        await shareVerse(verse);
      } catch (error) {
        setStatus(`Share error: ${error.message}`);
      }
    });

    actions.append(bookmarkBtn, shareBtn);
    wrapper.append(actions);
  }

  return wrapper;
}

function renderVerseCard(container, verse, chapter, showActions = true) {
  container.innerHTML = "";
  if (!verse) {
    return;
  }
  container.append(createVerseCard(verse, chapter, showActions));
}

function renderHomeRandomCard() {
  if (!loadedVerses.length || !currentChapter) {
    homeCard.innerHTML = "<p>Select a surah to show a random ayah here.</p>";
    return;
  }

  const randomIndex = Math.floor(Math.random() * loadedVerses.length);
  const randomVerse = loadedVerses[randomIndex];
  renderVerseCard(homeCard, randomVerse, currentChapter, true);
}

function renderSearchResults(query) {
  searchResults.innerHTML = "";

  if (!loadedVerses.length || !currentChapter) {
    searchResults.innerHTML = "<p>Select a surah first from Read screen.</p>";
    return;
  }

  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    searchResults.innerHTML = "<p>Type text to search in Arabic or English.</p>";
    return;
  }

  const matches = loadedVerses.filter(
    (verse) =>
      verse.arabic.toLowerCase().includes(normalized) ||
      stripHtml(verse.english).toLowerCase().includes(normalized)
  );

  if (!matches.length) {
    searchResults.innerHTML = "<p>No ayah matched your search.</p>";
    return;
  }

  matches.forEach((verse) => {
    searchResults.append(createVerseCard(verse, currentChapter, true));
  });
}

function renderBookmarks() {
  bookmarksList.innerHTML = "";
  if (!bookmarks.length) {
    bookmarksList.innerHTML = "<p>No bookmarks yet.</p>";
    return;
  }

  bookmarks.forEach((bookmark) => {
    const item = document.createElement("article");
    item.className = "bookmark-item";

    const title = document.createElement("p");
    title.className = "verse-number";
    title.textContent = `${bookmark.chapterId}:${bookmark.ayah} - ${bookmark.chapterNameSimple}`;

    const preview = document.createElement("p");
    preview.className = "english";
    preview.textContent = stripHtml(bookmark.english).slice(0, 140);

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "bookmark-link";
    openBtn.textContent = "Open in Read";
    openBtn.addEventListener("click", () => {
      chapterSelect.value = String(bookmark.chapterId);
      applySelectedSurah();
      ayahSelect.value = String(bookmark.ayah);
      onAyahChange();
      showScreen("read");
    });

    item.append(title, preview, openBtn);
    bookmarksList.append(item);
  });
}

function applySelectedSurah() {
  const chapterId = Number(chapterSelect.value);
  const selected = localSurahs.find((item) => item.chapter.id === chapterId);

  if (!selected) {
    loadedVerses = [];
    currentChapter = null;
    populateAyat([]);
    renderVerseCard(singleAyah, null, null, true);
    renderHomeRandomCard();
    renderSearchResults(searchInput.value);
    return;
  }

  currentChapter = selected.chapter;
  loadedVerses = selected.verses;

  populateAyat(loadedVerses);
  renderVerseCard(singleAyah, loadedVerses[0], currentChapter, true);
  renderHomeRandomCard();
  renderSearchResults(searchInput.value);
  renderBookmarks();

  setStatus(`Loaded local surah ${currentChapter.id} with ${loadedVerses.length} ayah(s).`);
}

function onAyahChange() {
  const selectedAyah = Number(ayahSelect.value);
  const verse = loadedVerses.find((item) => item.ayah === selectedAyah);
  renderVerseCard(singleAyah, verse, currentChapter, true);
}

async function loadLocalSurahEntries(localConfig) {
  if (!localConfig || !localConfig.enabled) {
    throw new Error("Local data mode is not enabled in config.");
  }

  const files = Array.isArray(localConfig.surahFiles) ? localConfig.surahFiles : [];
  if (!files.length) {
    throw new Error("No local surah files configured.");
  }

  const entries = await Promise.all(
    files.map(async (fileEntry) => {
      const payload = await getJson(fileEntry.path);
      const chapter = payload.chapter || {};
      const verses = Array.isArray(payload.verses) ? payload.verses : [];

      return {
        chapter: {
          id: Number(chapter.id),
          nameSimple: chapter.nameSimple || "",
          nameArabic: chapter.nameArabic || ""
        },
        verses
      };
    })
  );

  return entries
    .filter((entry) => entry.chapter.id && entry.verses.length > 0)
    .sort((a, b) => a.chapter.id - b.chapter.id);
}

async function init() {
  try {
    loadBookmarks();
    appConfig = await getJson(configPath);
    localSurahs = await loadLocalSurahEntries(appConfig.localData);

    populateChapters(localSurahs.map((entry) => entry.chapter));

    const defaultChapter = Number(appConfig.localData.defaultChapterId);
    if (defaultChapter && localSurahs.some((item) => item.chapter.id === defaultChapter)) {
      chapterSelect.value = String(defaultChapter);
    }

    applySelectedSurah();
    renderBookmarks();

    setStatus("Configuration loaded from local files. Select surah and ayah.");
  } catch (error) {
    setStatus(`Startup error: ${error.message}`);
  }
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    showScreen(btn.dataset.screen);
  });
});

chapterSelect.addEventListener("change", applySelectedSurah);
ayahSelect.addEventListener("change", onAyahChange);
newRandomBtn.addEventListener("click", renderHomeRandomCard);
searchInput.addEventListener("input", (event) => {
  renderSearchResults(event.target.value);
});

init();
