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
- **"Cos'è questo addebito?"**: cerca per nome, importo (`9,99`), categoria o metodo di pagamento.
- **Backup**: menu ⋯ → Esporta/Importa (file JSON).

I dati sono salvati **solo nel browser del dispositivo** (localStorage): non c'è nessun server.
Telefono e PC hanno quindi dati separati; usa esporta/importa per spostarli o fare un backup.

## Avvio

```bash
npm install
npm run dev
```

Apri http://localhost:5173. Dal telefono sulla stessa rete Wi-Fi usa l'indirizzo "Network"
che Vite stampa nel terminale.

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
