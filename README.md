# Satisfactory Begleiter

Web-App, die neben Satisfactory läuft: Spielstand (`.sav`) hochladen, passende Ziele auswählen, Produktion planen.

- **Ziele** aus dem Spielstand: Weltraumaufzug, Meilensteine, Engpässe, Strom, fehlende Automatisierung, MAM. Nach dem nächsten Upload erkennt die App, was erledigt ist.
- **Planer** nur mit freigeschalteten Rezepten, auf Wunsch mit deinem vorhandenen Überschuss.
- **Fabrik** mit Karte, Standorten, Ursachen für Stillstand und Bilanz je Teil.
- **Strom und Transport**: Netzlast, Generatoren, Züge, Drohnen, Lkw.

Alles läuft im Browser, der Spielstand wird nirgendwohin hochgeladen.

## Online stellen

Settings → Pages → Branch `main`, Ordner `/docs` → Save. Danach läuft die App unter `https://lucafrey24-beep.github.io/satisfactory-begleiter/`.

## Lokal starten

```sh
cd docs && python3 -m http.server 8000
```

## Aufbau

| Datei | Aufgabe |
|---|---|
| `docs/app.js` | Oberfläche |
| `docs/core.js` | Auswertung: Bilanz, Standorte, Engpässe, Ziele |
| `docs/planner.js` | Rechenkern des Planers (dualer Simplex) |
| `docs/extract.js`, `docs/worker.js` | Spielstand auslesen |
| `docs/data.json` | Spieldaten, erzeugt mit `tools/build_data.py` |

`npm test` prüft Rechenkern und Auswertung.

## Grenzen

- Spieldaten haben den Stand 1.0. Teile und Maschinen aus Mods zählen nicht mit.
- Die Reinheit der Vorkommen steht nur in zufällig verteilten Welten (ab 1.2) im Spielstand. Sonst rechnet die App mit „normal“, bis du sie setzt.
- Kostenfaktoren aus den Spielmodi von 1.2 werden nicht berücksichtigt.

---

Inoffizielles Fanprojekt, nicht mit Coffee Stain Studios verbunden. Fremde Bestandteile: siehe [THIRD_PARTY.md](THIRD_PARTY.md).
