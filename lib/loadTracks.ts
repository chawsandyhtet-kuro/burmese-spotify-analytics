import Papa from "papaparse";

export interface TrackRow {
  id: string;
  rank: number;
  chartLabel: string;
  title: string;
  artist: string;
  album: string;
  releaseYear: string;
  popularity: number;
  durationMin: string;
  bpm: number;
  camelot: string;
  energy: number;
  danceability: number;
  acoustic: number;
  valence: number;
  genre: string;
}

const PLAYLIST_FILES = [
  { file: "/data/top_2026.csv", label: "Top 100 (2026)" },
  { file: "/data/burmese_top_100.csv", label: "Top 100 (2025)" },
  { file: "/data/Burmese Pop Mix.csv", label: "Top 100 (2024)" },
];

function getField(row: Record<string, string>, candidates: string[]): string {
  const normalizedMap: Record<string, string> = {};
  for (const [key, val] of Object.entries(row)) {
    const cleanKey = key.replace(/^\uFEFF/, "").trim().toLowerCase();
    normalizedMap[cleanKey] = (val || "").trim();
  }
  for (const c of candidates) {
    const match = normalizedMap[c.toLowerCase()];
    if (match) return match;
  }
  return "";
}

function normalizePercent(raw: string, fallback: number): number {
  const n = Number(raw);
  if (isNaN(n) || raw === "") return fallback;
  return Math.round(n <= 1 ? n * 100 : n);
}

export async function fetchBurmeseTracks(): Promise<TrackRow[]> {
  const allTracks: TrackRow[] = [];

  for (const source of PLAYLIST_FILES) {
    try {
      const res = await fetch(encodeURI(source.file));
      if (!res.ok) continue;
      const csvText = await res.text();

      const parsed = Papa.parse<Record<string, string>>(csvText, {
        header: true,
        skipEmptyLines: true,
      });

      parsed.data.forEach((row, idx) => {
        const title =
          getField(row, ["song", "track name", "name", "title"]) || "Unknown Track";
        const artist =
          getField(row, ["artist", "artist name(s)", "artists"]) || "Unknown Artist";
        const album = getField(row, ["album", "album name"]);
        const rawDate = getField(row, ["album date", "release date", "year"]);
        const yearMatch = rawDate.match(/\b(19|20)\d{2}\b/);
        const releaseYear = yearMatch ? yearMatch[0] : "2024";

        const pop = Number(getField(row, ["popularity"]) || 0);
        const bpm = Math.round(Number(getField(row, ["bpm"]) || 115));
        const camelot = getField(row, ["camelot"]) || "8A";
        const energy = normalizePercent(getField(row, ["energy"]), 65);
        const danceability = normalizePercent(
          getField(row, ["dance", "danceability"]),
          68
        );
        const acoustic = normalizePercent(getField(row, ["acoustic"]), 32);
        const valence = normalizePercent(getField(row, ["valence"]), 52);

        const rawGenre = getField(row, ["genres", "genre"]);
        const genre = rawGenre ? rawGenre.split(",")[0].trim() : "Burmese Pop";
        const durationMin = getField(row, ["duration"]) || "3:30";

        allTracks.push({
          id: `${source.label}-${idx + 1}`,
          rank: idx + 1,
          chartLabel: source.label,
          title,
          artist,
          album,
          releaseYear,
          popularity: pop,
          durationMin,
          bpm,
          camelot,
          energy,
          danceability,
          acoustic,
          valence,
          genre,
        });
      });
    } catch {
      // Skip if optional CSV file is missing
    }
  }

  return allTracks;
}