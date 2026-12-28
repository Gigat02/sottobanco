import {
  SCHEMI, proponiPunti, tabella, peso, mescola, assegnaObiettivi, calcolaPartita, classificaTorneo,
} from './regole.js';
import { MAX_GIOCATORI, stato, salva, nuovoId, nuovoGioco, nuovoTorneo, coloreLibero, coloreSquadra } from './dati.js';
import { h, bottone, link, titolo, testata, sezione, contatore, scelta, punti, elenco, segnaCambio } from './ui.js';

const NEUTRO = '#eceef5';

// Volutamente non salvati: se la pagina si ricarica, gli obiettivi tornano coperti.
let svelato = false;
let rilettura = null; // null | 'scelta' | indice del giocatore
let bozza = null; // gioco in fase di modifica
let formazione = null; // id giocatore -> squadra (0 nei giochi singoli) oppure -1 se non gioca
let avviso = '';
let schermata = null;

const aggiorna = () => { salva(); disegna(); };
const vai = (percorso) => { location.hash = percorso; };
const casa = (t) => `#/t/${t.id}`;
const giocatore = (t, id) => t.giocatori.find((g) => g.id === id);
const nome = (t, id) => giocatore(t, id).nome;
const colore = (t, id) => giocatore(t, id).colore;
const minimo = (g) => (g.squadre ? g.squadre : g.segreti ? 3 : 2);
const quanti = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;

function riassunto(g, n) {
  return [
    `${tabella(g, g.squadre || n).join('-')}${g.squadre ? ` a testa, ${g.squadre} squadre` : ''}`,
    ...g.bonus.map((b) => `${b.valore > 0 ? '+' : ''}${b.valore} per ${b.nome.toLowerCase()}`),
    g.segreti && `obiettivi segreti da ${punti(g.segreti)}`,
  ].filter(Boolean).join(', ');
}

/** Campo nome con pulsante: "conferma" restituisce un messaggio se il nome non va bene. */
function campoNome(etichetta, segnaposto, testo, conferma, massimo = 16) {
  const campo = h('input', {
    id: 'nome', type: 'text', maxlength: massimo, autocomplete: 'off', autocapitalize: 'words',
    enterkeyhint: 'done', placeholder: segnaposto, 'aria-describedby': 'avviso', 'data-k': 'nome',
  });
  const invia = (e) => {
    e.preventDefault();
    const valore = campo.value.trim().replace(/\s+/g, ' ');
    if (!valore) return campo.focus();
    const errore = conferma(valore);
    if (!errore) return;
    document.getElementById('avviso').textContent = errore;
    campo.select();
  };
  return h('form', { onsubmit: invia },
    h('label', { for: 'nome' }, etichetta),
    h('div', { class: 'riga-campo' }, campo, h('button', { type: 'submit', class: 'bottone chiaro' }, testo)),
    h('p', { id: 'avviso', class: 'avviso', role: 'status' }, avviso));
}

/* ---------- Tornei ---------- */

function vistaTornei() {
  return [
    testata(null, '', titolo('Sottobanco'), h('p', {}, 'Tornei tra amici, con punteggi e obiettivi segreti.')),
    h('ul', { class: 'schede' }, stato.tornei.map((t) => {
      const finite = t.partite.filter((p) => p.fase === 'finita').length;
      const primi = finite ? classificaTorneo(t).filter((r) => r.rango === 1) : [];
      return h('li', {}, h('a', { class: 'scheda', href: casa(t) },
        h('h2', {}, t.nome),
        h('p', {}, `${quanti(t.giochi.length, 'gioco', 'giochi')}, ${quanti(t.giocatori.length, 'partecipante', 'partecipanti')}, ${quanti(finite, 'partita giocata', 'partite giocate')}`),
        primi.length > 0 && h('p', {}, `In testa: ${elenco(primi.map((r) => nome(t, r.id)))}`)));
    })),
    h('footer', {}, campoNome('Nuovo torneo', 'Nome del torneo', 'Crea', (valore) => {
      const t = nuovoTorneo(valore);
      stato.tornei.push(t);
      salva();
      vai(`${casa(t)}/giocatori`);
    }, 40)),
  ];
}

function vistaTorneo(t) {
  const n = t.giocatori.length;
  const generale = classificaTorneo(t);
  const aperte = t.partite.filter((p) => p.fase !== 'finita');
  const finite = t.partite.filter((p) => p.fase === 'finita').reverse();
  const partecipanti = (classe) => link(n ? 'Partecipanti' : 'Inserisci i partecipanti', `${casa(t)}/giocatori`, classe);

  return [
    testata('#/', 'Tornei', titolo(t.nome)),
    n === 0 && h('div', { class: 'vuoto' }, h('p', {}, 'Inserisci i nomi una volta sola: valgono per tutti i giochi.'), partecipanti('')),
    aperte.length > 0 && sezione('Da finire', aperte.map((p) =>
      link(`Riprendi ${p.gioco.nome}`, `${casa(t)}/p/${p.id}`))),
    n > 0 && sezione('Classifica', h('ol', { class: 'classifica' }, generale.map((r) =>
      h('li', { colore: colore(t, r.id) }, h('b', {}, finite.length ? `${r.rango}°` : '–'), h('span', {}, nome(t, r.id)),
        h('small', {}, quanti(r.partite, 'partita', 'partite')), h('strong', {}, String(r.totale)))))),
    sezione('A cosa giocate?',
      t.giochi.length === 0 && h('p', {}, 'Nessun gioco: aggiungi il primo.'),
      h('ul', { class: 'schede' }, t.giochi.map((g) => h('li', { class: 'scheda' },
        h('h3', {}, g.nome), h('p', {}, riassunto(g, n || 6)),
        n > 0 && n < minimo(g) && h('p', {}, `Servono almeno ${minimo(g)} giocatori.`),
        h('div', { class: 'azioni' },
          bottone('Gioca', () => vai(`${casa(t)}/nuova/${g.id}`), '', { disabled: n < minimo(g), 'aria-label': `Gioca a ${g.nome}` }),
          h('a', { class: 'bottone testo', href: `${casa(t)}/g/${g.id}`, 'aria-label': `Modifica ${g.nome}` }, 'Modifica'))))),
      link('Aggiungi un gioco', `${casa(t)}/g/nuovo`, 'chiaro')),
    finite.length > 0 && sezione('Partite giocate', h('ul', { class: 'righe' }, finite.map((p) => {
      const primi = calcolaPartita(p).filter((r) => r.rango === 1);
      return h('li', {}, h('a', { href: `${casa(t)}/p/${p.id}` }, h('span', {}, p.gioco.nome),
        h('small', {}, `${elenco(primi.map((r) => nome(t, r.id)))}, ${punti(primi[0].totale)}`)));
    }))),
    h('footer', {},
      n > 0 && partecipanti('chiaro'),
      bottone('Elimina torneo', () => {
        if (!confirm(`Eliminare "${t.nome}" con tutte le sue partite? Non si può annullare.`)) return;
        stato.tornei = stato.tornei.filter((x) => x !== t);
        salva();
        vai('/');
      }, 'testo')),
  ];
}

function vistaGiocatori(t) {
  const doppione = (valore, tranne) =>
    t.giocatori.some((g) => g !== tranne && g.nome.toLowerCase() === valore.toLowerCase());
  const haGiocato = (g) => t.partite.some((p) => p.giocatori.includes(g.id));
  const pieno = t.giocatori.length >= MAX_GIOCATORI;

  return [
    testata(casa(t), t.nome, titolo('Partecipanti'), h('p', {}, 'Tocca un nome per correggerlo.')),
    pieno ? h('p', {}, `Siete al completo: ${MAX_GIOCATORI} partecipanti.`)
      : campoNome('Chi partecipa?', 'Nome', 'Aggiungi', (valore) => {
        if (doppione(valore)) return `${valore} c'è già: usa un altro nome.`;
        avviso = '';
        t.giocatori.push({ id: nuovoId(), nome: valore, colore: coloreLibero(t.giocatori) });
        aggiorna();
      }),
    h('ul', { class: 'giocatori' }, t.giocatori.map((g) => h('li', { colore: g.colore },
      h('input', {
        type: 'text', maxlength: 16, value: g.nome, 'aria-label': `Nome di ${g.nome}`, autocomplete: 'off',
        onchange: (e) => {
          const valore = e.target.value.trim().replace(/\s+/g, ' ');
          avviso = valore && doppione(valore, g) ? `${valore} c'è già: usa un altro nome.` : '';
          if (valore && !avviso) g.nome = valore;
          aggiorna();
        },
      }),
      haGiocato(g) ? h('small', {}, 'ha già giocato') : h('button', {
        type: 'button', class: 'togli', 'aria-label': `Togli ${g.nome}`,
        onclick: () => { avviso = ''; t.giocatori = t.giocatori.filter((x) => x !== g); aggiorna(); },
      }, '×')))),
    h('footer', {}, link('Fatto', casa(t))),
  ];
}

/* ---------- Gioco e punteggi ---------- */

function vistaGioco(t, id) {
  const esistente = t.giochi.find((g) => g.id === id);
  bozza ??= { ...structuredClone(esistente ?? nuovoGioco()), previsti: Math.max(t.giocatori.length || 6, 2) };
  const b = bozza;
  const cambia = (modifiche) => { Object.assign(b, modifiche); disegna(); };
  const unita = b.squadre || b.previsti;
  const attuale = tabella(b, unita);
  const opzioni = { squadre: b.squadre > 0, bonus: b.bonus.length > 0 };

  const altri = t.giochi.filter((g) => g.id !== id);
  const media = altri.reduce((s, g) => s + peso(g, b.previsti), 0) / (altri.length || 1);
  const mio = peso(b, b.previsti);
  const giudizio = b.bonus.length ? 'A questi si sommano i bonus, che non hanno un tetto.'
    : !altri.length || !media ? ''
      : mio > media * 1.6 ? 'Pesa più degli altri giochi.'
        : mio < media * 0.6 ? 'Pesa meno degli altri giochi.' : 'È in equilibrio con gli altri giochi.';

  const salvaGioco = () => {
    b.nome = b.nome.trim();
    b.bonus = b.bonus.map((x) => ({ ...x, nome: x.nome.trim() || 'Bonus' }));
    if (!b.nome) {
      document.getElementById('avviso').textContent = 'Scrivi il nome del gioco.';
      document.getElementById('nome-gioco').focus();
      return;
    }
    const { previsti, ...gioco } = b;
    if (gioco.squadre) gioco.segreti = 0;
    // A mano: si tiene la tabella che si vede, senza code invisibili.
    gioco.punti = gioco.schema === 'mano' ? attuale : [];
    if (esistente) Object.assign(esistente, gioco); else t.giochi.push(gioco);
    salva();
    vai(casa(t));
  };

  return [
    testata(casa(t), t.nome, titolo(esistente ? 'Modifica gioco' : 'Nuovo gioco'),
      esistente && t.partite.some((p) => p.giocoId === id) && h('p', {}, 'Le partite già iniziate tengono le regole di prima.')),
    h('div', {}, h('label', { for: 'nome-gioco' }, 'Nome del gioco'),
      h('input', {
        id: 'nome-gioco', type: 'text', maxlength: 30, value: b.nome, autocomplete: 'off', 'aria-describedby': 'avviso',
        oninput: (e) => { b.nome = e.target.value; },
      }), h('p', { id: 'avviso', class: 'avviso', role: 'status' })),

    sezione('Come si gioca',
      scelta('Tipo di gioco', [[false, 'Tutti contro tutti'], [true, 'A squadre']], b.squadre > 0, (v) =>
        cambia({ squadre: v ? 2 : 0, segreti: 0, schema: 'equilibrata' })),
      h('div', { class: 'riga' }, h('span', {}, 'Giocatori previsti'),
        contatore('Giocatori previsti', b.previsti, (v) => cambia({ previsti: v }), { min: 2, max: MAX_GIOCATORI })),
      b.squadre > 0 && h('div', { class: 'riga' }, h('span', {}, 'Squadre'),
        contatore('Squadre', b.squadre, (v) => cambia({ squadre: v }), { min: 2, max: 6 }))),

    sezione(b.squadre ? 'Punti a ogni giocatore della squadra' : 'Punti per posizione',
      h('div', { class: 'schemi' }, Object.entries(SCHEMI)
        .filter(([s]) => !b.squadre || s !== 'vertice')
        .map(([s, testo]) => h('button', {
          type: 'button', 'aria-pressed': String(b.schema === s), 'data-k': s, onclick: () => cambia({ schema: s, punti: [] }),
        }, h('b', {}, testo), h('span', {}, proponiPunti(s, unita, opzioni).join('-'))))),
      h('p', {}, b.schema === 'mano'
        ? 'Punteggio scritto a mano: i posti oltre la tabella valgono 0.'
        : 'Si adatta da solo a quanti giocano. Se cambi un numero diventa un punteggio a mano.'),
      h('div', { class: 'tabella' }, attuale.map((p, i) => h('div', { class: 'riga' },
        h('span', {}, `${i + 1}° posto`),
        contatore(`${i + 1}° posto`, p, (v) => cambia({ schema: 'mano', punti: attuale.map((x, j) => (j === i ? v : x)) }), { min: -20 }))))),

    sezione('Bonus',
      h('p', {}, 'Punti per qualcosa che si conta: kill, monete, penalità (con valore negativo).'),
      b.bonus.map((x, i) => h('div', { class: 'riga' },
        h('input', {
          type: 'text', maxlength: 16, value: x.nome, placeholder: 'Es. Kill', autocomplete: 'off',
          'aria-label': `Nome del bonus ${i + 1}`, oninput: (e) => { x.nome = e.target.value; },
        }),
        contatore(`Valore del bonus ${i + 1}`, x.valore, (v) => { x.valore = v; disegna(); }, { min: -20 }),
        h('button', {
          type: 'button', class: 'togli', 'aria-label': `Togli il bonus ${i + 1}`,
          onclick: () => cambia({ bonus: b.bonus.filter((y) => y !== x) }),
        }, '×'))),
      b.bonus.length < 5 && bottone('Aggiungi un bonus', () => cambia({ bonus: [...b.bonus, { nome: '', valore: 1 }] }), 'chiaro')),

    b.squadre === 0 && sezione('Obiettivi segreti',
      h('p', {}, 'Due a testa: qualcuno da far arrivare negli ultimi 2 posti e qualcuno nei primi 2.'),
      h('div', { class: 'riga' }, h('span', {}, b.segreti ? 'Punti per obiettivo' : 'Non si usano'),
        contatore('Punti per obiettivo segreto', b.segreti, (v) => cambia({ segreti: v }), { max: 10 }))),

    sezione('Peso nel torneo',
      h('p', {}, `Tra il risultato migliore e il peggiore ci sono ${punti(mio)}${b.segreti ? ', obiettivi compresi' : ''}. ${altri.length ? `Negli altri giochi in media ${media.toFixed(1).replace('.', ',')}. ` : ''}${giudizio}`)),

    h('footer', {},
      bottone('Salva gioco', salvaGioco),
      esistente && bottone('Elimina gioco', () => {
        if (!confirm(`Eliminare ${esistente.nome}? Le partite già giocate restano in classifica.`)) return;
        t.giochi = t.giochi.filter((g) => g !== esistente);
        salva();
        vai(casa(t));
      }, 'testo')),
  ];
}

/* ---------- Partita ---------- */

function vistaNuova(t, id) {
  const g = t.giochi.find((x) => x.id === id);
  if (!g) return null;
  const mischia = (ids) => {
    formazione = Object.fromEntries(t.giocatori.map((x) => [x.id, -1]));
    mescola(ids).forEach((x, i) => { formazione[x] = g.squadre ? i % g.squadre : 0; });
  };
  if (!formazione) mischia(t.giocatori.map((x) => x.id));

  const dentro = t.giocatori.map((x) => x.id).filter((x) => formazione[x] >= 0);
  const squadre = g.squadre ? Array.from({ length: g.squadre }, (_, s) => dentro.filter((x) => formazione[x] === s)) : null;
  const problema = dentro.length < minimo(g) ? `Servono almeno ${minimo(g)} giocatori.`
    : squadre?.some((s) => !s.length) ? 'Ogni squadra deve avere almeno un giocatore.' : '';
  const opzioni = [...(g.squadre ? squadre.map((_, i) => [i, String(i + 1)]) : [[0, 'Gioca']]), [-1, 'Fuori']];

  const inizia = () => {
    const p = {
      id: nuovoId(), giocoId: g.id, gioco: structuredClone(g), giocatori: dentro, squadre,
      obiettivi: g.segreti ? assegnaObiettivi(dentro) : null,
      turno: 0, fase: g.segreti ? 'passaggio' : 'partita', arrivo: [], bonus: g.bonus.map(() => ({})),
    };
    t.partite.push(p);
    salva();
    location.replace(`${casa(t)}/p/${p.id}`); // "indietro" non deve tornare qui
  };

  return [
    testata(casa(t), t.nome, titolo(g.nome), h('p', {}, riassunto(g, dentro.length))),
    sezione(g.squadre ? 'Chi sta in quale squadra?' : 'Chi gioca?',
      h('div', { class: 'formazione' }, t.giocatori.map((x) => h('div', { class: 'riga', colore: x.colore },
        h('span', {}, x.nome),
        scelta(x.nome, opzioni, formazione[x.id], (v) => { formazione[x.id] = v; disegna(); })))),
      g.squadre > 0 && bottone('Mescola le squadre', () => { mischia(dentro); disegna(); }, 'chiaro')),
    h('footer', {}, problema && h('p', {}, problema),
      g.segreti > 0 && dentro.length === 3 && h('p', {}, 'In 3 il secondo posto vale sia tra i primi 2 sia tra gli ultimi 2.'),
      bottone('Avvia partita', inizia, '', { disabled: !!problema })),
  ];
}

/** Scala dei posti in classifica, con i due posti utili evidenziati. */
const scala = (verso, n) => h('div', { class: `scala ${verso}`, 'aria-hidden': 'true' },
  Array.from({ length: n }, (_, i) => h('i', { class: (verso === 'su' ? i < 2 : i >= n - 2) ? 'utile' : '' })));

const coperta = (t, p, i, extra) => [
  h('header', {}, extra),
  h('div', { class: 'centro' }, titolo('Passa il telefono a ', h('strong', {}, nome(t, p.giocatori[i]))),
    h('p', {}, 'Gli altri guardino altrove.')),
  h('footer', {}, bottone('Mostra i miei obiettivi', () => { svelato = true; disegna(); })),
];

function scoperta(t, p, i, testo, avanti) {
  const n = p.giocatori.length;
  const carta = (verso, chi, dove) => h('section', { class: 'carta' }, scala(verso, n),
    h('div', {}, h('p', {}, 'Fai arrivare'), h('h2', {}, nome(t, chi)), h('p', {}, dove)));
  return [
    h('header', {}, titolo(`${nome(t, p.giocatori[i])}, ecco i tuoi obiettivi`)),
    h('div', { class: 'centro' },
      carta('giu', p.obiettivi[i].giu, `negli ultimi 2 posti (${n - 1}° o ${n}°)`),
      carta('su', p.obiettivi[i].su, 'nei primi 2 posti (1° o 2°)')),
    h('footer', {}, h('p', {}, `Ognuno vale ${punti(p.gioco.segreti)}. Tienili per te.`), bottone(testo, avanti)),
  ];
}

function fasePassaggio(t, p) {
  const ultimo = p.turno === p.giocatori.length - 1;
  if (!svelato) return coperta(t, p, p.turno, [
    h('a', { class: 'indietro', href: casa(t) }, `‹ ${t.nome}`),
    h('p', {}, `${p.gioco.nome}, giocatore ${p.turno + 1} di ${p.giocatori.length}`)]);
  return scoperta(t, p, p.turno, ultimo ? 'Nascondi e inizia a giocare' : 'Nascondi e passa il telefono', () => {
    svelato = false;
    if (ultimo) p.fase = 'partita'; else p.turno += 1;
    aggiorna();
  });
}

/** Contatori dei bonus, uno per giocatore: si usano durante la partita o alla fine. */
const contaBonus = (t, p) => p.gioco.bonus.map((b, k) => sezione(b.nome,
  h('div', { class: 'formazione' }, p.giocatori.map((id) => h('div', { class: 'riga', colore: colore(t, id) },
    h('span', {}, nome(t, id)),
    contatore(`${b.nome} di ${nome(t, id)}`, p.bonus[k][id] ?? 0, (v) => { p.bonus[k][id] = v; aggiorna(); }))))));

const nomiSquadra = (t, p, u) => elenco(p.squadre[u].map((id) => nome(t, id)));

function elimina(t, p, domanda) {
  if (!confirm(domanda)) return;
  t.partite = t.partite.filter((x) => x !== p);
  salva();
  vai(casa(t));
}

function fasePartita(t, p) {
  const chiudi = () => { rilettura = null; svelato = false; disegna(); };
  if (rilettura === 'scelta') {
    return [
      h('header', {}, titolo('Chi vuole rileggere?')),
      h('div', { class: 'scelte' }, p.giocatori.map((id, i) =>
        bottone(nome(t, id), () => { rilettura = i; disegna(); }, 'tessera', { colore: colore(t, id) }))),
      h('footer', {}, bottone('Indietro', chiudi, 'chiaro')),
    ];
  }
  if (rilettura !== null) {
    return svelato ? scoperta(t, p, rilettura, 'Nascondi', chiudi)
      : coperta(t, p, rilettura, bottone('Annulla', chiudi, 'testo'));
  }
  return [
    testata(casa(t), t.nome, titolo(p.gioco.nome), h('p', {}, 'Partita in corso. Quando avete finito, inserite la classifica.')),
    p.squadre && sezione('Squadre', p.squadre.map((_, u) => h('p', {}, h('b', {}, `Squadra ${u + 1}: `), nomiSquadra(t, p, u)))),
    contaBonus(t, p),
    h('footer', {},
      bottone('Inserisci la classifica', () => { p.fase = 'classifica'; aggiorna(); }),
      p.obiettivi && bottone('Rileggi i tuoi obiettivi', () => { rilettura = 'scelta'; disegna(); }, 'chiaro'),
      bottone('Annulla partita', () => elimina(t, p, 'Annullare la partita? Quello che avete segnato andrà perso.'), 'testo')),
  ];
}

function faseClassifica(t, p) {
  const unita = (p.squadre ?? p.giocatori).map((_, u) => u);
  const messi = p.arrivo.flat();
  const restano = unita.filter((u) => !messi.includes(u));
  const nomeU = (u) => (p.squadre ? `Squadra ${u + 1}` : nome(t, p.giocatori[u]));
  const coloreU = (u) => (p.squadre ? coloreSquadra(u) : colore(t, p.giocatori[u]));
  const valori = tabella(p.gioco, unita.length);

  const righe = [];
  let posto = 1;
  p.arrivo.forEach((gruppo, g) => {
    gruppo.forEach((u, k) => righe.push({ u, posto, g, k }));
    posto += gruppo.length;
  });
  const togli = (u) => {
    p.arrivo = p.arrivo.map((g) => g.filter((x) => x !== u)).filter((g) => g.length);
    aggiorna();
  };
  // "Pari" unisce il gruppo a quello sopra, oppure lo separa da lì in poi.
  const pari = ({ g, k }) => {
    const a = p.arrivo;
    if (k === 0) a.splice(g - 1, 2, [...a[g - 1], ...a[g]]);
    else a.splice(g, 1, a[g].slice(0, k), a[g].slice(k));
    aggiorna();
  };

  return [
    testata(casa(t), t.nome, titolo(restano.length ? `Chi è arrivato ${messi.length + 1}°?` : 'È giusta così?'),
      h('p', {}, restano.length ? `Tocca ${p.squadre ? 'le squadre' : 'i giocatori'} in ordine di arrivo.` : 'Tocca un nome per toglierlo.')),
    restano.length > 0 && h('div', { class: 'scelte' }, restano.map((u) =>
      bottone(p.squadre ? [h('b', {}, nomeU(u)), h('small', {}, nomiSquadra(t, p, u))] : nomeU(u),
        () => { p.arrivo.push([u]); aggiorna(); }, 'tessera', { colore: coloreU(u) }))),
    h('ol', { class: 'arrivo' }, righe.map((r, i) => h('li', { colore: coloreU(r.u) },
      h('button', { type: 'button', class: 'nome', 'aria-label': `${r.posto}° ${nomeU(r.u)}, togli`, onclick: () => togli(r.u) },
        h('b', {}, `${r.posto}°`), h('span', {}, nomeU(r.u), p.squadre !== null && h('small', {}, nomiSquadra(t, p, r.u))), h('small', {}, punti(valori[r.posto - 1]))),
      i > 0 && h('button', {
        type: 'button', class: 'pari', 'aria-pressed': String(r.k > 0), 'data-k': `pari${r.u}`,
        'aria-label': `${nomeU(r.u)} a pari merito con ${nomeU(righe[i - 1].u)}`, onclick: () => pari(r),
      }, 'Pari')))),
    righe.length > 1 && h('p', {}, '"Pari" mette a pari merito con chi sta sopra.'),
    contaBonus(t, p),
    h('footer', {},
      bottone('Calcola i punti', () => { p.fase = 'finita'; aggiorna(); }, '', { disabled: restano.length > 0 }),
      bottone('Torna alla partita', () => { p.fase = 'partita'; aggiorna(); }, 'testo')),
  ];
}

function faseFinita(t, p) {
  const righe = calcolaPartita(p);
  const primi = righe.filter((r) => r.rango === 1).map((r) => nome(t, r.id));
  const testo = (v) => ({
    posto: () => `${p.squadre ? 'Squadra arrivata' : 'Arrivo in partita'}: ${v.posto}°`,
    giu: () => `${nome(t, v.chi)} negli ultimi 2: ${v.ok ? 'riuscito' : 'fallito'} (${v.posto}°)`,
    su: () => `${nome(t, v.chi)} nei primi 2: ${v.ok ? 'riuscito' : 'fallito'} (${v.posto}°)`,
    bonus: () => `${v.nome}: ${v.quanti}`,
  })[v.tipo]();

  return [
    testata(casa(t), t.nome,
      titolo(primi.length === 1 ? `Vince ${primi[0]}!` : `Pareggio tra ${elenco(primi)}!`),
      h('p', {}, `${p.gioco.nome}: ${punti(righe[0].totale)}${primi.length > 1 ? ' a testa' : ''}.`)),
    h('ol', { class: 'risultati' }, righe.map((r) => h('li', { colore: colore(t, r.id) },
      h('div', { class: 'testa' }, h('b', {}, `${r.rango}°`), h('h2', {}, nome(t, r.id)), h('strong', {}, punti(r.totale))),
      h('ul', {}, r.voci.map((v) => h('li', { class: v.punti > 0 ? 'ok' : 'no' },
        h('span', {}, testo(v)), h('b', {}, v.punti > 0 ? `+${v.punti}` : String(v.punti)))))))),
    h('footer', {},
      link('Vai al torneo', casa(t)),
      bottone('Correggi la classifica', () => { p.fase = 'classifica'; aggiorna(); }, 'testo'),
      bottone('Elimina partita', () => elimina(t, p, 'Eliminare la partita? I suoi punti spariranno dalla classifica.'), 'testo')),
  ];
}

const fasi = { passaggio: fasePassaggio, partita: fasePartita, classifica: faseClassifica, finita: faseFinita };

/* ---------- Percorsi e disegno ---------- */

/** #/t/<torneo>[/giocatori | /g/<gioco> | /nuova/<gioco> | /p/<partita>] */
function percorso() {
  const [, , idTorneo, vista, id] = location.hash.split('/');
  const t = stato.tornei.find((x) => x.id === idTorneo);
  return { t, vista, id, p: vista === 'p' ? t?.partite.find((x) => x.id === id) : undefined };
}

function contenuto({ t, vista, id, p }) {
  if (!t) return vistaTornei();
  if (vista === 'giocatori') return vistaGiocatori(t);
  if (vista === 'g' && (id === 'nuovo' || t.giochi.some((g) => g.id === id))) return vistaGioco(t, id);
  if (vista === 'nuova') return vistaNuova(t, id) ?? vistaTorneo(t);
  if (p) return fasi[p.fase](t, p);
  return vistaTorneo(t);
}

function disegna() {
  const pagina = document.getElementById('app');
  const dove = percorso();
  const { t, p } = dove;
  const i = p?.fase === 'passaggio' ? p.turno
    : p?.fase === 'partita' && typeof rilettura === 'number' ? rilettura : null;
  const sfondo = i === null ? NEUTRO : colore(t, p.giocatori[i]);
  document.documentElement.style.setProperty('--sfondo', sfondo);
  document.querySelector('meta[name="theme-color"]').content = sfondo;
  document.title = t ? `${t.nome}, Sottobanco` : 'Sottobanco: tornei e obiettivi segreti';

  const attuale = [location.hash, p?.fase, p?.turno, rilettura, svelato].join();
  const fuoco = document.activeElement?.dataset?.k;
  pagina.replaceChildren(...contenuto(dove).flat().filter(Boolean));

  if (attuale === schermata) {
    if (fuoco) pagina.querySelector(`[data-k="${CSS.escape(fuoco)}"]`)?.focus({ preventScroll: true });
    return;
  }
  const primoDisegno = schermata === null;
  schermata = attuale;
  if (primoDisegno) return;
  segnaCambio();
  scrollTo(0, 0);
  pagina.querySelector('h1')?.focus({ preventScroll: true });
}

addEventListener('hashchange', () => {
  svelato = false;
  rilettura = null;
  bozza = null;
  formazione = null;
  avviso = '';
  disegna();
});

// Se si cambia app o si blocca lo schermo, gli obiettivi si ricoprono da soli.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && svelato) { svelato = false; disegna(); }
});

disegna();
navigator.storage?.persist?.().catch(() => {}); // chiede al browser di non cancellare i tornei
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
