// The box for signing in, and for the account signed in to. The shell opens it (from the title, the
// menu, by typing ACCOUNT, or when an account is offered) and the world waits while it is open; this
// draws it over the picture, as src/feedback.ts does its own, and takes every key while it is. What
// it says of what is kept must be so: see worker/account.ts, and public/privacy.html.

import './letter.css';
import { everyFrame } from './frames';
import type { Shell } from './engine/shell';
import { ask, keepInStep, type Store } from './sync';

/** A code asked for and not yet typed: kept, since a phone may put the page away while its owner reads their mail. */
const PENDING = 'thanes-quest:code';
interface Pending {
  id: string;
  email: string;
  ends: number;
}

const WHY: Record<string, string> = {
  email: 'That does not look like an email address.',
  often: 'Too many codes have been asked for. Try again in an hour.',
  busy: 'No more codes can be sent today. Try again tomorrow: your game is still kept in this browser.',
  unsent: 'The code could not be sent. Check the address, and try again in a moment.',
  wrong: 'That is not the code. Look again: it is the six figures in the last email.',
  over: 'That code has been used, or is too old. Ask for another.',
};
const LOST = 'There is no getting through just now. Try again in a moment.';

type View = 'email' | 'code' | 'in' | 'delete';

export function setupAccount(shell: Shell, store: Store): void {
  const sync = keepInStep(shell, store);
  const root = document.createElement('div');
  root.id = 'account';
  root.className = 'letter';
  root.hidden = true;
  root.innerHTML = `
    <form class="box" role="dialog" aria-modal="true" aria-labelledby="ac-title" novalidate>
      <h2 id="ac-title"></h2>
      <p class="lead"></p>
      <div class="in" data-view="email">
        <label for="ac-email">Your email</label>
        <input id="ac-email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" enterkeyhint="go" />
      </div>
      <div class="in" data-view="code">
        <label for="ac-code">The code</label>
        <input id="ac-code" name="code" type="text" autocomplete="one-time-code" inputmode="numeric" maxlength="12" spellcheck="false" enterkeyhint="go" />
      </div>
      <label class="tick" data-view="in"><input id="ac-news" type="checkbox" /> Email me now and then about new things in the game</label>
      <p class="what"></p>
      <p class="err" role="alert" hidden></p>
      <div class="more" data-view="in"><button type="button" class="link leave">Sign out</button><button type="button" class="link gone">Delete my account</button></div>
      <div class="more" data-view="code"><button type="button" class="link again">Use another address, or send another code</button></div>
      <div class="buttons"><button type="button" class="cancel"></button><button type="submit" class="send"></button></div>
    </form>`;
  document.body.append(root);
  const $ = <T extends HTMLElement>(q: string): T => root.querySelector<T>(q)!;
  const [form, title, lead, what, err] = [$<HTMLFormElement>('form'), $('h2'), $('.lead'), $('.what'), $('.err')];
  const [email, code, news] = [$<HTMLInputElement>('#ac-email'), $<HTMLInputElement>('#ac-code'), $<HTMLInputElement>('#ac-news')];
  const [send, cancel] = [$<HTMLButtonElement>('.send'), $<HTMLButtonElement>('.cancel')];

  let open = false;
  let busy = false;
  let view: View = 'email';

  const pending = (): Pending | null => {
    try {
      const p = JSON.parse(store.get(PENDING) ?? 'null') as Pending | null;
      return p && p.ends > Date.now() ? p : null;
    } catch {
      return null;
    }
  };
  const keep = (p: Pending | null): void => {
    try {
      store.set(PENDING, JSON.stringify(p));
    } catch {
      // It is only for a page that is put away.
    }
  };
  let asked = pending();

  const wrong = (words: string): void => {
    err.textContent = words;
    err.hidden = !words;
  };
  const ready = (): void => {
    send.disabled = busy || (view === 'email' && !email.value.trim()) || (view === 'code' && code.value.replace(/\D/g, '').length !== 6);
  };
  const safe = (): string =>
    sync.lost ? 'There is no getting through to it just now. Your game is kept here, and will be sent when there is.' : sync.safeAt && !sync.behind ? 'Everything saved here is in it.' : 'What you save here is sent to it every minute or so.';

  const show = (v: View): void => {
    view = v;
    wrong('');
    for (const e of root.querySelectorAll<HTMLElement>('[data-view]')) e.hidden = e.dataset.view !== v;
    const [t, l, w, go, no] = {
      email: [
        'Keep your game safe',
        'Your saved games go with you, to any device you sign in on. There is no password: a code is sent to your email. For ages 13 and up.',
        'Kept with your account: your email address and your saved games. Whoever makes the game sees the address, and how far you have got. Nobody else does. <a href="/privacy.html" target="_blank" rel="noopener">Privacy</a>',
        'Send code', 'Not now',
      ],
      code: ['Look in your email', '', 'It may take a minute, or be with the junk mail. It works for ten minutes.', 'Sign in', 'Cancel'],
      in: ['Your account', '', '<a href="/privacy.html" target="_blank" rel="noopener">Privacy</a>', 'Close', ''],
      delete: [
        'Delete your account?',
        'Your email address and every saved game in the account will be deleted, at once, and cannot be brought back. The games in this browser stay as they are.',
        '', 'Keep it', 'Delete it',
      ],
    }[v];
    title.textContent = t;
    lead.textContent = l;
    if (v === 'code') lead.textContent = `A six-figure code is on its way to ${asked?.email ?? 'you'}.`;
    if (v === 'in') said();
    what.innerHTML = w;
    what.hidden = !w;
    [send.textContent, cancel.textContent, cancel.hidden] = [go, no, !no];
    ready();
    if (open) first().focus({ preventScroll: true });
  };
  /** What the keys go to, to begin with. */
  const first = (): HTMLElement => (view === 'email' ? email : view === 'code' ? code : send);
  const said = (): void => {
    const words = `Signed in as ${shell.account.email}. ${safe()}`;
    if (lead.textContent !== words) lead.textContent = words;
  };

  /** Do something that takes a moment, with the buttons still. */
  const during = async (words: string, f: () => Promise<void>): Promise<void> => {
    if (busy) return;
    busy = true;
    const was = send.textContent;
    send.textContent = words;
    wrong('');
    ready();
    try {
      await f();
    } finally {
      busy = false;
      if (send.textContent === words) send.textContent = was;
      ready();
      // (A button that was still could not be given the keys, and what had them may be out of sight.)
      const has = document.activeElement;
      if (open && !(root.contains(has) && has?.getClientRects().length)) first().focus({ preventScroll: true });
    }
  };
  const refused = (is: Record<string, unknown>): void => wrong(WHY[String(is.why)] ?? LOST);

  const close = (): void => {
    if (!busy) shell.closeAccount();
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (send.disabled) return;
    if (view === 'in') return close();
    if (view === 'delete') return show('in');
    if (view === 'email')
      return void during('Sending…', async () => {
        const to = email.value.trim();
        const { status, is } = await ask('POST', '/code', JSON.stringify({ email: to }));
        if (status !== 200) return refused(is);
        keep((asked = { id: String(is.id), email: to, ends: Date.now() + 600_000 }));
        code.value = '';
        show('code');
      });
    void during('Signing in…', async () => {
      const { status, is } = await ask('POST', '/verify', JSON.stringify({ id: asked?.id, code: code.value }));
      if (status !== 200) return refused(is);
      keep((asked = null));
      code.value = '';
      news.checked = !!is.news;
      await sync.entered(String(is.email));
      show('in');
    });
  });
  cancel.addEventListener('click', () => {
    if (view !== 'delete') return close();
    void during('Deleting…', async () => {
      const { status } = await ask('DELETE', '');
      if (status !== 200 && status !== 401) return wrong(LOST);
      sync.left();
      show('email');
      lead.textContent = 'Your account has been deleted. The games in this browser are as they were.';
    });
  });
  $('.gone').addEventListener('click', () => !busy && show('delete'));
  $('.again').addEventListener('click', () => {
    if (busy) return;
    email.value = asked?.email ?? '';
    keep((asked = null));
    show('email');
  });
  $('.leave').addEventListener('click', () => void during('Signing out…', async () => {
    // (What was played last goes to the account first.)
    await sync.send();
    const { status } = await ask('POST', '/signout');
    if (status !== 200) return wrong(LOST);
    sync.left();
    show('email');
  }));
  news.addEventListener('change', () => void during('…', async () => {
    const { status } = await ask('PATCH', '', JSON.stringify({ news: news.checked }));
    if (status !== 200) {
      news.checked = !news.checked;
      wrong(LOST);
    }
  }));
  for (const i of [email, code]) i.addEventListener('input', () => (wrong(''), ready()));

  // Every key belongs to the box while it is open: none reaches the game.
  root.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (view === 'delete') show('in');
    else close();
  });
  root.addEventListener('keyup', (e) => e.stopPropagation());
  root.addEventListener('pointerdown', (e) => e.target === root && e.preventDefault());
  document.addEventListener('focusin', (e) => {
    if (open && e.target instanceof Node && !root.contains(e.target)) first().focus();
  });

  // On a phone the keyboard takes half the screen: the box keeps to what is left of it.
  const fit = (): void => {
    const vv = window.visualViewport;
    const h = vv?.height ?? window.innerHeight;
    root.style.setProperty('--fb-h', `${h}px`);
    root.style.setProperty('--fb-top', `${vv?.offsetTop ?? 0}px`);
    root.classList.toggle('short', h < 420);
  };
  window.visualViewport?.addEventListener('resize', fit);
  window.visualViewport?.addEventListener('scroll', fit);
  window.addEventListener('resize', fit);

  everyFrame(() => {
    const want = shell.modal?.k === 'account';
    if (want && open && view === 'in' && !busy) said();
    if (want === open) return;
    open = want;
    root.hidden = !want;
    if (want) {
      fit();
      if (document.activeElement instanceof HTMLElement && !root.contains(document.activeElement)) document.activeElement.blur();
      show(shell.account.email ? 'in' : (asked = pending()) ? 'code' : 'email');
      if (shell.account.email) void ask('GET', '').then(({ is }) => void (news.checked = !!is.news));
    } else if (root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  });
}
