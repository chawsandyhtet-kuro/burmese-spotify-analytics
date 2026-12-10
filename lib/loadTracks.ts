import Papa from "papaparse";

export interface TrackRow {
  id: string;
  year: string;
  rank: number;
  title: string;
  artist: string;
  album: string;
  genre: string;
  popularity: number;
  tempo: number;
  energy: number;
  danceability: number;
  valence: number;
  acousticness: number;
  keyLabel: string;
  durationMin: string;
  spotifyId?: string;
}

const FILES = [
  { year: "2026", path: "/data/2026.csv" },
  { year: "2025", path: "/data/2025.csv" },
  { year: "2024", path: "/data/2024.csv" },
];

const PITCH_CLASSES = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];

function formatDuration(msRaw: string | undefined): string {
  const ms = Number(msRaw);
  if (!ms || Number.isNaN(ms)) return "3:30";
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatKey(keyRaw: string | undefined, modeRaw: string | undefined): string {
  const k = Number(keyRaw);
  if (Number.isNaN(k) || k < 0 || k > 11) return "KEY —";
  const pitch = PITCH_CLASSES[k];
  const mode = Number(modeRaw) === 0 ? "Min" : "Maj";
  return `${pitch} ${mode}`;
}

function normalizePercent(val: string | undefined): number {
  const num = Number(val);
  if (Number.isNaN(num)) return 0;
  return num <= 1 ? Math.round(num * 100) : Math.round(num);
}

function extractSpotifyId(row: Record<string, string>): string | undefined {
  const raw =
    row["Spotify ID"] ||
    row["Track ID"] ||
    row["Track URI"] ||
    row["Track URL"] ||
    row["External URLs"] ||
    row["URI"] ||
    "";
  const match = raw.match(
    /(?:spotify:track:|track\/|^)([a-zA-Z0-9]{22})(?:[?&#]|$)/
  );
  return match ? match[1] : undefined;
}

export async function loadAllTracks(): Promise<TrackRow[]> {
  const allTracks: TrackRow[] = [];

  for (const file of FILES) {
    try {
      const res = await fetch(file.path);
      if (!res.ok) continue;
      const csvText = await res.text();

      const parsed = Papa.parse<Record<string, string>>(csvText, {
        header: true,
        skipEmptyLines: true,
      });

      parsed.data.forEach((row, index) => {
        const title =
          row["Track Name"] || row["Title"] || row["Name"] || row["Song"] || "";
        const artist =
          row["Artist Name(s)"] ||
          row["Artist"] ||
          row["Artists"] ||
          "Unknown Artist";

        if (!title.trim()) return;

        allTracks.push({
          id: `${file.year}-${index}-${title.slice(0, 12)}`,
          year: file.year,
          rank: index + 1,
          title: title.trim(),
          artist: artist.replace(/;/g, ", ").trim(),
          album: (row["Album Name"] || row["Album"] || title).trim(),
          genre: (
            row["Genres"]?.split(",")[0] ||
            row["Genre"] ||
            "Burmese Pop"
          )
            .trim()
            .toUpperCase(),
          popularity: Math.round(Number(row["Popularity"] || 0)),
          tempo: Math.round(Number(row["Tempo"] || row["BPM"] || 115)),
          energy: normalizePercent(row["Energy"]),
          danceability: normalizePercent(row["Danceability"]),
          valence: normalizePercent(row["Valence"]),
          acousticness: normalizePercent(row["Acousticness"]),
          keyLabel: `${formatKey(row["Key"], row["Mode"])} · ${file.year}`,
          durationMin: formatDuration(
            row["Duration (ms)"] || row["Duration_ms"]
          ),
          spotifyId: extractSpotifyId(row),
        });
      });
    } catch (err) {
      console.error(`Failed loading ${file.path}:`, err);
    }
  }

  return allTracks;
}