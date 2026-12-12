# Dopamine Schedule & Quiz (English Edition)

[中文](README.md)

A static, zero-backend semester timetable and interactive medical/CS quiz studio built with pure HTML/CSS/JS, PWA offline caching, and `.ics` calendar export.

![Timetable: one tap from everyday mode into Showcase Mode, then swiping between weeks (sample data)](docs/demo-en.gif)

![Timetable with the live class indicator, and the Study Studio home page (sample data)](docs/screenshot-en.png)

**Live demo:** [schedule.tsibec.com/en/](https://schedule.tsibec.com/en/) (English) · [schedule.tsibec.com](https://schedule.tsibec.com/) (Chinese). All classes, exams and questions are made-up samples. Open the settings button at the top right and start **Showcase Mode** for the WebGL effects.

The English edition lives in `site/en/` of this repository, next to the Chinese edition in `site/`. It keeps its own offline cache and its own study progress (stored under `en:` keys), and shares `fonts/`, `icons/` and `study-img/` with the Chinese site.

中文说明见 [README.md](README.md)。

## Features

- **Timetable (`site/en/index.html`)**: Week-grid & agenda views, live "happening now" indicator, exam countdowns, and one-click `.ics` calendar subscription (`calendar.ics`).
- **Quiz Studio (`site/en/study.html`)**: Multiple-choice, short-answer, flashcards, spaced-repetition review queue, and interactive knowledge graph (`study-data/`).
- **Zero-backend PWA**: Works completely offline after first load (`sw.js`, `pwa-v4.js`).

## Local Preview

```bash
python3 -m http.server 8080 --directory site
```

Then open http://localhost:8080/en/ (timetable) and http://localhost:8080/en/study.html (Study Studio).

## License

MIT License (see `LICENSE`).
