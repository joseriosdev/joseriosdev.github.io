import KEYS from '../constantKeys.js';

const MAX_TEXT_FILE_BYTES = 1024 * 1024;
const TEXT_EXTENSIONS = Object.freeze(['txt', 'md']);
const PDF_EXTENSION = 'pdf';
const COPIED_FEEDBACK_MS = 2000;

const SCHEMA_EXAMPLE = `{
  "lang": "en",
  "basics": {
    "name": "Full name",
    "title": "Current or target job title",
    "email": "name@example.com",
    "phone": "",
    "summary": "Professional summary, 3 to 4 sentences",
    "location": { "city": "City", "country_code": "ISO 3166-1 alpha-2 code, e.g. CO" },
    "profiles": {
      "github": "https://github.com/user or empty string",
      "linkedin": "https://www.linkedin.com/in/user or empty string"
    },
    "spoken_languages": [
      { "language": "English", "level": "Proficient", "proficiency": 85, "flag": "🇬🇧" }
    ]
  },
  "skills": [
    { "category": "Languages", "keywords": ["C#", "JavaScript"] }
  ],
  "work": [
    {
      "company": "Company",
      "position": "Position",
      "location": "City or Remote",
      "start_date": "Nov. 2021",
      "end_date": "Present",
      "summary": "One or two sentences about the role",
      "highlights": ["Achievement that starts with a strong verb"]
    }
  ],
  "projects": [
    {
      "name": "Project name",
      "description": "One sentence",
      "url": "https://... or empty string",
      "start_date": "March 2021",
      "end_date": "Present",
      "summary": "One or two sentences",
      "highlights": ["What was built or achieved"],
      "tech_stack": ["React", "TypeScript"]
    }
  ],
  "education": [
    {
      "institution": "School or university",
      "title": "Field of study",
      "type": "Bachelor's Degree, Bootcamp, Certificate...",
      "location": "City or Remote",
      "start_date": "2016",
      "end_date": "2020",
      "summary": "One sentence"
    }
  ]
}`;

const buildPrompt = (cvText, isPdf) => `You are an expert resume writer and English-Spanish translator.

Convert the CV ${isPdf ? 'in the attached PDF file' : 'between the triple quotes at the end'} into JSON for a one-page, ATS-friendly resume.

Return ONE JSON object with exactly two keys:
- "en": the resume in English.
- "es": the same resume in Spanish.

Each of them must follow this schema exactly (same keys, same order):

${SCHEMA_EXAMPLE}

Rules:
1. Use only information found in the CV. Never invent companies, dates, numbers, links or skills.
2. Keep every key. When a value is missing use "" for text and [] for lists.
3. "en" and "es" must have the same keys, the same order and the same array lengths. "lang" is "en" in "en" and "es" in "es".
4. Translate only the human text. Keep people, company, institution and project names, emails, URLs and technical terms (programming languages, frameworks, tools, methodologies such as "REST APIs" or "Full Stack") unchanged in both versions.
5. Dates are short display strings: "Nov. 2021", "March 2021", "2020" or "Present". In Spanish translate the month names and use "Presente".
6. Order work, projects and education from the most recent to the oldest.
7. The resume must fit on one A4 page: summary of 60 words or less, at most 4 jobs, at most 5 highlights per job, at most 2 projects with at most 4 highlights each, at most 5 skill categories. Keep the most recent and relevant entries, and keep each highlight to one line that starts with a strong verb.
8. spoken_languages: "level" is a word such as Native, Proficient, Conversational or Basic (translated in "es"), "proficiency" is a number from 0 to 100 (Native = 100), and "flag" is the country flag emoji of the language.
9. profiles: full https URLs, or "" when the CV has none.
10. Reply with the JSON only, inside a single \`\`\`json code block, with no comments and no extra text.
${isPdf ? '' : `
CV:
"""
${cvText}
"""
`}`;

const asText = value =>
{
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number') return String(value);
    return '';
};
const asList = value => Array.isArray(value) ? value : [];
const asTextList = value => asList(value).map(asText).filter(Boolean);
const asPercent = value =>
{
    const number = typeof value === 'number' ? value : Number.parseFloat(value);
    return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : null;
};
const asObject = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};

const normalizeResume = (raw, lang) =>
{
    const resume = asObject(raw);
    const basics = asObject(resume.basics);
    const location = asObject(basics.location);
    const profiles = asObject(basics.profiles);

    return {
        lang,
        basics: {
            name: asText(basics.name),
            title: asText(basics.title),
            email: asText(basics.email),
            phone: asText(basics.phone),
            summary: asText(basics.summary),
            location: { city: asText(location.city), country_code: asText(location.country_code).toUpperCase() },
            profiles: { github: asText(profiles.github), linkedin: asText(profiles.linkedin) },
            spoken_languages: asList(basics.spoken_languages).map(asObject).map(spoken => ({
                language: asText(spoken.language),
                level: asText(spoken.level),
                proficiency: asPercent(spoken.proficiency),
                flag: asText(spoken.flag)
            })).filter(spoken => spoken.language)
        },
        skills: asList(resume.skills).map(asObject).map(skill => ({
            category: asText(skill.category),
            keywords: asTextList(skill.keywords)
        })).filter(skill => skill.category || skill.keywords.length),
        work: asList(resume.work).map(asObject).map(job => ({
            company: asText(job.company),
            position: asText(job.position),
            location: asText(job.location),
            start_date: asText(job.start_date),
            end_date: asText(job.end_date),
            summary: asText(job.summary),
            highlights: asTextList(job.highlights)
        })),
        projects: asList(resume.projects).map(asObject).map(proj => ({
            name: asText(proj.name),
            description: asText(proj.description),
            url: /^https?:\/\//i.test(asText(proj.url)) ? asText(proj.url) : '',
            start_date: asText(proj.start_date),
            end_date: asText(proj.end_date),
            summary: asText(proj.summary),
            highlights: asTextList(proj.highlights),
            tech_stack: asTextList(proj.tech_stack)
        })),
        education: asList(resume.education).map(asObject).map(study => ({
            institution: asText(study.institution),
            title: asText(study.title),
            type: asText(study.type),
            location: asText(study.location),
            start_date: asText(study.start_date),
            end_date: asText(study.end_date),
            summary: asText(study.summary)
        }))
    };
};

const sheet = new CSSStyleSheet();
sheet.replaceSync(`
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  dialog {
    width: min(44rem, calc(100vw - 2rem));
    max-height: calc(100vh - 2rem);
    max-height: calc(100dvh - 2rem);
    margin: auto;
    padding: 2.25rem 2rem 2rem;
    background-color: #fffdf9;
    border: none;
    border-radius: .9rem;
    box-shadow: 0 20px 50px rgba(0, 0, 0, .45);
    font-family: var(--font-pretty);
    font-size: 10pt;
    line-height: 1.5;
    color: #1f1f1f;
    overflow-y: auto;
  }

  dialog::backdrop {
    background-color: rgba(10, 8, 20, .6);
    backdrop-filter: blur(3px);
  }

  .close-btn {
    position: absolute;
    top: .75rem;
    right: .75rem;
    width: 2.25rem;
    height: 2.25rem;
    background: none;
    border: none;
    border-radius: 50%;
    font-size: 16pt;
    color: #555;
    cursor: pointer;
  }

  .close-btn:hover { background-color: #f0ebe4; }

  .eyebrow {
    margin-bottom: .25rem;
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: #9a6f55;
  }

  h2 {
    margin-bottom: 1rem;
    font-size: 14pt;
  }

  h3 {
    margin: 1rem 0 .4rem;
    font-size: 10pt;
  }

  ol { padding-left: 1.25rem; }
  li + li { margin-top: .35rem; }
  code { font-size: 9pt; }

  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem;
    margin-bottom: 1rem;
  }

  .tab-btn,
  .secondary-btn {
    padding: .5rem 1rem;
    background-color: white;
    border: 1px solid #c9bfb5;
    border-radius: 2rem;
    font: inherit;
    font-size: 9pt;
    cursor: pointer;
  }

  .tab-btn[aria-selected="true"] {
    background-color: #3a2792;
    border-color: #3a2792;
    color: white;
  }

  .panel {
    padding: 1rem;
    background-color: white;
    border: 1px solid #e6ded6;
    border-radius: .6rem;
  }

  textarea {
    width: 100%;
    min-height: 12rem;
    padding: .75rem;
    border: 1px solid #c9bfb5;
    border-radius: .4rem;
    font-family: Consolas, 'Courier New', monospace;
    font-size: 9pt;
    resize: vertical;
  }

  label {
    display: block;
    margin-bottom: .35rem;
    font-weight: 600;
  }

  input[type="file"] {
    width: 100%;
    font: inherit;
    font-size: 9pt;
  }

  .field + .field { margin-top: 1rem; }

  .hint {
    margin-top: .4rem;
    font-size: 8.5pt;
    color: #666;
  }

  .warning {
    margin-bottom: .75rem;
    padding: .6rem .8rem;
    background-color: #fff4d6;
    border-left: 3px solid #e0a800;
    border-radius: .3rem;
  }

  .error {
    margin-top: .75rem;
    color: #b3261e;
  }

  .photo-preview {
    width: 4.5rem;
    height: 6rem;
    margin-top: .5rem;
    border-radius: 2.25rem;
    object-fit: cover;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: .5rem;
    margin-top: 1.25rem;
  }

  .primary-btn {
    padding: .6rem 1.3rem;
    background-color: #3a2792;
    border: none;
    border-radius: 2rem;
    font: inherit;
    font-size: 9pt;
    font-weight: 600;
    color: white;
    cursor: pointer;
  }

  .primary-btn:hover { background-color: #2c1d70; }

  .primary-btn:disabled {
    background-color: #a49cc9;
    cursor: not-allowed;
  }

  @media (max-width: 30rem) {
    dialog {
      width: 100%;
      max-width: none;
      margin: auto 0 0;
      padding: 2rem 1.25rem 1.5rem;
      border-radius: .9rem .9rem 0 0;
    }
  }

  [hidden] { display: none; }
`);

class CvImporter extends HTMLElement
{
    constructor()
    {
        super();
        this.attachShadow({ mode: 'open' });
        this.shadowRoot.adoptedStyleSheets = [sheet];
        this.isSpanish = false;
        this.activeTab = 'instructions';
        this.sourceFile = null;
        this.photoFile = null;
        this.photoPreviewUrl = '';
        this.copiedTimerId = null;
        this.shadowRoot.innerHTML = `
          <dialog id="importer-dialog" aria-labelledby="importer-title">
            <button class="close-btn" id="close-btn">&times;</button>
            <p class="eyebrow" id="step-label"></p>

            <section id="source-step">
              <h2 id="importer-title"></h2>
              <div class="tabs" role="tablist">
                <button class="tab-btn" role="tab" id="instructions-tab" data-tab="instructions"></button>
                <button class="tab-btn" role="tab" id="file-tab" data-tab="file"></button>
                <button class="tab-btn" role="tab" id="memo-tab" data-tab="memo"></button>
              </div>

              <div class="panel" id="instructions-panel" role="tabpanel">
                <ol id="instructions-list"></ol>
              </div>

              <div class="panel" id="file-panel" role="tabpanel" hidden>
                <label for="source-file" id="source-file-label"></label>
                <input type="file" id="source-file" accept=".pdf,.md,.txt,application/pdf,text/plain,text/markdown">
                <p class="hint" id="source-file-hint"></p>
              </div>

              <div class="panel" id="memo-panel" role="tabpanel" hidden>
                <label for="memo" id="memo-label"></label>
                <textarea id="memo"></textarea>
              </div>

              <p class="error" id="source-error" role="alert" hidden></p>
              <div class="actions">
                <button class="primary-btn" id="generate-btn"></button>
              </div>
            </section>

            <section id="prompt-step" hidden>
              <h2 id="prompt-title"></h2>
              <p class="warning" id="pdf-warning" hidden></p>
              <textarea id="prompt" readonly></textarea>
              <div class="actions">
                <button class="secondary-btn" id="prompt-back-btn"></button>
                <button class="secondary-btn" id="copy-btn"></button>
                <button class="primary-btn" id="prompt-next-btn"></button>
              </div>
            </section>

            <section id="result-step" hidden>
              <h2 id="result-title"></h2>
              <div class="field">
                <label for="result-json" id="result-json-label"></label>
                <textarea id="result-json" spellcheck="false"></textarea>
                <p class="hint" id="result-file-hint"></p>
                <input type="file" id="result-file" accept=".json,application/json">
              </div>
              <div class="field">
                <label for="photo-file" id="photo-label"></label>
                <input type="file" id="photo-file" accept="image/*">
                <img class="photo-preview" id="photo-preview" alt="" hidden>
              </div>
              <p class="error" id="result-error" role="alert" hidden></p>
              <div class="actions">
                <button class="secondary-btn" id="result-back-btn"></button>
                <button class="primary-btn" id="show-btn"></button>
              </div>
            </section>
          </dialog>
        `;
    }

    connectedCallback()
    {
        const dialogElmt = this.shadowRoot.getElementById('importer-dialog');
        this.isSpanish = this.getAttribute('importer-lang') === KEYS.LANG_SPANISH;

        this.renderLabels();
        this.shadowRoot.getElementById('close-btn').onclick = () => this.close();
        dialogElmt.onclick = event =>
        {
            if (event.target === dialogElmt) this.close();
        };
        this.shadowRoot.querySelectorAll('.tab-btn').forEach(tabElmt =>
        {
            tabElmt.onclick = () => this.selectTab(tabElmt.dataset.tab);
        });
        this.shadowRoot.getElementById('source-file').onchange = event => this.selectSourceFile(event.target.files[0]);
        this.shadowRoot.getElementById('generate-btn').onclick = () => this.generatePrompt();
        this.shadowRoot.getElementById('copy-btn').onclick = () => this.copyPrompt();
        this.shadowRoot.getElementById('prompt-back-btn').onclick = () => this.showStep('source');
        this.shadowRoot.getElementById('prompt-next-btn').onclick = () => this.showStep('result');
        this.shadowRoot.getElementById('result-file').onchange = event => this.loadResultFile(event.target.files[0]);
        this.shadowRoot.getElementById('photo-file').onchange = event => this.selectPhoto(event.target.files[0]);
        this.shadowRoot.getElementById('result-back-btn').onclick = () => this.showStep('prompt');
        this.shadowRoot.getElementById('show-btn').onclick = () => this.importResult();
        this.selectTab(this.activeTab);
        this.showStep('source');
    }

    disconnectedCallback()
    {
        clearTimeout(this.copiedTimerId);
        if (this.photoPreviewUrl) URL.revokeObjectURL(this.photoPreviewUrl);
    }

    pickLang(englishText, spanishText)
    {
        return this.isSpanish ? spanishText : englishText;
    }

    open()
    {
        this.shadowRoot.getElementById('importer-dialog').showModal();
    }

    close()
    {
        this.shadowRoot.getElementById('importer-dialog').close();
    }

    renderLabels()
    {
        const setText = (id, text) =>
        {
            this.shadowRoot.getElementById(id).textContent = text;
        };
        const steps = this.pickLang([
            'Give the CV: upload a .pdf, .md or .txt file, or paste the text in the memo.',
            'Click "Generate prompt", then "Copy prompt".',
            'Open any free chatbot (ChatGPT, Gemini, Claude...) and paste the prompt. If the CV is a PDF, attach the same PDF file to that message.',
            'Copy the JSON the chatbot answers with. It holds the English and the Spanish resume.',
            'Back here, click "Next", paste the JSON (or load it as a .json file), and add the profile picture if you have one.',
            'Click "Show resume". The data lives only in this tab: it survives the language and version buttons, and a page reload brings back the original resume.'
        ], [
            'Entrega el CV: sube un archivo .pdf, .md o .txt, o pega el texto en el memo.',
            'Haz clic en "Generar prompt" y luego en "Copiar prompt".',
            'Abre cualquier chatbot gratuito (ChatGPT, Gemini, Claude...) y pega el prompt. Si el CV es un PDF, adjunta el mismo archivo PDF en ese mensaje.',
            'Copia el JSON con el que responde el chatbot. Contiene el CV en inglés y en español.',
            'De vuelta aquí, haz clic en "Siguiente", pega el JSON (o cárgalo como archivo .json) y agrega la foto de perfil si la tienes.',
            'Haz clic en "Mostrar CV". Los datos viven solo en esta pestaña: sobreviven a los botones de idioma y versión, y al recargar la página vuelve el CV original.'
        ]);

        setText('importer-title', this.pickLang('Import a CV', 'Importar un CV'));
        setText('instructions-tab', this.pickLang('Instructions', 'Instrucciones'));
        setText('file-tab', this.pickLang('Upload file', 'Subir archivo'));
        setText('memo-tab', this.pickLang('Write text', 'Escribir texto'));
        this.shadowRoot.getElementById('instructions-list').replaceChildren(...steps.map(step =>
            Object.assign(document.createElement('li'), { textContent: step })));
        setText('source-file-label', this.pickLang('CV file (.pdf, .md or .txt)', 'Archivo del CV (.pdf, .md o .txt)'));
        setText('source-file-hint', this.pickLang(
            'Text and Markdown files go inside the prompt. A PDF is not read here: you attach it in the chatbot.',
            'Los archivos de texto y Markdown van dentro del prompt. Un PDF no se lee aquí: lo adjuntas en el chatbot.'));
        setText('memo-label', this.pickLang('Paste or write the CV', 'Pega o escribe el CV'));
        setText('generate-btn', this.pickLang('Generate prompt', 'Generar prompt'));
        setText('prompt-title', this.pickLang('Your prompt', 'Tu prompt'));
        setText('prompt-back-btn', this.pickLang('Back', 'Atrás'));
        setText('copy-btn', this.pickLang('Copy prompt', 'Copiar prompt'));
        setText('prompt-next-btn', this.pickLang('Next', 'Siguiente'));
        setText('result-title', this.pickLang('Load the result', 'Carga el resultado'));
        setText('result-json-label', this.pickLang('JSON from the chatbot', 'JSON del chatbot'));
        setText('result-file-hint', this.pickLang('Or load it from a .json file:', 'O cárgalo desde un archivo .json:'));
        setText('photo-label', this.pickLang('Profile picture (optional, pretty version)', 'Foto de perfil (opcional, versión estilizada)'));
        setText('result-back-btn', this.pickLang('Back', 'Atrás'));
        setText('show-btn', this.pickLang('Show resume', 'Mostrar CV'));
        this.shadowRoot.getElementById('close-btn').setAttribute('aria-label', this.pickLang('Close', 'Cerrar'));
    }

    selectTab(tabName)
    {
        this.activeTab = tabName;
        this.shadowRoot.querySelectorAll('.tab-btn').forEach(tabElmt =>
        {
            const isActive = tabElmt.dataset.tab === tabName;
            tabElmt.setAttribute('aria-selected', String(isActive));
            this.shadowRoot.getElementById(`${tabElmt.dataset.tab}-panel`).hidden = !isActive;
        });
        this.shadowRoot.getElementById('generate-btn').hidden = tabName === 'instructions';
        this.hideError('source-error');
    }

    showStep(stepName)
    {
        const stepLabels = {
            source: this.pickLang('Step 1 of 3 · Source', 'Paso 1 de 3 · Fuente'),
            prompt: this.pickLang('Step 2 of 3 · Prompt', 'Paso 2 de 3 · Prompt'),
            result: this.pickLang('Step 3 of 3 · Result', 'Paso 3 de 3 · Resultado')
        };

        ['source', 'prompt', 'result'].forEach(name =>
        {
            this.shadowRoot.getElementById(`${name}-step`).hidden = name !== stepName;
        });
        this.shadowRoot.getElementById('step-label').textContent = stepLabels[stepName];
    }

    showError(id, message)
    {
        const errorElmt = this.shadowRoot.getElementById(id);
        errorElmt.textContent = message;
        errorElmt.hidden = false;
    }

    hideError(id)
    {
        this.shadowRoot.getElementById(id).hidden = true;
    }

    selectSourceFile(file)
    {
        this.sourceFile = null;
        this.hideError('source-error');
        if (!file) return;

        const extension = file.name.split('.').pop().toLowerCase();
        if (extension !== PDF_EXTENSION && !TEXT_EXTENSIONS.includes(extension))
        {
            this.shadowRoot.getElementById('source-file').value = '';
            this.showError('source-error', this.pickLang('Only .pdf, .md and .txt files are allowed.', 'Solo se permiten archivos .pdf, .md y .txt.'));
            return;
        }
        this.sourceFile = file;
    }

    async generatePrompt()
    {
        this.hideError('source-error');
        let cvText = '';
        let isPdf = false;

        if (this.activeTab === 'file')
        {
            if (!this.sourceFile)
            {
                this.showError('source-error', this.pickLang('Choose a file first.', 'Primero elige un archivo.'));
                return;
            }

            isPdf = this.sourceFile.name.toLowerCase().endsWith(`.${PDF_EXTENSION}`);
            if (!isPdf)
            {
                if (this.sourceFile.size > MAX_TEXT_FILE_BYTES)
                {
                    this.showError('source-error', this.pickLang('The file is larger than 1 MB.', 'El archivo pesa más de 1 MB.'));
                    return;
                }
                cvText = (await this.sourceFile.text()).trim();
            }
        }
        else
        {
            cvText = this.shadowRoot.getElementById('memo').value.trim();
        }

        if (!isPdf && !cvText)
        {
            this.showError('source-error', this.pickLang('The CV text is empty.', 'El texto del CV está vacío.'));
            return;
        }

        const warningElmt = this.shadowRoot.getElementById('pdf-warning');
        warningElmt.hidden = !isPdf;
        warningElmt.textContent = isPdf
            ? this.pickLang(
                `Remember to attach "${this.sourceFile.name}" to the chatbot message together with this prompt.`,
                `Recuerda adjuntar "${this.sourceFile.name}" en el mensaje del chatbot junto con este prompt.`)
            : '';
        this.shadowRoot.getElementById('prompt').value = buildPrompt(cvText, isPdf);
        this.resetCopyButton();
        this.showStep('prompt');
    }

    async copyPrompt()
    {
        const promptElmt = this.shadowRoot.getElementById('prompt');
        const copyBtnElmt = this.shadowRoot.getElementById('copy-btn');

        try
        {
            await navigator.clipboard.writeText(promptElmt.value);
        }
        catch
        {
            // Clipboard access can be refused (no HTTPS, no permission): leave the text selected for Ctrl+C.
            promptElmt.select();
            copyBtnElmt.textContent = this.pickLang('Press Ctrl+C', 'Presiona Ctrl+C');
            return;
        }

        copyBtnElmt.textContent = this.pickLang('Copied!', '¡Copiado!');
        clearTimeout(this.copiedTimerId);
        this.copiedTimerId = setTimeout(() => this.resetCopyButton(), COPIED_FEEDBACK_MS);
    }

    resetCopyButton()
    {
        clearTimeout(this.copiedTimerId);
        this.shadowRoot.getElementById('copy-btn').textContent = this.pickLang('Copy prompt', 'Copiar prompt');
    }

    async loadResultFile(file)
    {
        if (!file) return;
        this.shadowRoot.getElementById('result-json').value = await file.text();
        this.hideError('result-error');
    }

    selectPhoto(file)
    {
        const previewElmt = this.shadowRoot.getElementById('photo-preview');
        if (this.photoPreviewUrl) URL.revokeObjectURL(this.photoPreviewUrl);
        this.photoPreviewUrl = '';
        this.photoFile = null;
        previewElmt.hidden = true;
        this.hideError('result-error');
        if (!file) return;

        if (!file.type.startsWith('image/'))
        {
            this.shadowRoot.getElementById('photo-file').value = '';
            this.showError('result-error', this.pickLang('The picture must be an image file.', 'La foto debe ser un archivo de imagen.'));
            return;
        }

        this.photoFile = file;
        this.photoPreviewUrl = URL.createObjectURL(file);
        previewElmt.src = this.photoPreviewUrl;
        previewElmt.hidden = false;
    }

    parseResult(text)
    {
        const start = text.indexOf('{');
        const end = text.lastIndexOf('}');
        if (start === -1 || end <= start) throw new Error(this.pickLang('No JSON object was found.', 'No se encontró un objeto JSON.'));

        let parsed;
        try
        {
            parsed = JSON.parse(text.slice(start, end + 1));
        }
        catch (error)
        {
            throw new Error(this.pickLang(`The JSON is not valid: ${error.message}`, `El JSON no es válido: ${error.message}`));
        }

        if (!parsed.en || !parsed.es)
        {
            throw new Error(this.pickLang(
                'The JSON must have both "en" and "es" keys.',
                'El JSON debe tener las llaves "en" y "es".'));
        }

        const resumes = {
            [KEYS.LANG_DEFAULT]: normalizeResume(parsed.en, KEYS.LANG_DEFAULT),
            [KEYS.LANG_SPANISH]: normalizeResume(parsed.es, KEYS.LANG_SPANISH)
        };
        if (!resumes[KEYS.LANG_DEFAULT].basics.name || !resumes[KEYS.LANG_SPANISH].basics.name)
        {
            throw new Error(this.pickLang('Both versions need "basics.name".', 'Ambas versiones necesitan "basics.name".'));
        }
        return resumes;
    }

    importResult()
    {
        this.hideError('result-error');
        let resumes;

        try
        {
            resumes = this.parseResult(this.shadowRoot.getElementById('result-json').value);
        }
        catch (error)
        {
            this.showError('result-error', error.message);
            return;
        }

        // The receiver owns a fresh URL, so this component can revoke its preview URL independently.
        const photoUrl = this.photoFile ? URL.createObjectURL(this.photoFile) : '';
        this.close();
        this.dispatchEvent(new CustomEvent(KEYS.EVENT_CV_IMPORTED, { detail: { resumes, photoUrl } }));
    }
}

customElements.define('cv-importer', CvImporter);
