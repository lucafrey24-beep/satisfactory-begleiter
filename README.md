# Satisfactory Begleiter

Web-App, die neben Satisfactory läuft: Spielstand (`.sav`) hochladen, passende Ziele auswählen, Produktion planen.

## Stand

- [x] Rechenkern des Produktionsplaners (`site/planner.js`)
- [ ] Spieldaten (Rezepte, Meilensteine, Rohstoffvorkommen)
- [ ] Spielstand im Browser auslesen
- [ ] Auswählbare Ziele auf Basis des Spielstands
- [ ] Fabrikübersicht
- [ ] Strom und Logistik

## Rechenkern

`Planner.plan({ recipes, targets, supply, rawCost })` wählt Rezepte so, dass die Zielmengen pro Minute erreicht werden und möglichst wenig Rohstoffe und Maschinen nötig sind. Vorhandene Überschüsse lassen sich über `supply` einrechnen. Nebenprodukte stehen in `extra`, Teile ohne verfügbares Rezept in `missing`.

## Tests

```sh
npm test
```

Benötigt nur Node.js, keine weiteren Pakete.

---

Inoffizielles Fanprojekt, nicht mit Coffee Stain Studios verbunden.
