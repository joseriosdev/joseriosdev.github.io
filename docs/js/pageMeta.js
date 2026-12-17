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

export default class PageMeta
{
    // Search engines run the router, so the Spanish URL gets its own title, description, and canonical.
    static apply(lang)
    {
        const texts = TEXTS[lang] || TEXTS[KEYS.LANG_DEFAULT];
        document.title = texts.title;
        document.querySelector('meta[name="description"]').setAttribute('content', texts.description);
        document.querySelector('link[rel="canonical"]').setAttribute('href', PageMeta.canonicalUrl(lang));
    }

    // The pretty view repeats the ATS content, so every view points to the ATS URL of its language.
    static canonicalUrl(lang)
    {
        const url = new URL(SITE_URL);
        if (lang === KEYS.LANG_SPANISH) url.searchParams.set(KEYS.URL_LANG, KEYS.LANG_SPANISH);
        return url.href;
    }
}
