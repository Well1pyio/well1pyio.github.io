# Quraanly (Starter)

Simple Quran web starter using **HTML + CSS + JS** with a light theme.

## Structure

- `index.html` - public home page
- `quran-reader.html` - Quran reader app (Home, Read, Search)
- `about-quraanly.html`, `tafsir.html`, `memorization-program.html`, `courses.html`, `blog.html`, `donations.html`, `contact-us.html` - content pages
- `styles.css` - light theme styling and cards
- `app.js` - local configuration loading, surah/ayah rendering, search
- `config/quran-download.config.json` - local reader configuration
- `data/` - local surah JSON files

## Features

- **Quran Reader page** includes:
  - Home screen with random ayah card
  - Read screen with easy Surah + Ayah selection
  - Search screen for loaded surah ayat
- **Bookmark + Share**: bookmark ayat to local storage and share/copy ayah text and link.
- **Responsive UI**: optimized layout for mobile, tablet, and desktop.
- **Device-friendly menu**: 3-line (hamburger) menu toggle across all pages.
- **Local-only flow**: surah data is read from local JSON files (no remote surah/translation loading).
- No JSON download button in UI.

## Run

Because this project loads JSON config using `fetch`, run it with a local server:

```powershell
python -m http.server 8080
```

Then open:

`http://localhost:8080`

## Publish on GitHub Pages (organization repository)

1. Create/push repository to your organization (for example: `ORG/quraanly`).
2. In GitHub repository settings:
   - Open **Settings > Pages**
   - Source: **Deploy from a branch**
   - Branch: **main** and folder **/(root)**
3. Save and wait for deployment.
4. Your site URL will be:
   - `https://ORG.github.io/quraanly/`

## Verified source websites

- Quran.com / Quran Foundation: https://quran.com
- Quran Foundation API docs: https://api-docs.quran.foundation/docs/content_apis_versioned/4.0.0/content-apis/
- AlQuran Cloud API: https://alquran.cloud/api
- QuranEnc: https://quranenc.com/en/home
- Tanzil downloads: https://tanzil.net/docs/download
