import KEYS from './constantKeys.js';

const ORIGINAL_TITLE = document.title;
// A CV imported through importCv() lives only in memory: { resumes: { en, es }, photoUrl }. A reload drops it.
let importedCv = null;

window.addEventListener('popstate', router);
document.addEventListener('DOMContentLoaded', router);

function router()
{
    const params = new URLSearchParams(window.location.search);
    const langParam = (params.get(KEYS.URL_LANG) || '').toLowerCase();
    const viewParam = (params.get(KEYS.URL_VIEW) || '').toLowerCase();
    const lang = langParam === KEYS.LANG_SPANISH ? KEYS.LANG_SPANISH : KEYS.LANG_DEFAULT;
    const view = viewParam === KEYS.VIEW_PRETTY ? KEYS.VIEW_PRETTY : KEYS.VIEW_ATS;
    // Every load opens in the classic (orange) theme; the color button only changes it for this visit.
    const theme = KEYS.THEME_DEFAULT;
    const bodyElmt = document.querySelector('body');
    const resumeElmt = document.createElement(view === KEYS.VIEW_PRETTY ? 'pretty-resume' : 'simple-resume');
    const menuBtnElmt = document.createElement('fab-menu');
    const dailyVerseElmt = document.createElement('daily-verse');
    const gameElmt = document.createElement('matching-game');
    const importerElmt = document.createElement('cv-importer');

    document.querySelectorAll('simple-resume, pretty-resume, fab-menu, daily-verse, matching-game, cv-importer').forEach(elmt => elmt.remove());
    document.documentElement.lang = lang;
    resumeElmt.setAttribute('resume-lang', lang);
    resumeElmt.setAttribute('theme', theme);
    menuBtnElmt.setAttribute('menu-lang', lang);
    menuBtnElmt.setAttribute('menu-view', view);
    menuBtnElmt.setMenuView(view);
    menuBtnElmt.setMenuLanguage(lang);
    menuBtnElmt.addEventListener(KEYS.EVENT_THEME_CHANGE, event => resumeElmt.setAttribute('theme', event.detail.theme));
    menuBtnElmt.addEventListener(KEYS.EVENT_DAILY_VERSE_OPEN, () => dailyVerseElmt.open());
    menuBtnElmt.addEventListener(KEYS.EVENT_GAME_OPEN, () => gameElmt.open());
    resumeElmt.addEventListener(KEYS.EVENT_BUBBLE_COMPLETE, () => menuBtnElmt.completeSecretStep(KEYS.SECRET_MESSAGES_SEEN));
    dailyVerseElmt.setAttribute('verse-lang', lang);
    gameElmt.setAttribute('game-lang', lang);
    importerElmt.setAttribute('importer-lang', lang);
    importerElmt.addEventListener(KEYS.EVENT_CV_IMPORTED, event => showImportedCv(event.detail));
    document.title = ORIGINAL_TITLE;

    if (importedCv)
    {
        const basics = importedCv.resumes[lang].basics;
        resumeElmt.resumeData = importedCv.resumes[lang];
        if (importedCv.photoUrl) resumeElmt.setAttribute('photo', importedCv.photoUrl);
        menuBtnElmt.setAttribute('in-memory-data', '');
        // The print dialog names the PDF after the page title.
        document.title = [basics.name, basics.title].filter(Boolean).join(' | ');
    }

    // Secret entry point: only reachable from the developer tools console.
    window.importCv = () => importerElmt.open();
    localStorage.setItem(KEYS.CURRENT_LANG, lang);
    localStorage.setItem(KEYS.CURRENT_THEME, theme);
    bodyElmt.append(resumeElmt, menuBtnElmt, dailyVerseElmt, gameElmt, importerElmt);
}

function showImportedCv(cv)
{
    if (importedCv?.photoUrl) URL.revokeObjectURL(importedCv.photoUrl);
    importedCv = cv;
    router();
}
