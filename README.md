# Zugzwang – Schach-Website

Schach gegen den Bot, gegen Freunde und Gegner online, mit Eröffnungstrainer, Hilfsmodus und Ratings.

**Stack:** React 19 + Vite + TypeScript · [chess.js](https://github.com/jhlywa/chess.js) (Regeln) ·
[react-chessboard](https://github.com/Clariity/react-chessboard) (Brett) · [Stockfish 19](https://github.com/nmrugg/stockfish.js) (WASM, Bot & Analyse) ·
Firebase (Auth, Firestore, Hosting)

## Loslegen

```bash
npm install      # kopiert auch die Stockfish-Engine nach public/engine
npm run dev      # http://localhost:5173
npm run build    # Produktions-Build nach dist/
```

## Ordnerstruktur

```
src/
  app/                Layout (Sidebar), Startseite
  components/board/   GameBoard (Brett mit Klick- & Drag-Zügen), MoveList, PlayerBar
  components/ui/      Buttons, Platzhalter
  engine/             Stockfish-Wrapper (bestMove, analyse) + Bot-Stufen
  game/               useChessGame (Zugliste + Cursor, Zurücknehmen, Verzweigen), Material
  lib/firebase.ts     Firebase-Init (optional über .env)
  features/
    play-bot/         Spiel gegen den Bot ✅
    assistant/        Hilfsmodus (Pins, Drohungen, Zugwarnungen) – Erweiterungspunkt vorhanden
    openings/         Eröffnungstrainer – Datenmodell vorhanden
    multiplayer/      Online-Partien ✅ Einladungslink, Freundesliste, Partiesuche, Bedenkzeit, Remis/Aufgabe/Revanche
    ratings/          Elo-Funktionen, Profilseite
    auth/             Google-Login und Gast-Login über Firebase, Profil (users/{uid})
```

Jedes Feature ist ein eigener Ordner und kann unabhängig weiterentwickelt werden.
Gemeinsame Bausteine: `useChessGame`, `GameBoard`, `getEngine()`.

## Firebase einrichten (Login, Online-Partien, Hosting)

1. In der [Firebase Console](https://console.firebase.google.com) ein Projekt anlegen.
2. Web-App hinzufügen, die Konfiguration in `.env` eintragen (Vorlage: `.env.example`).
3. Authentication → Anbieter **Google** und **Anonym** (für Gäste) aktivieren. Firestore-Datenbank anlegen.
   Unter Authentication → Einstellungen → Autorisierte Domains die eigene Domain eintragen.
4. Deploy:
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase use --add          # Projekt auswählen
   npm run build && firebase deploy
   ```

## Online-Modus lokal testen (Firebase Emulator)

Braucht Java 25 oder neuer (für die Firebase-Emulatoren).

```bash
npm run emulators       # Auth + Firestore lokal (Terminal 1)
npm run dev:emulators   # App gegen die Emulatoren (Terminal 2)
npm run test:rules      # Tests der Firestore-Regeln
```

Zum Ausprobieren zwei Browserfenster öffnen (eins davon privat) und jeweils als Gast anmelden.

**Ohne eigenen Server:** Alle Schreibzugriffe kommen vom Browser, `firestore.rules` prüft Zugreihenfolge,
Uhren und Partie-Ende. Die Legalität eines Zuges prüft der Client (chess.js); wer sehr gezielt
schummeln will, könnte das umgehen. Für mehr Sicherheit ließe sich später eine Cloud Function ergänzen.

## Lizenz-Hinweis

Stockfish steht unter der GPLv3 (siehe `public/engine/COPYING.txt`). Die Engine wird unverändert als
separate Datei ausgeliefert.
