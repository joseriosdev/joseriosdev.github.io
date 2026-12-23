// The challenges site keeps its opener, so its link back to the CV can close that tab when the CV is still open.
const CHALLENGES_URL = 'https://josechallenges.netlify.app';

export const createTextElmt = (tagName, text, className = '') =>
{
    const elmt = document.createElement(tagName);
    elmt.textContent = text;
    if (className) elmt.className = className;
    return elmt;
};

export const formatDates = (startDate, endDate) => [startDate, endDate].filter(Boolean).join(' - ');

export const formatLocation = location => [location.city, location.country_code].filter(Boolean).join(', ');

export const buildMapsUrl = place => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

// Project links skip noreferrer because the challenges site reads the referrer to show its tutorial.
export const createProjectLinkElmt = (proj, title = '') =>
{
    const linkElmt = Object.assign(document.createElement('a'), {
        textContent: proj.name,
        href: proj.url,
        target: '_blank',
        rel: proj.url.startsWith(CHALLENGES_URL) ? 'opener' : 'noopener'
    });
    if (title) linkElmt.title = title;
    return linkElmt;
};
