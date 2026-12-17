// Small helpers for the page: finding elements, messages, the confirm box and the background.

/** The first element matching a selector. Callers expect it to exist. */
export const $ = <T extends HTMLElement = HTMLElement>(s: string, e: ParentNode = document) => e.querySelector(s) as T;
/** Every element matching a selector, as an array. */
export const $$ = <T extends HTMLElement = HTMLElement>(s: string, e: ParentNode = document) => [
  ...e.querySelectorAll<T>(s),
];

/** Where screens are drawn. */
export const app = $('#app');

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let tt: ReturnType<typeof setTimeout> | undefined;
/** A short message at the bottom of the screen. */
export const toast = (m: string, ms = 3200) => {
  const t = $('#toast');
  t.textContent = m;
  t.hidden = false;
  clearTimeout(tt);
  tt = setTimeout(() => (t.hidden = true), ms);
};

/** Asks a yes or no question in a dialog. Resolves true for yes. */
export const confirmBox = (h: string, p: string, y: string) =>
  new Promise<boolean>((res) => {
    const d = $<HTMLDialogElement>('#ask');
    $('h2', d).textContent = h;
    $('p', d).textContent = p;
    $('[value=y]', d).textContent = y;
    d.returnValue = 'n';
    $$<HTMLButtonElement>('button', d).forEach((b) => (b.onclick = () => d.close(b.value)));
    d.onclose = () => res(d.returnValue === 'y');
    d.showModal();
  });

/** Names the screen on the page body. The stylesheet puts 'draw' and 'reveal' on the manila desk, the rest on cream paper. */
export const ground = (k?: string) => {
  document.body.dataset.k = k || '';
};
