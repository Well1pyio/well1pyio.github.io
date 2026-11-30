const surahFiles = ["data/surah-002.json"];
const pageSize = 10;
const bookmarkStorageKey = "quraanly.reader.bookmarks.v1";

const surahSelect = document.getElementById("surahSelect");
const chapterPageSelect = document.getElementById("chapterPageSelect");
const versesViewport = document.getElementById("versesViewport");
const versesEl = document.getElementById("verses");
const pageInfoEl = document.getElementById("pageInfo");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");
const prevPageSideBtn = document.getElementById("prevPageSideBtn");
const nextPageSideBtn = document.getElementById("nextPageSideBtn");
const bookmarkPageBtn = document.getElementById("bookmarkPageBtn");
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
let touchStartX = 0;
let touchStartY = 0;
let bookmarks = [];

function getCurrentRange(totalAyat, safePage) {
  const start = (safePage - 1) * pageSize;
  const end = Math.min(start + pageSize, totalAyat);
  return { start, end };
}

async function getJson(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status}`);
  }
  return response.json();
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
    option.value = String(entry.chapter.id);
    option.textContent = `${entry.chapter.id}. ${entry.chapter.nameSimple} (${entry.chapter.nameArabic})`;
    surahSelect.append(option);
  });
}

function populateChapterPages() {
  chapterPageSelect.innerHTML = "";
  if (!currentSurah) {
    return;
  }

  const totalPages = Math.max(1, Math.ceil(currentSurah.verses.length / pageSize));
  for (let page = 1; page <= totalPages; page += 1) {
    const option = document.createElement("option");
    option.value = String(page);
    option.textContent = `Page ${page}`;
    chapterPageSelect.append(option);
  }

  chapterPageSelect.value = String(currentPage);
}

function createVerseCard(verse) {
  const card = document.createElement("article");
  card.className = "verse";
  card.innerHTML = `
    <p class="verse-number">${currentSurah.chapter.id}:${verse.ayah}</p>
    <p class="arabic">${verse.arabic}</p>
    <p class="english">${verse.english}</p>
  `;
  return card;
}

function renderHomeSummary(totalAyat) {
  if (!currentSurah) {
    homeSummary.textContent = "No surah loaded.";
    return;
  }
  homeSummary.textContent = `${currentSurah.chapter.id}. ${currentSurah.chapter.nameSimple} (${currentSurah.chapter.nameArabic}) • Total Ayat: ${totalAyat}`;
}

function loadBookmarks() {
  try {
    const raw = localStorage.getItem(bookmarkStorageKey);
    bookmarks = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(bookmarks)) {
      bookmarks = [];
    }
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
      <p class="verse-number">${bookmark.surahId}. ${bookmark.surahName} • Page ${bookmark.page}</p>
      <p class="english">Ayat ${bookmark.startAyah}-${bookmark.endAyah} of ${bookmark.totalAyat}</p>
    `;

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "bookmark-link";
    openBtn.textContent = "Open";
    openBtn.addEventListener("click", () => {
      surahSelect.value = String(bookmark.surahId);
      onSurahChange();
      chapterPageSelect.value = String(bookmark.page);
      onChapterPageChange();
      showFeature("read");
    });

    item.append(openBtn);
    bookmarkItems.append(item);
  });
}

function addCurrentPageBookmark() {
  if (!currentSurah) {
    return;
  }
  const totalAyat = currentSurah.verses.length;
  const { start, end } = getCurrentRange(totalAyat, currentPage);
  const bookmark = {
    surahId: currentSurah.chapter.id,
    surahName: currentSurah.chapter.nameSimple,
    page: currentPage,
    startAyah: start + 1,
    endAyah: end,
    totalAyat
  };

  const alreadyExists = bookmarks.some(
    (item) => item.surahId === bookmark.surahId && item.page === bookmark.page
  );
  if (!alreadyExists) {
    bookmarks.unshift(bookmark);
    saveBookmarks();
    renderBookmarks();
  }
}

function renderCurrentPage() {
  if (!currentSurah) {
    versesEl.innerHTML = "<p>No surah loaded.</p>";
    pageInfoEl.textContent = "";
    homeSummary.textContent = "No surah loaded.";
    return;
  }

  const totalAyat = currentSurah.verses.length;
  const totalPages = Math.max(1, Math.ceil(totalAyat / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  currentPage = safePage;

  const { start, end } = getCurrentRange(totalAyat, safePage);
  const visibleAyat = currentSurah.verses.slice(start, end);

  versesEl.innerHTML = "";
  visibleAyat.forEach((verse) => {
    versesEl.append(createVerseCard(verse));
  });

  chapterPageSelect.value = String(safePage);
  prevPageBtn.disabled = safePage === 1;
  nextPageBtn.disabled = safePage === totalPages;
  if (prevPageSideBtn) {
    prevPageSideBtn.disabled = safePage === 1;
  }
  if (nextPageSideBtn) {
    nextPageSideBtn.disabled = safePage === totalPages;
  }
  pageInfoEl.textContent = `Page ${safePage} of ${totalPages} | Ayat ${start + 1}-${end} | Total Ayat ${totalAyat}`;
  renderHomeSummary(totalAyat);
}

function onSurahChange() {
  const surahId = Number(surahSelect.value);
  currentSurah = surahs.find((entry) => entry.chapter.id === surahId) || null;
  currentPage = 1;
  populateChapterPages();
  renderCurrentPage();
}

function onChapterPageChange() {
  currentPage = Number(chapterPageSelect.value) || 1;
  renderCurrentPage();
}

function goToPreviousPage() {
  currentPage -= 1;
  renderCurrentPage();
}

function goToNextPage() {
  currentPage += 1;
  renderCurrentPage();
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
  window.open(`https://quran.com/${currentSurah.chapter.id}`, "_blank", "noopener");
}

async function init() {
  const loaded = await Promise.all(
    surahFiles.map(async (path) => {
      const payload = await getJson(path);
      return {
        chapter: {
          id: Number(payload.chapter.id),
          nameSimple: payload.chapter.nameSimple,
          nameArabic: payload.chapter.nameArabic
        },
        verses: Array.isArray(payload.verses) ? payload.verses : []
      };
    })
  );

  surahs = loaded.filter((entry) => entry.chapter.id && entry.verses.length);
  if (!surahs.length) {
    throw new Error("No surah data available.");
  }

  loadBookmarks();
  populateSurahSelect();
  currentSurah = surahs[0];
  currentPage = 1;
  populateChapterPages();
  renderCurrentPage();
  renderBookmarks();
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
surahSelect.addEventListener("change", onSurahChange);
chapterPageSelect.addEventListener("change", onChapterPageChange);
prevPageBtn.addEventListener("click", goToPreviousPage);
nextPageBtn.addEventListener("click", goToNextPage);
bookmarkPageBtn.addEventListener("click", addCurrentPageBookmark);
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
