# Quraanly (Starter)

Simple Quran web starter using **HTML + CSS + JS** with a light theme.

## Structure

- `index.html` - multi-screen UI (Home, Read, Search)
- `styles.css` - light theme styling and cards
- `app.js` - configuration loading, surah/ayah rendering, search
- `config/quran-download.config.json` - source/API configuration

## Features

- **Home screen**: shows a small random ayah card (Arabic + English) from loaded surah.
- **Read screen**: select Surah, select English translation, load verses, then select Ayah.
- **Search screen**: search Arabic/English text within currently loaded surah.
- **Bookmark + Share**: bookmark ayat to local storage and share/copy ayah text and link.
- **Responsive UI**: optimized layout for mobile, tablet, and desktop.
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
