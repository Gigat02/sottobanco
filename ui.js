// Mattoncini per costruire le schermate.

let cambiata = 0;
/** Da chiamare quando cambia schermata: per mezzo secondo i tocchi vengono ignorati,
 *  così un doppio tocco su "Nascondi" non scopre gli obiettivi del prossimo. */
export const segnaCambio = () => { cambiata = Date.now(); };

/** Crea un elemento; il testo passa sempre da textContent, mai da innerHTML. */
export function h(tag, props = {}, ...figli) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'onclick') el.addEventListener('click', () => { if (Date.now() - cambiata > 500) v(); });
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'colore') el.style.setProperty('--colore', v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...figli.flat(2).filter((f) => f != null && f !== false));
  return el;
}

export const bottone = (testo, onclick, classe = '', altro = {}) =>
  h('button', { type: 'button', class: `bottone ${classe}`, onclick, ...altro }, testo);

export const link = (testo, href, classe = '') => h('a', { class: `bottone ${classe}`, href }, testo);

export const titolo = (...t) => h('h1', { tabindex: '-1' }, ...t);

export const testata = (indietro, dove, ...resto) => h('header', {},
  indietro && h('a', { class: 'indietro', href: indietro }, `‹ ${dove}`), ...resto);

export const sezione = (nome, ...figli) => h('section', { class: 'sezione' }, h('h2', {}, nome), ...figli);

/** Numero con − e +. "chiave" serve a ritrovare il fuoco dopo il ridisegno. */
export function contatore(etichetta, valore, cambia, { min = 0, max = 99, chiave = etichetta } = {}) {
  const tasto = (segno, nome, nuovo) => h('button', {
    type: 'button', 'aria-label': `${etichetta}: ${nome}`, 'data-k': `${chiave}${segno}`,
    disabled: nuovo < min || nuovo > max, onclick: () => cambia(nuovo),
  }, segno);
  return h('div', { class: 'contatore' },
    tasto('−', 'meno', valore - 1), h('output', {}, String(valore)), tasto('+', 'più', valore + 1));
}

/** Scelta singola tra poche opzioni: [[valore, testo], ...]. */
export const scelta = (etichetta, opzioni, attuale, cambia) =>
  h('div', { class: 'scelta', role: 'group', 'aria-label': etichetta }, opzioni.map(([v, testo]) =>
    h('button', {
      type: 'button', 'aria-pressed': String(v === attuale), 'data-k': `${etichetta}${v}`, onclick: () => cambia(v),
    }, testo)));

export const punti = (n) => (Math.abs(n) === 1 ? `${n} punto` : `${n} punti`);
export const elenco = (nomi) => (nomi.length < 2 ? nomi.join('') : `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`);
