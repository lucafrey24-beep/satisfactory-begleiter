# Satisfactory Begleiter

Web-App, die neben Satisfactory läuft: Spielstand (`.sav`) hochladen, passende Ziele auswählen, Produktion planen.

- **Ziele** aus dem Spielstand: Weltraumaufzug, Meilensteine, Engpässe, Strom, fehlende Automatisierung, MAM. Nach dem nächsten Upload erkennt die App, was erledigt ist.
- **Planer** nur mit freigeschalteten Rezepten, auf Wunsch mit deinem vorhandenen Überschuss.
- **Fabrik** mit Karte, Standorten, Ursachen für Stillstand und Bilanz je Teil.
- **Strom und Transport**: Netzlast, Generatoren, Züge, Drohnen, Lkw.

Alles läuft im Browser, der Spielstand wird nirgendwohin hochgeladen.

**Live:** https://lucafrey24-beep.github.io/satisfactory-begleiter/

Auf dem Handy öffnen und „Zum Home-Bildschirm“ wählen, dann startet der Begleiter wie eine App, auch offline. Ziele und Auswertung liegen nur auf dem jeweiligen Gerät.

## Veröffentlichen

Einmalig: Settings > Pages > Branch `main`, Ordner `/ (root)`. Danach reicht ein Push nach `main`. Bei jeder Änderung `CACHE` in `sw.js` erhöhen.

## Lokal starten

```sh
python3 -m http.server 8000
```

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/app.js` | Oberfläche |
| `js/core.js` | Auswertung: Bilanz, Standorte, Engpässe, Ziele |
| `js/planner.js` | Rechenkern des Planers (dualer Simplex) |
| `js/extract.js`, `js/worker.js` | Spielstand auslesen |
| `js/data.json` | Spieldaten, erzeugt mit `tools/build_data.py` |

`npm test` prüft Rechenkern und Auswertung.

## Grenzen

- Spieldaten haben den Stand 1.0. Teile und Maschinen aus Mods zählen nicht mit.
- Die Reinheit der Vorkommen steht nur in zufällig verteilten Welten (ab 1.2) im Spielstand. Sonst rechnet die App mit „normal“, bis du sie setzt.
- Kostenfaktoren aus den Spielmodi von 1.2 werden nicht berücksichtigt.

---

Inoffizielles Fanprojekt, nicht mit Coffee Stain Studios verbunden. Fremde Bestandteile: siehe [THIRD_PARTY.md](THIRD_PARTY.md).
