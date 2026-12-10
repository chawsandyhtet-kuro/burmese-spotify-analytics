# Myanmar Pulse — Burmese Spotify Audio Analytics

An interactive glassmorphism bento dashboard analyzing Myanmar's Top 100 Spotify charts across **2024, 2025, and 2026** (240+ tracks) with real-time audio telemetry, popularity ranking, and Light/Dark mode support.

**Live Demo:** [https://myanmar-spotify-analytics.vercel.app](https://myanmar-spotify-analytics.vercel.app)

## Features
- **Multi-Chart Telemetry:** Switch seamlessly across `ALL CHARTS`, `Top 100 (2026)`, `Top 100 (2025)`, and `Top 100 (2024)`.
- **Track Spotlight & Radial Index:** Automatically highlights the #1 highest-popularity track in the active view with a circular Spotify popularity gauge, Camelot harmonic key, BPM, energy, danceability, and mood (valence).
- **Sonic DNA Radar Comparison:** Compares any selected track's audio profile directly against the active playlist average.
- **Interactive Vibe Controls & Sorting:** Filter by mood chips (`#HighEnergy`, `#DanceVibe`, `#ChillAcoustic`), minimum Energy/Popularity sliders, clickable artist bars, and multi-metric sorting (`Top to Lowest`, `Lowest to Top`, `Energy`, `BPM`, `Newest Release`).
- **Burmese Unicode Typography Support:** Tuned vertical line-height spacing so stacked Burmese script vowels and subjoined consonants render cleanly without clipping.

## Tech Stack
- **Framework:** Next.js (App Router), React, TypeScript
- **Styling:** Tailwind CSS (Frosted Glassmorphism Bento UI + Light/Dark Theme)
- **Data & Charts:** Recharts, PapaParse, Lucide React

## Run Locally
```bash
npm install
npm run dev
