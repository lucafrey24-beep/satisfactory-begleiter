# Satisfactory Begleiter

Web-App, die neben Satisfactory läuft: Spielstand (`.sav`) laden, Ziel wählen, Schritt für Schritt ans Ziel.

- **Weg:** Aus dem Spielstand und deinem Ziel entsteht eine Reihenfolge: was automatisieren, was freischalten, was abliefern. Nach dem nächsten Laden rücken die Schritte weiter.
- **Forschungsplan:** ordnet jede offene MAM-Forschung der frühesten sinnvollen Stelle im Weg zu und rechnet ihr Material auf die Schritte drauf. Umfang wählbar, einzelne Forschungen zu- und abschaltbar.
- **Planer:** rechnet nur mit freigeschalteten Rezepten, auf Wunsch mit deinem vorhandenen Überschuss.
- **Fabrik:** Karte, Engpässe mit Ursache, Standorte, Bilanz je Teil.
- **Strom:** Netzreserve, Generatoren, Züge, Drohnen, Lkw.

Alles läuft im Browser, der Spielstand wird nirgendwohin hochgeladen.

**Live:** https://lucafrey24-beep.github.io/satisfactory-begleiter/

Auf dem Handy öffnen und „Zum Home-Bildschirm“ wählen, dann startet der Begleiter wie eine App, auch offline. Ziele und Auswertung liegen nur auf dem jeweiligen Gerät.

## Veröffentlichen

Einmalig: Settings > Pages > Branch `main`, Ordner `/ (root)`. Danach reicht ein Push nach `main`. Bei jeder Änderung `CACHE` in `sw.js` erhöhen.

## Lokal starten

```sh
python3 -m http.server 8000
```

## Gestaltung

Designsystem „Luca & Claude“: Roboto, fast schwarzer Grund, HGS-Grün `#00703a` als Fläche, Mint `#5fe39a` für Kennzahlen, Bernstein nur für Warnungen. Rauten und Gate-Linie stammen aus der PEP-Demo, Tab-Leiste, Sheets und Rückgängig-Hinweise aus SATZ und PFAD. Bewegung: 150 bis 250 ms, Ausblenden 20 % kürzer, kein Federn.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/app.js` | Oberfläche |
| `js/core.js` | Auswertung: Bilanz, Standorte, Engpässe, Ziele, Weg (`route`) |
| `js/research.js` | Forschung: Voraussetzungen, Nutzen, Wichtigkeit |
| `js/planner.js` | Rechenkern des Planers (dualer Simplex) |
| `js/extract.js`, `js/worker.js` | Spielstand auslesen |
| `js/data.json` | Spieldaten, erzeugt mit `tools/build_data.py` |

`npm test` prüft Rechenkern und Auswertung.

## Grenzen

- Spieldaten haben den Stand 1.0. Teile und Maschinen aus Mods zählen nicht mit.
- Die Reinheit der Vorkommen steht nur in zufällig verteilten Welten (ab 1.2) im Spielstand. Sonst rechnet die App mit „normal“, bis du sie setzt.
- Die Voraussetzungen im Forschungsbaum fehlen in den Spieldaten. Sie sind abgeleitet und an fünf Spielständen geprüft (71 von 87 belegt).
- Kostenfaktoren aus den Spielmodi von 1.2 werden nicht berücksichtigt.

---

Inoffizielles Fanprojekt, nicht mit Coffee Stain Studios verbunden. Fremde Bestandteile: siehe [THIRD_PARTY.md](THIRD_PARTY.md).
