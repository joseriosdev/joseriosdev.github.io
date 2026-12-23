import KEYS from './constantKeys.js';

const SITE_URL = 'https://joseriosdev.github.io/';
const TEXTS = Object.freeze({
    [KEYS.LANG_DEFAULT]: Object.freeze({
        title: 'Jose Rios | Staff Engineer · Salesforce & .NET',
        description: 'Jose Rios, Staff Engineer in Barranquilla, Colombia, with 5+ years building Salesforce and .NET solutions, ERP plugins, and frontends in TypeScript, React, Angular, and Vue. יֵשׁוּעַ'
    }),
    [KEYS.LANG_SPANISH]: Object.freeze({
        title: 'Jose Rios | Staff Engineer · Salesforce y .NET',
        description: 'Jose Rios, Staff Engineer en Barranquilla, Colombia, con más de 5 años creando soluciones en Salesforce y .NET, plugins para ERP y frontends con TypeScript, React, Angular y Vue. יֵשׁוּעַ'
    })
});
const OWNER_NAME = 'Jose Rios';
const PDF_LANG_SUFFIX = Object.freeze({
    [KEYS.LANG_DEFAULT]: 'ENG',
    [KEYS.LANG_SPANISH]: 'ESP'
});

let pdfFileName = '';
let screenTitle = '';

// Browsers name the saved PDF after the page title, so the title changes only while the print dialog is open.
// Listening here covers the menu button and Ctrl+P alike.
window.addEventListener('beforeprint', () =>
{
    if (document.title === pdfFileName) return;
    screenTitle = document.title;
    document.title = pdfFileName;
});
window.addEventListener('afterprint', () =>
{
    document.title = screenTitle;
});

export default class PageMeta
{
    // Search engines run the router, so the Spanish URL gets its own title, description, and canonical.
    static apply(lang)
    {
        const texts = TEXTS[lang] || TEXTS[KEYS.LANG_DEFAULT];
        document.title = texts.title;
        PageMeta.setPdfName(OWNER_NAME, lang);
        document.querySelector('meta[name="description"]').setAttribute('content', texts.description);
        document.querySelector('link[rel="canonical"]').setAttribute('href', PageMeta.canonicalUrl(lang));
    }

    // "Jose Rios" in English becomes "JoseRios_CV_ENG", the name the print dialog suggests for the PDF.
    static setPdfName(name, lang)
    {
        const compactName = (name || '').replace(/\s+/g, '') || 'Resume';
        const suffix = PDF_LANG_SUFFIX[lang] || PDF_LANG_SUFFIX[KEYS.LANG_DEFAULT];
        pdfFileName = `${compactName}_CV_${suffix}`;
    }

    // The pretty view repeats the ATS content, so every view points to the ATS URL of its language.
    static canonicalUrl(lang)
    {
        const url = new URL(SITE_URL);
        if (lang === KEYS.LANG_SPANISH) url.searchParams.set(KEYS.URL_LANG, KEYS.LANG_SPANISH);
        return url.href;
    }
}
