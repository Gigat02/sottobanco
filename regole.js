// Regole e conteggi: niente interfaccia qui dentro, solo funzioni pure.
//
// Gioco:   { id, nome, squadre: 0 | 2..6, schema, punti: [..], segreti: punti per obiettivo (0 = no),
//            bonus: [{ nome, valore }] }
// Partita: { gioco, giocatori: [id], squadre: [[id]] | null, obiettivi: [{ giu: id, su: id }] | null,
//            arrivo: [[unità]], bonus: [{ id: quantità }] }
// Un'"unità" è chi occupa un posto in classifica: un giocatore o una squadra (indice).
// arrivo è una lista di gruppi: più unità nello stesso gruppo sono a pari merito.

export const SCHEMI = {
  equilibrata: 'Equilibrata',
  vertice: 'Premia il vertice',
  scalare: 'A scalare',
  vincitore: 'Solo chi vince',
};

const scala = (massimo, n) =>
  Array.from({ length: n }, (_, i) => (n < 2 ? massimo : Math.round((massimo * (n - 1 - i)) / (n - 1))));

/**
 * Punti per posto proposti per n giocatori (o n squadre).
 * Tutti gli schemi stanno sulla stessa scala (chi vince prende 3-5 punti), così
 * giochi diversi pesano in modo simile sul torneo. Nei giochi a squadre con bonus
 * la vittoria vale meno, perché il resto dei punti arriva dai bonus.
 */
export function proponiPunti(schema, n, { squadre = false, bonus = false } = {}) {
  if (schema === 'vincitore') return [squadre && bonus ? 2 : 4, ...Array(n - 1).fill(0)];
  if (schema === 'scalare') return scala(squadre ? 4 : 5, n);
  if (schema === 'vertice') {
    if (n <= 4) return [[5], [5, 0], [5, 2, 0], [5, 3, 1, 0]][n - 1];
    return [5, 3, 2, ...Array(n - 4).fill(1), 0];
  }
  if (squadre && bonus) return scala(n <= 3 ? 2 : 3, n);
  if (squadre && n === 2) return [3, 1];
  if (n <= 3) return [[4], [4, 1], [4, 2, 1]][n - 1];
  const due = Math.ceil((n - 2) / 2);
  return [4, 3, ...Array(due).fill(2), ...Array(n - 2 - due).fill(1)];
}

/** Punti validi per n unità: scritti a mano, oppure ricalcolati su quanti giocano davvero. */
export function tabella(gioco, n) {
  if (gioco.schema === 'mano') return Array.from({ length: n }, (_, i) => gioco.punti[i] ?? 0);
  return proponiPunti(gioco.schema, n, { squadre: gioco.squadre > 0, bonus: gioco.bonus.length > 0 });
}

/** Punti che separano il massimo dal minimo ottenibile, bonus esclusi: è il peso del gioco. */
export function peso(gioco, nGiocatori) {
  const t = tabella(gioco, gioco.squadre || nGiocatori);
  return Math.max(...t) - Math.min(...t) + 2 * gioco.segreti;
}

export function mescola(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Per ogni giocatore: chi deve finire in fondo (giu) e chi in cima (su).
 * Mai sé stessi, mai la stessa persona due volte. Ognuno è bersaglio di un
 * solo "giu" e di un solo "su", così nessuno si ritrova tutti contro.
 * Servono almeno 3 giocatori.
 */
export function assegnaObiettivi(ids) {
  for (;;) {
    const giu = mescola(ids);
    const su = mescola(ids);
    if (ids.every((g, i) => giu[i] !== g && su[i] !== g && giu[i] !== su[i])) {
      return ids.map((_, i) => ({ giu: giu[i], su: su[i] }));
    }
  }
}

const conRango = (righe) => {
  righe.sort((a, b) => b.totale - a.totale);
  for (const r of righe) r.rango = 1 + righe.filter((x) => x.totale > r.totale).length;
  return righe;
};

/** Una riga per giocatore, dal totale più alto, con il dettaglio di ogni punto. */
export function calcolaPartita(partita) {
  const { gioco, giocatori, squadre, obiettivi, arrivo } = partita;
  const n = arrivo.flat().length;
  const punti = tabella(gioco, n);

  // A pari merito si prendono i punti del posto migliore; i posti occupati si saltano.
  const posti = new Map(); // id giocatore -> { primo, ultimo }
  let primo = 1;
  for (const gruppo of arrivo) {
    for (const u of gruppo) {
      for (const id of squadre ? squadre[u] : [giocatori[u]]) {
        posti.set(id, { primo, ultimo: primo + gruppo.length - 1 });
      }
    }
    primo += gruppo.length;
  }

  const righe = giocatori.map((id, i) => {
    const posto = posti.get(id).primo;
    const voci = [{ tipo: 'posto', posto, punti: punti[posto - 1] }];
    if (obiettivi) {
      const { giu, su } = obiettivi[i];
      const giuOk = posti.get(giu).ultimo > n - 2;
      const suOk = posti.get(su).primo <= 2;
      voci.push(
        { tipo: 'giu', chi: giu, posto: posti.get(giu).primo, ok: giuOk, punti: giuOk ? gioco.segreti : 0 },
        { tipo: 'su', chi: su, posto: posti.get(su).primo, ok: suOk, punti: suOk ? gioco.segreti : 0 });
    }
    gioco.bonus.forEach((b, k) => {
      const quanti = partita.bonus[k]?.[id] ?? 0;
      voci.push({ tipo: 'bonus', nome: b.nome, quanti, punti: quanti * b.valore });
    });
    return { id, posto, voci, totale: voci.reduce((s, v) => s + v.punti, 0) };
  });
  righe.sort((a, b) => a.posto - b.posto);
  return conRango(righe);
}

/** Classifica generale: somma delle partite concluse. */
export function classificaTorneo(torneo) {
  const totali = new Map(torneo.giocatori.map((g) => [g.id, { id: g.id, totale: 0, partite: 0 }]));
  for (const p of torneo.partite) {
    if (p.fase !== 'finita') continue;
    for (const r of calcolaPartita(p)) {
      const t = totali.get(r.id);
      t.totale += r.totale;
      t.partite += 1;
    }
  }
  return conRango([...totali.values()]);
}
