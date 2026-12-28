// The box for a word to whoever makes the game: a few lines of the player's own, an email address
// if they would like a reply, and a plain account of what goes with it. The shell opens it (from
// the menu, the end card, or by typing FEEDBACK or BUG) and the world waits while it is open; this
// draws it over the picture, in the look of the game's own boxes, and takes every key while it is.

import './letter.css';
import { everyFrame } from './frames';
import type { Shell } from './engine/shell';

/** Sends the words; resolves true once they are taken, false if they could not be sent. */
export type Deliver = (message: string, email: string) => Promise<boolean>;

const LIMIT = 4000;

export function setupFeedback(shell: Shell, touch: boolean, deliver: Deliver): void {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const root = document.createElement('div');
  root.id = 'feedback';
  root.className = 'letter';
  root.hidden = true;
  root.innerHTML = `
    <form class="box" role="dialog" aria-modal="true" aria-labelledby="fb-title" novalidate>
      <h2 id="fb-title">Send feedback</h2>
      <p class="lead">Say what you think to whoever makes the game: something that went wrong, something you liked, something you tried that it would not let you do.</p>
      <textarea id="fb-text" rows="5" maxlength="${LIMIT}" aria-label="Your feedback" placeholder="What happened, or what you think" autocapitalize="sentences" spellcheck="true" enterkeyhint="enter"></textarea>
      <label for="fb-email">Your email, if you'd like a reply</label>
      <input id="fb-email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="optional" enterkeyhint="done" />
      <p class="what">Sent with it: your words, your email if you give one, where you are in the game (the place, how far along the story, the score and minutes played), the last few lines of play, and which browser you use. Nothing else.</p>
      <p class="err" role="alert" hidden></p>
      <div class="buttons">
        ${touch ? '' : `<span class="keys"><kbd>${mac ? '⌘' : 'Ctrl'}+Enter</kbd> sends &middot; <kbd>Esc</kbd> cancels</span>`}
        <button type="button" class="cancel">Cancel</button>
        <button type="submit" class="send" disabled>Send</button>
      </div>
    </form>`;
  document.body.append(root);
  const form = root.querySelector('form')!;
  const text = root.querySelector<HTMLTextAreaElement>('#fb-text')!;
  const email = root.querySelector<HTMLInputElement>('#fb-email')!;
  const send = root.querySelector<HTMLButtonElement>('.send')!;
  const cancel = root.querySelector<HTMLButtonElement>('.cancel')!;
  const err = root.querySelector<HTMLParagraphElement>('.err')!;
  let open = false;
  let sending = false;

  const ready = (): void => void (send.disabled = sending || !text.value.trim());
  text.addEventListener('input', ready);

  const close = (sent: boolean): void => {
    if (sending) return;
    if (sent) text.value = email.value = '';
    shell.closeFeedback(sent);
  };
  cancel.addEventListener('click', () => close(false));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const words = text.value.trim();
    if (!words || sending) return;
    sending = true;
    ready();
    err.hidden = true;
    send.textContent = 'Sending…';
    let ok = false;
    try {
      ok = await deliver(words, email.value.trim());
    } catch {
      ok = false;
    }
    sending = false;
    send.textContent = 'Send';
    ready();
    if (ok) return close(true);
    err.textContent = 'It could not be sent just now. Your words are still here: try again in a moment.';
    err.hidden = false;
  });

  // Every key belongs to the box while it is open: none reaches the game. Esc puts it away, and
  // with a keyboard Ctrl+Enter (or Cmd+Enter) sends. Enter alone starts a new line, and in the
  // email field on a phone it only puts the keyboard away: nothing is sent by a stray Enter.
  root.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      close(false);
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      form.requestSubmit();
    } else if (e.key === 'Enter' && e.target === email) {
      e.preventDefault();
      if (touch) email.blur();
      else form.requestSubmit();
    }
  });
  root.addEventListener('keyup', (e) => e.stopPropagation());
  // A tap or a click beside the box does nothing to the game under it.
  root.addEventListener('pointerdown', (e) => {
    if (e.target === root) e.preventDefault();
  });
  // Focus that wanders out of the box (Tab past its last button) comes back to it.
  document.addEventListener('focusin', (e) => {
    if (open && e.target instanceof Node && !root.contains(e.target)) text.focus();
  });

  // On a phone the keyboard takes half the screen: the box keeps to what is left of it.
  const fit = (): void => {
    const vv = window.visualViewport;
    const h = vv?.height ?? window.innerHeight;
    root.style.setProperty('--fb-h', `${h}px`);
    // With little height left, the box gives up its opening words and some of the writing space, so Send stays in sight.
    root.classList.toggle('short', h < 600);
    root.style.setProperty('--fb-top', `${vv?.offsetTop ?? 0}px`);
  };
  window.visualViewport?.addEventListener('resize', fit);
  window.visualViewport?.addEventListener('scroll', fit);
  window.addEventListener('resize', fit);

  // The box follows the shell: shown while the feedback modal is in front, gone when it is not.
  const frame = (): void => {
    const want = shell.modal?.k === 'feedback';
    if (want !== open) {
      open = want;
      root.hidden = !want;
      document.documentElement.classList.toggle('feedback', want);
      if (want) {
        fit();
        err.hidden = true;
        ready();
        // Whatever had the focus (the command field on a phone) gives it up to the box.
        if (document.activeElement instanceof HTMLElement && !root.contains(document.activeElement)) document.activeElement.blur();
        text.focus({ preventScroll: true });
      } else if (root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    }
  };
  everyFrame(frame);
}
