# Kneipe — Open-Source Offline-Kartenspiele (Skat, Schafkopf & Doppelkopf)

**Kneipe** ist eine 100 % offline-fähige, datenschutzfreundliche Open-Source-App für Webbrowser, iOS und Android mit **Skat (ISkO)**, **Schafkopf** und **Doppelkopf** — inklusive lokalem Regel-Wizard für alle drei Spiele.

- **Live spielen (GitHub Pages):** https://werne78.github.io/Kneipe/

## Features

- **3 Klassiker in einer App:** Startbildschirm zur Auswahl zwischen **Skat** (3 Spieler, ISkO), **Schafkopf** (4 Spieler, Sauspiel mit Rufsau, Wenz & Farbsolo) und **Doppelkopf** (4 Spieler, 48 Karten, Re/Kontra, Dullen, Fuchs & Karlchen).
- **Interaktiver Regel-Wizard:** Geführter 5-Schritte-Lernmodus für alle drei Spiele direkt von der Startseite (und jederzeit im Spiel über `?`) — mit echten Beispielkarten aus dem gewählten Blatt.
- **100 % Open-Source (MIT):** Code, Build-Tooling und zwei umschaltbare vektorbasierte Kartenblätter: **Deutsches Blatt (Altenburger Stil, MIT/CC0)** sowie **Französisches Blatt (`nikku/skaat-deck`, MIT / Public Domain)**.
- **Offizielle ISkO-Regeln:** Korrektes Reizen (Vorhand / Mittelhand / Hinterhand), Bedienpflicht, Trumpfhierarchie, Spitzen (*Mit/Ohne*), Überreizen-Abrechnung, Farbspiel, Grand und Null (inkl. Hand, Schneider, Schwarz, Ouvert).
- **Kontextbezogene Regelerklärungen im Spiel:**
  - Antippen einer nicht spielbaren Karte erklärt konkret anhand der aktuellen Hand und des Stichs, *warum* sie nicht erlaubt ist (inkl. Sonderfall „Unter ist Trumpf").
  - Interaktiver Reizwert- & Abrechnungs-Erklärer direkt bei der Spielansage und am Spielende.
- **Lokale Spiel-KI in 3 Stufen (Web Worker):**
  - *Einsteiger*, *Fortgeschritten* und *Stark* (Monte-Carlo / PIMC + exakter Alpha-Beta-Endspiel-Solver) — läuft komplett lokal ohne Server und ohne Schummeln.
- **Spielkomfort:** Spielbare Karten hervorheben (abschaltbar), letzten Stich einsehen (ISkO-konform), „Rest gehört mir" (Solver-geprüft) / Aufgeben, lokale fortlaufende Skat-Punkteliste.
- **100 % Offline & Zero Tracking:** Keine Server-Anfragen, keine externen CDNs/Fonts, keine Telemetrie, strikte Content-Security-Policy und PWA-Offline-Caching.

## Entwicklung

```bash
npm install
npm run dev
```

### Tests

```bash
# Unit- & KI-Simulationstests (Vitest)
npm test

# Produktions-Build
npm run build

# Ende-zu-Ende-Tests (Playwright)
npm run test:e2e
```

## Mobile-Builds (iOS & Android mit Capacitor)

```bash
npm run build:mobile
npx cap add android   # bzw. ios
npx cap sync
npx cap open android  # bzw. ios
```

## Lizenz

Veröffentlicht unter der [MIT-Lizenz](./LICENSE). Siehe [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) für verwendete Open-Source-Bibliotheken.
