const surahFiles = ["data/surah-002.json"];
const pageSize = 10;

const statusEl = document.getElementById("status");
const surahSelect = document.getElementById("surahSelect");
const chapterPageSelect = document.getElementById("chapterPageSelect");
const versesViewport = document.getElementById("versesViewport");
const versesEl = document.getElementById("verses");
const pageInfoEl = document.getElementById("pageInfo");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");
const prevPageSideBtn = document.getElementById("prevPageSideBtn");
const nextPageSideBtn = document.getElementById("nextPageSideBtn");

let surahs = [];
let currentSurah = null;
let currentPage = 1;
let touchStartX = 0;
let touchStartY = 0;

function setStatus(message) {
  if (!statusEl) {
    return;
  }
  statusEl.textContent = message;
}

async function getJson(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load ${path}: ${response.status}`);
  }
  return response.json();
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

function renderCurrentPage() {
  if (!currentSurah) {
    versesEl.innerHTML = "<p>No surah loaded.</p>";
    pageInfoEl.textContent = "";
    return;
  }

  const totalAyat = currentSurah.verses.length;
  const totalPages = Math.max(1, Math.ceil(totalAyat / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  currentPage = safePage;

  const start = (safePage - 1) * pageSize;
  const end = Math.min(start + pageSize, totalAyat);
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

async function init() {
  try {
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

    populateSurahSelect();
    currentSurah = surahs[0];
    currentPage = 1;
    populateChapterPages();
    renderCurrentPage();
  } catch (error) {
    setStatus(`Reader startup error: ${error.message}`);
  }
}

surahSelect.addEventListener("change", onSurahChange);
chapterPageSelect.addEventListener("change", onChapterPageChange);
prevPageBtn.addEventListener("click", goToPreviousPage);
nextPageBtn.addEventListener("click", goToNextPage);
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

init();
