# I miei abbonamenti

Web app (PWA) per tenere traccia degli abbonamenti: quanto costano, ogni quanto si rinnovano,
quando arriva il prossimo addebito e con quale metodo di pagamento.

## Funzioni

- **Panoramica**: spesa mensile e annuale, addebiti dei prossimi 30 giorni (in rosso entro 2 giorni,
  in arancione entro 7), spesa mensile per categoria.
- **Abbonamenti**: nome, importo, frequenza (settimanale → annuale), prossimo rinnovo, metodo di
  pagamento, categoria, note e link per disdire. I rinnovi successivi si calcolano da soli.
- **Sconti**: per un abbonamento scontato indichi il prezzo pieno e la data di fine sconto (inclusa).
  Gli addebiti successivi passano da soli al prezzo pieno; la panoramica mostra il risparmio attuale
  e gli sconti che scadono nei prossimi 60 giorni con il rincaro previsto.
- **Archivio**: gli abbonamenti disattivati restano consultabili e si possono riattivare.
- **Spese**: le spese generiche (spesa, bollette, carburante…) con data, importo, categoria e metodo di
  pagamento. Vista per mese con totale, confronto col mese prima e ripartizione per categoria.
  Le categorie delle spese sono un elenco separato da quello degli abbonamenti.
- **Storico**: tutti i pagamenti, abbonamenti e spese insieme, raggruppati per mese. Filtri per tipo,
  categoria e metodo di pagamento, grafico degli ultimi 12 mesi (tocca un mese per filtrarlo),
  esportazione in CSV per Excel. Ogni pagamento si può correggere o eliminare.
- **Pagamenti automatici**: a ogni apertura l'app registra nello storico gli addebiti degli abbonamenti
  arrivati nel frattempo, con il prezzo valido in quel giorno (sconti compresi). Gli importi registrati
  non cambiano più: modificare un abbonamento vale solo per il futuro, e un pagamento eliminato non
  ricompare. Il campo "Primo addebito" dell'abbonamento dice da quando registrare; per gli abbonamenti
  inseriti prima di questa funzione lo storico parte dal 1° gennaio. Eliminando un abbonamento,
  i suoi pagamenti restano nello storico.
- **Panoramica**: speso finora nel mese (abbonamenti + spese), previsto a fine mese, mese scorso.
- **"Cos'è questo addebito?"**: cerca per nome, importo (`9,99`), categoria o metodo di pagamento,
  sia tra gli abbonamenti sia nello storico.
- **Backup**: menu ⋯ → Esporta/Importa (file JSON, contiene abbonamenti e storico). I backup della
  versione precedente si importano ancora. Se l'ultimo backup ha più di 30 giorni compare un promemoria.

I dati sono salvati **solo nel browser del dispositivo** (localStorage): non c'è nessun server.
Telefono e PC hanno quindi dati separati; usa esporta/importa per spostarli o fare un backup.

## Avvio

```bash
npm install
npm run dev
```

Apri http://localhost:5173. Dal telefono sulla stessa rete Wi-Fi usa l'indirizzo "Network"
che Vite stampa nel terminale.

## Test

```bash
npm test
```

I test (Vitest) coprono il calcolo dei rinnovi, la registrazione automatica dei pagamenti,
il formato dei dati e il CSV.

## Online

L'app è pubblicata su **https://lucazanfrisco.github.io/abbonamenti/** (GitHub Pages, branch `gh-pages`).
Per pubblicare una nuova versione dopo una modifica:

```bash
npm run deploy
```

## Versione installabile (PWA)

```bash
npm run build
npm run preview
```

La cartella `dist/` si può pubblicare su qualsiasi hosting statico (Netlify, Vercel, GitHub Pages…).
Da lì, su iPhone: Safari → Condividi → "Aggiungi alla schermata Home".
L'installazione e il funzionamento offline richiedono HTTPS (o localhost).
