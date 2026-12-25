import KEYS from '../constantKeys.js';
import ApiCalls from '../apiCalls.js';
import GreetingBubble from '../greetingBubble.js';
import { createTextElmt, formatDates, formatLocation, buildMapsUrl, createProjectLinkElmt } from '../resumeHelpers.js';

const sheet = new CSSStyleSheet();
sheet.replaceSync(`
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  main {
    max-width: var(--paper-w);
    min-height: var(--paper-h);
    margin: 0 auto;
    padding: var(--paper-padding);
    background-color: white;
    font-size: var(--font-main-size);
    font-family: var(--font-main);
    letter-spacing: .5px;
  }

  #main-header {
    margin-bottom: var(--standard-margin);
    text-align: center;
  }

  section { margin-bottom: var(--standard-margin); }
  article { margin: 0 0 var(--standard-margin) var(--standard-margin); }

  h1 {
    font-family: var(--font-title);
    font-size: calc(var(--font-main-size) * 2);
  }

  h2 {
    margin-bottom: calc(var(--standard-margin) * .3);
    border-bottom: 1px solid gray;
    font-family: var(--font-title);
    font-size: calc(var(--font-main-size) - 2pt);
    font-weight: 500;
    letter-spacing: 1pt;
  }

  h2 span { font-size: calc(var(--font-main-size) + 2pt); }
  h3 { font-size: calc(var(--font-main-size) + 1pt); }
  h4 { font-weight: 400; }
  ul { margin-left: calc(var(--standard-margin) * 2); }
  li { text-indent: calc(var(--standard-margin) * -.5); }
  a { color: black; }

  .flex-btwn {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .inline { display: inline; }

  @media print {
    /* 1mm under the sheet keeps rounding from spilling into a blank second page. */
    main { min-height: calc(var(--paper-h) - 1mm); }

    a { text-decoration: none; }
  }
`);

// Only the first sentence goes on the sheet: the full summary pushes the Spanish version to a second page.
// The 40-character minimum skips abbreviations at the start, such as "Sr." or "Ing.".
const FIRST_SENTENCE = /^.{40,}?[.!?](?=\s|$)/s;

class SimpleResume extends HTMLElement
{
    constructor()
    {
        super();
        this.attachShadow({ mode: 'open' });
        this.shadowRoot.adoptedStyleSheets = [sheet];
        this.isSpanish = false;
        // Set by main.js for a CV imported in memory; otherwise the data comes from ./data/.
        this.resumeData = null;
        this.shadowRoot.innerHTML = `
          <link rel="stylesheet" href="https://maxcdn.bootstrapcdn.com/font-awesome/4.7.0/css/font-awesome.min.css">
          <main>
            <section id="main-header">
              <div id="name"></div>

              <p id="title"></p>
              <p id="contact"></p>
            </section>

            <section id="summary"></section>
            <section id="experience"></section>
            <section id="projects"></section>
            <section id="skills"></section>
            <section id="education"></section>
            <section id="languages"></section>
          </main>
        `;
    }

    async connectedCallback()
    {
        this.isSpanish = this.getAttribute('resume-lang') === KEYS.LANG_SPANISH;

        try
        {
            const data = this.resumeData || await ApiCalls.getResumeData(this.isSpanish);
            this.render(data);
        }
        catch (error)
        {
            alert(`Failed loading resume data. Error: ${error}`);
        }
    }

    render(data)
    {
        this.renderHeader(data.basics);
        this.renderSummary(data.basics.summary);
        this.renderExperience(data.work);
        this.renderProjects(data.projects);
        this.renderSkills(data.skills);
        this.renderEducation(data.education);
        this.renderLanguages(data.basics.spoken_languages);
    }

    async renderHeader(basics)
    {
        const nameElmt = this.shadowRoot.getElementById('name');
        const nameHeadingElmt = createTextElmt('h1', basics.name);
        const contactElmt = this.shadowRoot.getElementById('contact');
        const location = formatLocation(basics.location);
        const createLinkElmt = (text, href, title) => Object.assign(document.createElement('a'), {
            textContent: text,
            href,
            title,
            target: '_blank',
            rel: 'noopener noreferrer'
        });
        const contactParts = [
            location && createLinkElmt(location, buildMapsUrl(location),
                this.isSpanish ? `Abrir ${location} en Google Maps` : `Open ${location} in Google Maps`),
            basics.email && createLinkElmt(basics.email, `mailto:${basics.email}`,
                this.isSpanish ? `Enviar email a ${basics.name}` : `Send email to ${basics.name}`),
            basics.profiles.linkedin && createLinkElmt(basics.profiles.linkedin.replace(/^https?:\/\/(www\.)?/, ''), basics.profiles.linkedin,
                this.isSpanish ? `Abrir LinkedIn de ${basics.name}` : `Open ${basics.name}'s LinkedIn`),
            basics.profiles.github && createLinkElmt(basics.profiles.github.replace(/^https?:\/\//, ''), basics.profiles.github,
                this.isSpanish ? `Abrir GitHub de ${basics.name}` : `Open ${basics.name}'s GitHub`)
        ].filter(Boolean);

        nameElmt.append(nameHeadingElmt);
        this.shadowRoot.getElementById('title').textContent = basics.title;
        contactParts.forEach((part, index) => contactElmt.append(index === 0 ? '' : ' | ', part));

        // The greeting bubble and its avatar belong to the site owner, not to an imported CV.
        if (this.resumeData) return;

        const bubbleElmt = await GreetingBubble.create(this.isSpanish);
        nameHeadingElmt.replaceWith(bubbleElmt);
        bubbleElmt.append(nameHeadingElmt);
    }

    renderSummary(summary)
    {
        const sectionElmt = this.shadowRoot.getElementById('summary');
        const articleElmt = document.createElement('article');
        if (!summary) return;
        sectionElmt.innerHTML = this.isSpanish ? '<h2><span>R</span>ESUMEN</h2>' : '<h2><span>S</span>UMMARY</h2>';

        articleElmt.append(createTextElmt('p', summary.match(FIRST_SENTENCE)?.[0] ?? summary));
        sectionElmt.append(articleElmt);
    }

    renderExperience(jobs)
    {
        const sectionElmt = this.shadowRoot.getElementById('experience');
        if (!jobs.length) return;
        sectionElmt.innerHTML = this.isSpanish
            ? '<h2 title="5+ años"><span>E</span>XPERIENCIA</h2>'
            : '<h2 title="5+ years"><span>E</span>XPERIENCE</h2>';

        jobs.forEach(job =>
        {
            const articleElmt = document.createElement('article');
            const headerElmt = document.createElement('header');
            const positionRowElmt = document.createElement('div');
            const companyRowElmt = document.createElement('div');
            const companyElmt = document.createElement('h4');
            const locationElmt = document.createElement('p');
            const highlightsElmt = document.createElement('ul');

            positionRowElmt.classList.add('flex-btwn');
            positionRowElmt.append(
                createTextElmt('h3', job.position),
                createTextElmt('p', formatDates(job.start_date, job.end_date))
            );

            companyRowElmt.classList.add('flex-btwn');
            companyElmt.append(createTextElmt('em', job.company));
            locationElmt.append(createTextElmt('em', job.location));
            companyRowElmt.append(companyElmt, locationElmt);

            headerElmt.append(positionRowElmt, companyRowElmt);
            highlightsElmt.append(...job.highlights.map(highlight => createTextElmt('li', highlight)));
            articleElmt.append(headerElmt, highlightsElmt);
            sectionElmt.append(articleElmt);
        });
    }

    renderProjects(projects)
    {
        const sectionElmt = this.shadowRoot.getElementById('projects');
        if (!projects.length) return;
        sectionElmt.innerHTML = this.isSpanish ? '<h2><span>P</span>ROYECTOS</h2>' : '<h2><span>P</span>ROJECTS</h2>';

        projects.forEach(proj =>
        {
            const articleElmt = document.createElement('article');
            const headerElmt = document.createElement('header');
            const titleElmt = document.createElement('div');
            const projNameElmt = document.createElement('h3');
            const datesElmt = document.createElement('div');
            const highlightsElmt = document.createElement('ul');

            headerElmt.classList.add('flex-btwn');
            projNameElmt.classList.add('inline');
            projNameElmt.append(proj.url
                ? createProjectLinkElmt(proj, this.isSpanish ? `Ir a ${proj.name}` : `Go to ${proj.name}`)
                : proj.name);
            titleElmt.append(projNameElmt);
            if (proj.tech_stack.length) titleElmt.append(' | ', createTextElmt('em', proj.tech_stack.join(', ')));
            datesElmt.append(createTextElmt('p', formatDates(proj.start_date, proj.end_date)));
            headerElmt.append(titleElmt, datesElmt);

            highlightsElmt.append(...proj.highlights.map(highlight => createTextElmt('li', highlight)));
            articleElmt.append(headerElmt, highlightsElmt);
            sectionElmt.append(articleElmt);
        });
    }

    renderSkills(skills)
    {
        const sectionElmt = this.shadowRoot.getElementById('skills');
        const articleElmt = document.createElement('article');
        if (!skills.length) return;
        sectionElmt.innerHTML = this.isSpanish
            ? '<h2 title="Desarrollador FullStack"><span>H</span>ABILIDADES <span>T</span>ÉCNICAS</h2>'
            : '<h2 title="FullStack Dev"><span>T</span>ECHNICAL <span>S</span>KILLS</h2>';

        skills.forEach(skill =>
        {
            const skillElmt = document.createElement('p');
            skillElmt.append(createTextElmt('strong', `${skill.category}: `), skill.keywords.join(', '));
            articleElmt.append(skillElmt);
        });

        sectionElmt.append(articleElmt);
    }

    renderEducation(education)
    {
        const sectionElmt = this.shadowRoot.getElementById('education');
        const ofWord = this.isSpanish ? 'de' : 'of';
        if (!education.length) return;
        sectionElmt.innerHTML = this.isSpanish ? '<h2><span>E</span>DUCACIÓN</h2>' : '<h2><span>E</span>DUCATION</h2>';

        education.forEach(study =>
        {
            const articleElmt = document.createElement('article');
            const headerElmt = document.createElement('header');
            const footerElmt = document.createElement('footer');
            const degreeElmt = document.createElement('h4');
            const datesElmt = document.createElement('p');

            headerElmt.classList.add('flex-btwn');
            headerElmt.append(createTextElmt('h3', study.institution), createTextElmt('p', study.location));

            footerElmt.classList.add('flex-btwn');
            degreeElmt.append(createTextElmt('em', [study.type, study.title].filter(Boolean).join(` ${ofWord} `)));
            datesElmt.append(createTextElmt('em', formatDates(study.start_date, study.end_date)));
            footerElmt.append(degreeElmt, datesElmt);

            articleElmt.append(headerElmt, footerElmt);
            sectionElmt.append(articleElmt);
        });
    }

    renderLanguages(languages)
    {
        const sectionElmt = this.shadowRoot.getElementById('languages');
        const articleElmt = document.createElement('article');
        if (!languages.length) return;
        sectionElmt.innerHTML = this.isSpanish ? '<h2><span>I</span>DIOMAS</h2>' : '<h2><span>L</span>ANGUAGES</h2>';

        articleElmt.append(createTextElmt('p', languages
            .map(spoken => spoken.level ? `${spoken.language} (${spoken.level})` : spoken.language)
            .join(', ')));
        sectionElmt.append(articleElmt);
    }
}

customElements.define('simple-resume', SimpleResume);
