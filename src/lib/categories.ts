export const DEFAULT_CATEGORIES = [
  'Streaming',
  'Musica',
  'Software',
  'Cloud',
  'Telefonia e internet',
  'Palestra e sport',
  'Giornali e riviste',
  'Gaming',
  'Assicurazioni',
  'Casa',
  'Altro',
]

export const UNCATEGORIZED = 'Senza categoria'

/** Colore stabile per categoria, così la stessa categoria ha sempre lo stesso colore. */
export function categoryHue(category: string): number {
  let hash = 0
  for (const ch of category || UNCATEGORIZED) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  return Math.abs(hash) % 360
}

/** Categorie delle spese generiche: un elenco separato da quello degli abbonamenti. */
export const DEFAULT_EXPENSE_CATEGORIES = [
  'Spesa alimentare',
  'Casa e bollette',
  'Trasporti e carburante',
  'Ristoranti e bar',
  'Salute',
  'Abbigliamento',
  'Svago',
  'Viaggi',
  'Regali',
  'Istruzione',
  'Altro',
]
