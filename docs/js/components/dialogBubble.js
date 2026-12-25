import KEYS from '../constantKeys.js';

const sheet = new CSSStyleSheet();
sheet.replaceSync(`
  :host {
    --bubble-bg: rgba(23, 12, 34, .85);
    position: relative;
    display: inline-block;
  }

  slot { cursor: pointer; }

  /* Gives the keyboard a real button without wrapping the heading in one. Clicks and taps go through to the name. */
  .trigger {
    position: absolute;
    inset: 0;
    border-radius: .25rem;
    pointer-events: none;
  }

  button:focus-visible {
    outline: 2px solid var(--blue);
    outline-offset: 2px;
  }

  .bubble {
    position: absolute;
    top: calc(100% + .5rem);
    left: 50%;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: .75rem;
    width: 18.75rem;
    padding: .75rem;
    background: var(--bubble-bg);
    border: 1px solid #444;
    border-radius: .9375rem;
    box-shadow: 0 10px 25px rgba(0, 0, 0, .3);
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
    visibility: hidden;
    opacity: 0;
    transform: translateX(-50%) translateY(.625rem);
    transition: all .3s ease;
  }

  .bubble::after {
    position: absolute;
    bottom: 100%;
    left: 50%;
    margin-left: -.5rem;
    border-width: .5rem;
    border-style: solid;
    border-color: transparent transparent var(--bubble-bg) transparent;
    content: '';
  }

  .avatar {
    flex-shrink: 0;
    width: 2.8125rem;
    height: 2.8125rem;
    border: 2px solid var(--blue);
    border-radius: 50%;
    object-fit: cover;
  }

  .content-wrapper {
    display: flex;
    flex-direction: column;
    flex-grow: 1;
  }

  .content {
    min-height: 2.5rem;
    font-family: 'Segoe UI', Tahoma, sans-serif;
    font-size: 9.75pt;
    line-height: 1.4;
    color: whitesmoke;
  }

  .title {
    margin-bottom: .125rem;
    font-weight: bold;
    color: var(--blue);
  }

  .nav-controls {
    display: flex;
    justify-content: space-between;
    margin-top: .5rem;
    padding-top: .3125rem;
    border-top: 1px solid #777;
  }

  button {
    padding: 0 .3125rem;
    background: none;
    border: none;
    font-size: 12pt;
    font-weight: bold;
    color: var(--blue);
    cursor: pointer;
    transition: color .2s;
  }

  button:hover { color: lightskyblue; }

  button:disabled {
    color: #555;
    cursor: not-allowed;
  }

  .counter {
    align-self: center;
    font-size: 7.5pt;
    color: #ddd;
  }

  .bubble.is-open {
    visibility: visible;
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }

  /* Touch screens keep :hover after a tap, which would stop a second tap from closing the bubble. */
  @media (hover: hover) {
    :host(:hover) .bubble {
      visibility: visible;
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
  }

  @media (pointer: coarse) {
    .nav-controls button {
      min-width: 2.75rem;
      min-height: 2.75rem;
    }
  }

  @media print {
    .trigger,
    .bubble {
      display: none;
    }
  }
`);

class DialogBubbleTooltip extends HTMLElement
{
    constructor()
    {
        super();
        this.attachShadow({ mode: 'open' });
        this.shadowRoot.adoptedStyleSheets = [sheet];
        this.audioClick = new Audio('./public/audio/roulette-wheel-spin-single.mp3');
        this.audioClick.load();
        this.currentIndex = 0;
        this.messages = [];
        this.isComplete = false;
        this.isSpanish = false;
        this.isOpen = false;
        this.closeOnOutsidePress = event =>
        {
            if (!event.composedPath().includes(this)) this.setOpen(false);
        };
        this.closeOnEscape = event =>
        {
            if (event.key === 'Escape') this.close();
        };
        this.shadowRoot.innerHTML = `
          <slot id="name-slot"></slot>
          <button type="button" class="trigger" id="trigger" aria-expanded="false" aria-controls="bubble"></button>

          <div class="bubble" id="bubble">
            <img class="avatar" id="avatar" alt="">
            <div class="content-wrapper">
              <span class="title" id="greeting"></span>
              <div class="content" id="msg-text" aria-live="polite"></div>

              <div class="nav-controls">
                <button type="button" id="prev">&lsaquo;</button>
                <span class="counter" id="counter"></span>
                <button type="button" id="next">&rsaquo;</button>
              </div>
            </div>
          </div>
        `;
    }

    connectedCallback()
    {
        const avatar = this.getAttribute('avatar') || 'https://i.pravatar.cc/100';
        const greeting = this.getAttribute('greeting') || 'Hello,';
        const avatarElmt = this.shadowRoot.getElementById('avatar');
        const greetingElmt = this.shadowRoot.getElementById('greeting');
        const triggerElmt = this.shadowRoot.getElementById('trigger');
        const prevBtnElmt = this.shadowRoot.getElementById('prev');
        const nextBtnElmt = this.shadowRoot.getElementById('next');

        this.isSpanish = this.getAttribute('bubble-lang') === KEYS.LANG_SPANISH;

        try
        {
            const rawMessages = this.getAttribute('messages');
            this.messages = rawMessages ? JSON.parse(rawMessages) : ['No messages found.'];
        }
        catch
        {
            this.messages = [this.getAttribute('message') || 'Hello!'];
        }

        avatarElmt.src = avatar;
        avatarElmt.alt = greeting;
        greetingElmt.textContent = greeting;
        this.updateUI();

        triggerElmt.setAttribute('aria-label', this.isSpanish ? 'Mensajes de saludo' : 'Greeting messages');
        prevBtnElmt.setAttribute('aria-label', this.isSpanish ? 'Mensaje anterior' : 'Previous message');
        nextBtnElmt.setAttribute('aria-label', this.isSpanish ? 'Mensaje siguiente' : 'Next message');

        triggerElmt.onclick = () => this.setOpen(!this.isOpen);
        this.shadowRoot.getElementById('name-slot').onclick = () => this.setOpen(!this.isOpen);
        prevBtnElmt.onclick = () => this.navigate(-1);
        nextBtnElmt.onclick = () => this.navigate(1);
        this.shadowRoot.addEventListener('focusout', event =>
        {
            if (event.relatedTarget && !this.shadowRoot.contains(event.relatedTarget)) this.setOpen(false);
        });
        document.addEventListener('pointerdown', this.closeOnOutsidePress);
        document.addEventListener('keydown', this.closeOnEscape);
    }

    disconnectedCallback()
    {
        document.removeEventListener('pointerdown', this.closeOnOutsidePress);
        document.removeEventListener('keydown', this.closeOnEscape);
    }

    setOpen(isOpen)
    {
        this.isOpen = isOpen;
        this.shadowRoot.getElementById('bubble').classList.toggle('is-open', isOpen);
        this.shadowRoot.getElementById('trigger').setAttribute('aria-expanded', String(isOpen));
    }

    close()
    {
        // The arrows are about to be hidden, so a keyboard user goes back to the name.
        if (this.isOpen && this.shadowRoot.activeElement) this.shadowRoot.getElementById('trigger').focus();
        this.setOpen(false);
    }

    navigate(direction)
    {
        this.audioClick.play();
        const newIndex = this.currentIndex + direction;

        if (newIndex >= 0 && newIndex < this.messages.length)
        {
            this.currentIndex = newIndex;
            this.updateUI();
        }

        if (this.currentIndex === this.messages.length - 1 && !this.isComplete)
        {
            this.isComplete = true;
            this.dispatchEvent(new CustomEvent(KEYS.EVENT_BUBBLE_COMPLETE, { bubbles: true, composed: true }));
        }
    }

    updateUI()
    {
        const textElmt = this.shadowRoot.getElementById('msg-text');
        const counterElmt = this.shadowRoot.getElementById('counter');
        const prevBtnElmt = this.shadowRoot.getElementById('prev');
        const nextBtnElmt = this.shadowRoot.getElementById('next');
        const focusedElmt = this.shadowRoot.activeElement;

        textElmt.textContent = this.messages[this.currentIndex];
        counterElmt.textContent = `${this.currentIndex + 1} / ${this.messages.length}`;
        prevBtnElmt.disabled = this.currentIndex === 0;
        nextBtnElmt.disabled = this.currentIndex === this.messages.length - 1;

        // A disabled button drops the keyboard focus, so hand it to the other arrow.
        if (focusedElmt === nextBtnElmt && nextBtnElmt.disabled) prevBtnElmt.focus();
        if (focusedElmt === prevBtnElmt && prevBtnElmt.disabled) nextBtnElmt.focus();
    }
}

customElements.define('dialog-bubble', DialogBubbleTooltip);
