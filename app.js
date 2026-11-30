const pageSize = 10;
const bookmarkStorageKey = "quraanly.reader.bookmarks.v1";
const readerPrefsStorageKey = "quraanly.reader.prefs.v1";
const quranApiBase = "https://api.quran.com/api/v4";
const defaultTranslationIds = [20];
const defaultTafsirIds = [169];

const surahSelect = document.getElementById("surahSelect");
const readingModeSelect = document.getElementById("readingModeSelect");
const navSelectLabel = document.getElementById("navSelectLabel");
const chapterPageSelect = document.getElementById("chapterPageSelect");
const translationSelect = document.getElementById("translationSelect");
const tafsirSelect = document.getElementById("tafsirSelect");
const toggleTranslation = document.getElementById("toggleTranslation");
const toggleTafsir = document.getElementById("toggleTafsir");
const versesViewport = document.getElementById("versesViewport");
const versesEl = document.getElementById("verses");
const pageInfoEl = document.getElementById("pageInfo");
const prevPageSideBtn = document.getElementById("prevPageSideBtn");
const nextPageSideBtn = document.getElementById("nextPageSideBtn");
const openListenBtn = document.getElementById("openListenBtn");
const bookmarkItems = document.getElementById("bookmarkItems");
const homeSummary = document.getElementById("homeSummary");
const openReadBtn = document.getElementById("openReadBtn");
const featureSearch = document.getElementById("featureSearch");
const appTabs = Array.from(document.querySelectorAll(".app-tab"));
const appFeatures = {
  home: document.getElementById("feature-home"),
  read: document.getElementById("feature-read"),
  listen: document.getElementById("feature-listen"),
  bookmarks: document.getElementById("feature-bookmarks"),
  profile: document.getElementById("feature-profile")
};

let surahs = [];
let currentSurah = null;
let currentPage = 1;
let readingMode = "page";
let touchStartX = 0;
let touchStartY = 0;
let bookmarks = [];
let translationResources = [];
let tafsirResources = [];
const arabicChapterCache = new Map();
const translationCache = new Map();
const tafsirCache = new Map();

function loadReaderPrefs() {
  try {
    const raw = localStorage.getItem(readerPrefsStorageKey);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function saveReaderPrefs() {
  const prefs = {
    surahId: Number(surahSelect.value) || null,
    page: Number(chapterPageSelect.value) || null,
    readingMode,
    showTranslation: Boolean(toggleTranslation.checked),
    showTafsir: Boolean(toggleTafsir.checked),
    translationIds: getSelectedIds(translationSelect),
    tafsirIds: getSelectedIds(tafsirSelect)
  };
  localStorage.setItem(readerPrefsStorageKey, JSON.stringify(prefs));
}

function getCurrentRange(totalAyat, safePage) {
  const start = (safePage - 1) * pageSize;
  const end = Math.min(start + pageSize, totalAyat);
  return { start, end };
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load ${url}: ${response.status}`);
  }
  return response.json();
}

function getSelectedIds(selectEl) {
  return Array.from(selectEl.selectedOptions).map((option) => Number(option.value));
}

function stripHtml(htmlText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlText || "", "text/html");
  return doc.body.textContent || "";
}

function showFeature(featureKey) {
  appTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.feature === featureKey);
  });

  Object.entries(appFeatures).forEach(([key, section]) => {
    section.classList.toggle("active", key === featureKey);
  });
}

function filterTopFeatures(query) {
  const normalized = query.trim().toLowerCase();
  let activeStillVisible = false;
  let firstVisible = null;

  appTabs.forEach((tab) => {
    const label = tab.textContent.toLowerCase();
    const visible = !normalized || label.includes(normalized);
    tab.hidden = !visible;

    if (visible && !firstVisible) {
      firstVisible = tab;
    }
    if (visible && tab.classList.contains("active")) {
      activeStillVisible = true;
    }
  });

  if (!activeStillVisible && firstVisible) {
    showFeature(firstVisible.dataset.feature);
  }
}

function populateSurahSelect() {
  surahSelect.innerHTML = "";
  surahs.forEach((entry) => {
    const option = document.createElement("option");
    option.value = String(entry.id);
    option.textContent = `${entry.id}. ${entry.nameSimple} (${entry.nameArabic})`;
    surahSelect.append(option);
  });
}

function populateChapterPages() {
  chapterPageSelect.innerHTML = "";
  if (!currentSurah || !currentSurah.verses.length) {
    return;
  }

  const totalUnits =
    readingMode === "verse"
      ? currentSurah.verses.length
      : Math.max(1, Math.ceil(currentSurah.verses.length / pageSize));
  const unitLabel = readingMode === "verse" ? "Ayah" : "Page";

  if (navSelectLabel) {
    navSelectLabel.textContent = readingMode === "verse" ? "Ayah" : "Chapter Page";
  }

  for (let page = 1; page <= totalUnits; page += 1) {
    const option = document.createElement("option");
    option.value = String(page);
    option.textContent = `${unitLabel} ${page}`;
    chapterPageSelect.append(option);
  }

  chapterPageSelect.value = String(currentPage);
}

function populateResourceOptions(selectEl, resources, defaultIds) {
  selectEl.innerHTML = "";
  resources.forEach((resource) => {
    const option = document.createElement("option");
    option.value = String(resource.id);
    option.textContent = resource.name;
    option.selected = defaultIds.includes(resource.id);
    selectEl.append(option);
  });
}

function createVerseCard(verse) {
  const card = document.createElement("article");
  card.className = "verse";
  const bookmarkId = `${currentSurah.id}:${verse.ayah}`;
  const isMarked = bookmarks.some((item) => item.id === bookmarkId);
  const bookmarkIcon = isMarked ? "bi-bookmark-fill" : "bi-bookmark";
  card.innerHTML = `
    <p class="verse-number">${currentSurah.id}:${verse.ayah}</p>
    <p class="arabic">${verse.arabic}</p>
    <div class="ayah-actions">
      <button
        type="button"
        class="ayah-bookmark-btn"
        data-ayah-bookmark="${verse.ayah}"
        aria-label="Bookmark ayah ${verse.ayah}"
        title="Bookmark ayah ${verse.ayah}"
      >
        <i class="bi ${bookmarkIcon}" aria-hidden="true"></i>
      </button>
    </div>
  `;

  const actionBtn = card.querySelector("[data-ayah-bookmark]");
  if (actionBtn) {
    actionBtn.addEventListener("click", () => {
      toggleAyahBookmark(verse);
      const icon = actionBtn.querySelector("i");
      if (icon) {
        const markedNow = bookmarks.some((item) => item.id === bookmarkId);
        icon.className = `bi ${markedNow ? "bi-bookmark-fill" : "bi-bookmark"}`;
      }
    });
  }

  return card;
}

function appendTranslationBlock(card, resourceName, text) {
  const wrapper = document.createElement("div");
  wrapper.className = "meta-block";
  wrapper.innerHTML = `
    <p class="meta-label">Translation • ${resourceName}</p>
    <p class="english">${text}</p>
  `;
  card.append(wrapper);
}

function appendTafsirBlock(card, resourceName, text) {
  const wrapper = document.createElement("div");
  wrapper.className = "meta-block tafsir-block";
  wrapper.innerHTML = `
    <p class="meta-label">Tafsir • ${resourceName}</p>
    <p class="english">${text}</p>
  `;
  card.append(wrapper);
}

function renderHomeSummary(totalAyat) {
  if (!currentSurah) {
    homeSummary.textContent = "No surah loaded.";
    return;
  }
  homeSummary.textContent = `${currentSurah.id}. ${currentSurah.nameSimple} (${currentSurah.nameArabic}) • Total Ayat: ${totalAyat}`;
}

function loadBookmarks() {
  try {
    const raw = localStorage.getItem(bookmarkStorageKey);
    bookmarks = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(bookmarks)) {
      bookmarks = [];
    }
    bookmarks = bookmarks.filter((item) => item && item.id && item.ayah);
  } catch {
    bookmarks = [];
  }
}

function saveBookmarks() {
  localStorage.setItem(bookmarkStorageKey, JSON.stringify(bookmarks));
}

function renderBookmarks() {
  bookmarkItems.innerHTML = "";
  if (!bookmarks.length) {
    bookmarkItems.innerHTML = "<p class=\"english\">No bookmarks yet.</p>";
    return;
  }

  bookmarks.forEach((bookmark) => {
    const item = document.createElement("article");
    item.className = "bookmark-item";
    item.innerHTML = `
      <p class="verse-number">${bookmark.surahId}:${bookmark.ayah} • ${bookmark.surahName}</p>
      <p class="english">${bookmark.arabic || ""}</p>
    `;

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "bookmark-link";
    openBtn.textContent = "Open";
    openBtn.addEventListener("click", async () => {
      surahSelect.value = String(bookmark.surahId);
      await onSurahChange();
      readingMode = "verse";
      readingModeSelect.value = "verse";
      populateChapterPages();
      chapterPageSelect.value = String(bookmark.ayah);
      await onChapterPageChange();
      showFeature("read");
    });

    item.append(openBtn);
    bookmarkItems.append(item);
  });
}

function toggleAyahBookmark(verse) {
  if (!currentSurah || !verse) {
    return;
  }

  const bookmark = {
    id: `${currentSurah.id}:${verse.ayah}`,
    surahId: currentSurah.id,
    surahName: currentSurah.nameSimple,
    ayah: verse.ayah,
    arabic: verse.arabic
  };

  const existingIndex = bookmarks.findIndex((item) => item.id === bookmark.id);
  if (existingIndex >= 0) {
    bookmarks.splice(existingIndex, 1);
  } else {
    bookmarks.unshift(bookmark);
  }

  saveBookmarks();
  renderBookmarks();
}

async function getArabicChapterVerses(chapterNumber) {
  const cacheKey = String(chapterNumber);
  if (arabicChapterCache.has(cacheKey)) {
    return arabicChapterCache.get(cacheKey);
  }

  const payload = await getJson(
    `${quranApiBase}/quran/verses/uthmani?chapter_number=${chapterNumber}`
  );
  const verses = (payload.verses || []).map((item) => {
    const ayah = Number(String(item.verse_key || "").split(":")[1] || 0);
    return {
      ayah,
      arabic: item.text_uthmani || ""
    };
  });
  arabicChapterCache.set(cacheKey, verses);
  return verses;
}

async function getTranslationsForChapter(resourceId, chapterNumber) {
  const cacheKey = `${resourceId}|${chapterNumber}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  const payload = await getJson(
    `${quranApiBase}/quran/translations/${resourceId}?chapter_number=${chapterNumber}`
  );
  const byAyah = new Map();
  (payload.translations || []).forEach((item, index) => {
    byAyah.set(index + 1, item.text || "");
  });
  translationCache.set(cacheKey, byAyah);
  return byAyah;
}

async function getTafsirForVerse(resourceId, verseKey) {
  const cacheKey = `${resourceId}|${verseKey}`;
  if (tafsirCache.has(cacheKey)) {
    return tafsirCache.get(cacheKey);
  }

  const payload = await getJson(`${quranApiBase}/tafsirs/${resourceId}/by_ayah/${verseKey}`);
  const text = payload.tafsir?.text || "";
  tafsirCache.set(cacheKey, text);
  return text;
}

async function enrichVerseCards(visibleAyat, cards) {
  const chapterNumber = currentSurah.id;
  const selectedTranslationIds = getSelectedIds(translationSelect);
  const selectedTafsirIds = getSelectedIds(tafsirSelect);

  if (toggleTranslation.checked && selectedTranslationIds.length) {
    const translationMaps = await Promise.all(
      selectedTranslationIds.map(async (resourceId) => {
        const resource = translationResources.find((item) => item.id === resourceId);
        const map = await getTranslationsForChapter(resourceId, chapterNumber);
        return { resourceName: resource?.name || `Translation ${resourceId}`, map };
      })
    );

    visibleAyat.forEach((verse, index) => {
      translationMaps.forEach((entry) => {
        const text = entry.map.get(verse.ayah);
        if (text) {
          appendTranslationBlock(cards[index], entry.resourceName, text);
        }
      });
    });
  }

  if (toggleTafsir.checked && selectedTafsirIds.length) {
    const tafsirTasks = visibleAyat.flatMap((verse, verseIndex) =>
      selectedTafsirIds.map(async (resourceId) => {
        const resource = tafsirResources.find((item) => item.id === resourceId);
        const verseKey = `${chapterNumber}:${verse.ayah}`;
        const text = await getTafsirForVerse(resourceId, verseKey);
        return {
          verseIndex,
          resourceName: resource?.name || `Tafsir ${resourceId}`,
          text: stripHtml(text)
        };
      })
    );

    const results = await Promise.all(tafsirTasks);
    results.forEach((result) => {
      if (result.text) {
        appendTafsirBlock(cards[result.verseIndex], result.resourceName, result.text);
      }
    });
  }
}

async function renderCurrentPage() {
  if (!currentSurah || !currentSurah.verses.length) {
    versesEl.innerHTML = "<p>No surah loaded.</p>";
    pageInfoEl.textContent = "";
    homeSummary.textContent = "No surah loaded.";
    return;
  }

  const totalAyat = currentSurah.verses.length;
  const totalPages = Math.max(1, Math.ceil(totalAyat / pageSize));
  const maxUnits = readingMode === "verse" ? totalAyat : totalPages;
  const safePage = Math.min(Math.max(1, currentPage), maxUnits);
  currentPage = safePage;

  const start = readingMode === "verse" ? safePage - 1 : (safePage - 1) * pageSize;
  const end = readingMode === "verse" ? safePage : Math.min(start + pageSize, totalAyat);
  const visibleAyat = currentSurah.verses.slice(start, end);

  versesEl.innerHTML = "";
  const cards = visibleAyat.map((verse) => {
    const card = createVerseCard(verse);
    versesEl.append(card);
    return card;
  });

  chapterPageSelect.value = String(safePage);
  if (prevPageSideBtn) {
    prevPageSideBtn.disabled = safePage === 1;
  }
  if (nextPageSideBtn) {
    nextPageSideBtn.disabled = safePage === maxUnits;
  }
  pageInfoEl.textContent =
    readingMode === "verse"
      ? `Ayah ${safePage} of ${totalAyat}`
      : `Page ${safePage} of ${totalPages} | Ayat ${start + 1}-${end} | Total Ayat ${totalAyat}`;
  renderHomeSummary(totalAyat);

  await enrichVerseCards(visibleAyat, cards);
}

async function onSurahChange() {
  const surahId = Number(surahSelect.value);
  currentSurah = surahs.find((entry) => entry.id === surahId) || null;
  if (currentSurah) {
    currentSurah.verses = await getArabicChapterVerses(currentSurah.id);
  }
  currentPage = 1;
  populateChapterPages();
  await renderCurrentPage();
  saveReaderPrefs();
}

async function onChapterPageChange() {
  currentPage = Number(chapterPageSelect.value) || 1;
  await renderCurrentPage();
  saveReaderPrefs();
}

async function onReadingModeChange() {
  readingMode = readingModeSelect.value === "verse" ? "verse" : "page";
  currentPage = 1;
  populateChapterPages();
  await renderCurrentPage();
  saveReaderPrefs();
}

function goToPreviousPage() {
  currentPage -= 1;
  renderCurrentPage()
    .then(() => {
      saveReaderPrefs();
    })
    .catch((error) => {
      versesEl.innerHTML = `<p>Render error: ${error.message}</p>`;
    });
}

function goToNextPage() {
  currentPage += 1;
  renderCurrentPage()
    .then(() => {
      saveReaderPrefs();
    })
    .catch((error) => {
      versesEl.innerHTML = `<p>Render error: ${error.message}</p>`;
    });
}

function onTouchStart(event) {
  const firstTouch = event.touches[0];
  touchStartX = firstTouch.clientX;
  touchStartY = firstTouch.clientY;
}

function onTouchEnd(event) {
  if (!event.changedTouches.length) {
    return;
  }

  const endTouch = event.changedTouches[0];
  const deltaX = endTouch.clientX - touchStartX;
  const deltaY = endTouch.clientY - touchStartY;
  const horizontalSwipe = Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY);

  if (!horizontalSwipe) {
    return;
  }

  if (deltaX < 0) {
    goToNextPage();
    return;
  }

  goToPreviousPage();
}

function openListenPage() {
  if (!currentSurah) {
    return;
  }
  window.open(`https://quran.com/${currentSurah.id}`, "_blank", "noopener");
}

async function loadResources() {
  const translationsPayload = await getJson(`${quranApiBase}/resources/translations?language=en`);
  translationResources = (translationsPayload.translations || [])
    .filter((item) => item.language_name === "english")
    .map((item) => ({ id: item.id, name: item.name }))
    .slice(0, 12);

  const tafsirPayload = await getJson(`${quranApiBase}/resources/tafsirs`);
  tafsirResources = (tafsirPayload.tafsirs || [])
    .filter((item) => String(item.language_name).toLowerCase() === "english")
    .map((item) => ({ id: item.id, name: item.name }));

  populateResourceOptions(translationSelect, translationResources, defaultTranslationIds);
  populateResourceOptions(tafsirSelect, tafsirResources, defaultTafsirIds);
}

async function loadSurahList() {
  const payload = await getJson(`${quranApiBase}/chapters`);
  return (payload.chapters || []).map((chapter) => ({
    id: chapter.id,
    nameSimple: chapter.name_simple,
    nameArabic: chapter.name_arabic,
    verses: []
  }));
}

async function init() {
  const savedPrefs = loadReaderPrefs();

  surahs = await loadSurahList();
  if (!surahs.length) {
    throw new Error("No surah data available.");
  }

  await loadResources();
  loadBookmarks();
  populateSurahSelect();

  if (savedPrefs) {
    readingMode = savedPrefs.readingMode === "verse" ? "verse" : "page";
    readingModeSelect.value = readingMode;
    toggleTranslation.checked = savedPrefs.showTranslation !== false;
    toggleTafsir.checked = savedPrefs.showTafsir === true;

    if (Array.isArray(savedPrefs.translationIds)) {
      const selected = new Set(savedPrefs.translationIds.map((id) => Number(id)));
      Array.from(translationSelect.options).forEach((option) => {
        option.selected = selected.has(Number(option.value));
      });
    }

    if (Array.isArray(savedPrefs.tafsirIds)) {
      const selected = new Set(savedPrefs.tafsirIds.map((id) => Number(id)));
      Array.from(tafsirSelect.options).forEach((option) => {
        option.selected = selected.has(Number(option.value));
      });
    }
  }

  const preferredSurahId = Number(savedPrefs?.surahId);
  currentSurah = surahs.find((item) => item.id === preferredSurahId) || surahs[0];
  surahSelect.value = String(currentSurah.id);
  currentSurah.verses = await getArabicChapterVerses(currentSurah.id);
  currentPage = Number(savedPrefs?.page) || 1;
  populateChapterPages();
  if (currentPage > 0) {
    chapterPageSelect.value = String(currentPage);
  }
  await renderCurrentPage();
  renderBookmarks();
  saveReaderPrefs();
}

appTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    showFeature(tab.dataset.feature);
  });
});

featureSearch.addEventListener("input", (event) => {
  filterTopFeatures(event.target.value);
});

openReadBtn.addEventListener("click", () => showFeature("read"));
readingModeSelect.addEventListener("change", () => {
  onReadingModeChange().catch((error) => {
    versesEl.innerHTML = `<p>Render error: ${error.message}</p>`;
  });
});
surahSelect.addEventListener("change", () => {
  onSurahChange().catch((error) => {
    versesEl.innerHTML = `<p>Render error: ${error.message}</p>`;
  });
});
chapterPageSelect.addEventListener("change", () => {
  onChapterPageChange().catch((error) => {
    versesEl.innerHTML = `<p>Render error: ${error.message}</p>`;
  });
});
translationSelect.addEventListener("change", () => {
  onChapterPageChange().catch((error) => {
    versesEl.innerHTML = `<p>Render error: ${error.message}</p>`;
  });
});
tafsirSelect.addEventListener("change", () => {
  onChapterPageChange().catch((error) => {
    versesEl.innerHTML = `<p>Render error: ${error.message}</p>`;
  });
});
toggleTranslation.addEventListener("change", () => {
  onChapterPageChange().catch((error) => {
    versesEl.innerHTML = `<p>Render error: ${error.message}</p>`;
  });
});
toggleTafsir.addEventListener("change", () => {
  onChapterPageChange().catch((error) => {
    versesEl.innerHTML = `<p>Render error: ${error.message}</p>`;
  });
});
openListenBtn.addEventListener("click", openListenPage);

if (prevPageSideBtn) {
  prevPageSideBtn.addEventListener("click", goToPreviousPage);
}
if (nextPageSideBtn) {
  nextPageSideBtn.addEventListener("click", goToNextPage);
}
if (versesViewport) {
  versesViewport.addEventListener("touchstart", onTouchStart, { passive: true });
  versesViewport.addEventListener("touchend", onTouchEnd, { passive: true });
}

init().catch((error) => {
  versesEl.innerHTML = `<p>Reader startup error: ${error.message}</p>`;
});
