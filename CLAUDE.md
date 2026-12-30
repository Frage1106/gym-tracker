# Gym Tracker

Persönliche PWA für Krafttraining (Muskelaufbau, 3–4 Einheiten/Woche).
Ein Nutzer, Bedienung fast nur am Handy, während des Trainings.

## Stack
- React, TypeScript, Vite, Tailwind
- Dexie (IndexedDB) für alle Daten
- vite-plugin-pwa: installierbar, komplett offline nutzbar
- Kein Backend, kein Login in V1

## Bedienung
- Mobile first, Zielbreite 390 px, Bedienung mit dem Daumen
- Touch-Flächen mindestens 48 px, Navigation unten
- Zahlentastatur bei Gewicht und Wiederholungen, Komma erlauben
- Dark Mode, hoher Kontrast, Oberfläche auf Deutsch
- Einen Satz eintragen: maximal 3 Taps, wenn die Werte vom letzten Mal passen

## Bereiche
1. Heute: anstehende Einheit starten, Sätze eintragen
2. Woche: Mo–So, geplante und erledigte Einheiten, Sätze pro Muskelgruppe
3. Plan: Trainingstage und Übungen anlegen, ändern, sortieren
4. Statistiken: Trainings, Dauer, Kilogramm und Übungen für Woche, Monat, Jahr oder gesamt, Gewichtsverlauf pro Übung

## Datenmodell
- Exercise: Name, Muskelgruppe
- PlanDay: Name, Wochentag, Reihenfolge
- PlanExercise: PlanDay, Exercise, Aufwärmsätze, Arbeitssätze, Pause
- Session: Datum, PlanDay, Start, Ende, Körpergewicht, Notiz
- SetEntry: Session, Exercise, Satznummer, Gewicht in kg, Wdh., Notiz

## Regeln
- Jeden Satz sofort speichern. Reload oder App-Wechsel darf nichts löschen.
- Werte der letzten Einheit neben jedem Satz anzeigen und vorausfüllen
- Planänderungen dürfen alte Einheiten nicht verändern
- Schemaänderungen nur über Dexie-Migrationen, nie Daten löschen
- JSON-Export und -Import als Backup
- Logik testen, vor jedem Commit Tests und Build ausführen
- Einfach halten, keine Features ohne Rückfrage
