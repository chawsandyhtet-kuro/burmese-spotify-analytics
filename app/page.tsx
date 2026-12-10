"use client";

import React, { useEffect, useMemo, useState } from "react";
import { fetchBurmeseTracks, TrackRow } from "../lib/loadTracks";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
} from "recharts";
import {
  Search,
  Disc3,
  Zap,
  Activity,
  Sparkles,
  SlidersHorizontal,
  Music,
  Smile,
  Clock,
  Flame,
  Sun,
  Moon,
  ArrowUpDown,
  X,
} from "lucide-react";

const TAB_ORDER = [
  "All",
  "Top 100 (2026)",
  "Top 100 (2025)",
  "Top 100 (2024)",
];

type SortOption =
  | "pop-desc"
  | "pop-asc"
  | "energy-desc"
  | "bpm-desc"
  | "year-desc"
  | "rank-asc";

export default function DashboardPage() {
  const [tracks, setTracks] = useState<TrackRow[]>([]);
  const [search, setSearch] = useState("");
  const [selectedPlaylist, setSelectedPlaylist] = useState("All");
  const [selectedTag, setSelectedTag] = useState("All");
  const [minEnergy, setMinEnergy] = useState(0);
  const [minPopularity, setMinPopularity] = useState(0);
  const [sortBy, setSortBy] = useState<SortOption>("pop-desc");
  const [manualTrackId, setManualTrackId] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBurmeseTracks()
      .then((data) => {
        setTracks(data);
      })
      .finally(() => setLoading(false));
  }, []);

  const playlists = useMemo(() => {
    const existing = new Set(tracks.map((t) => t.chartLabel));
    return TAB_ORDER.filter((tab) => tab === "All" || existing.has(tab));
  }, [tracks]);

  // Filter + Sort tracks (defaults to Highest Popularity -> Lowest across all playlists)
  const sortedFilteredTracks = useMemo(() => {
    const filtered = tracks.filter((t) => {
      const q = search.toLowerCase();
      const matchesQuery =
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q);
      const matchesPlaylist =
        selectedPlaylist === "All" || t.chartLabel === selectedPlaylist;
      const matchesEnergy = t.energy >= minEnergy;
      const matchesPop = t.popularity >= minPopularity;

      let matchesTag = true;
      if (selectedTag === "#HighEnergy") matchesTag = t.energy >= 70;
      if (selectedTag === "#DanceVibe") matchesTag = t.danceability >= 70;
      if (selectedTag === "#ChillAcoustic") matchesTag = t.acoustic >= 50;
      if (selectedTag === "#2025_2026")
        matchesTag = t.releaseYear === "2025" || t.releaseYear === "2026";

      return (
        matchesQuery &&
        matchesPlaylist &&
        matchesEnergy &&
        matchesPop &&
        matchesTag
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "pop-desc":
          return b.popularity - a.popularity || a.rank - b.rank;
        case "pop-asc":
          return a.popularity - b.popularity || a.rank - b.rank;
        case "energy-desc":
          return b.energy - a.energy || b.popularity - a.popularity;
        case "bpm-desc":
          return b.bpm - a.bpm || b.popularity - a.popularity;
        case "year-desc":
          return (
            b.releaseYear.localeCompare(a.releaseYear) ||
            b.popularity - a.popularity
          );
        case "rank-asc":
          return a.rank - b.rank || b.popularity - a.popularity;
        default:
          return b.popularity - a.popularity;
      }
    });
  }, [
    tracks,
    search,
    selectedPlaylist,
    minEnergy,
    minPopularity,
    selectedTag,
    sortBy,
  ]);

  // Best track in current view (highest popularity overall if sortBy is pop-desc),
  // unless user explicitly clicked a specific song in the table
  const bestInView = useMemo(() => {
    if (!sortedFilteredTracks.length) return undefined;
    return [...sortedFilteredTracks].sort(
      (a, b) => b.popularity - a.popularity || a.rank - b.rank
    )[0];
  }, [sortedFilteredTracks]);

  const activeTrack = useMemo(() => {
    if (manualTrackId) {
      const found = sortedFilteredTracks.find((t) => t.id === manualTrackId);
      if (found) return found;
    }
    return bestInView;
  }, [manualTrackId, sortedFilteredTracks, bestInView]);

  // Top 7 Artists
  const topArtistsData = useMemo(() => {
    const counts: Record<string, number> = {};
    sortedFilteredTracks.forEach((t) => {
      const primary = t.artist.split(/[,;]/)[0].trim();
      if (primary && primary !== "Unknown Artist") {
        counts[primary] = (counts[primary] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .map(([name, songs]) => ({ name, songs }))
      .sort((a, b) => b.songs - a.songs)
      .slice(0, 7);
  }, [sortedFilteredTracks]);

  // Radar Audio DNA for Active Track vs Playlist Avg
  const radarData = useMemo(() => {
    const avg = (fn: (t: TrackRow) => number) =>
      sortedFilteredTracks.length
        ? Math.round(
            sortedFilteredTracks.reduce((acc, t) => acc + fn(t), 0) /
              sortedFilteredTracks.length
          )
        : 50;

    return [
      {
        metric: "Energy",
        track: activeTrack?.energy ?? 65,
        average: avg((t) => t.energy),
      },
      {
        metric: "Dance",
        track: activeTrack?.danceability ?? 70,
        average: avg((t) => t.danceability),
      },
      {
        metric: "Mood",
        track: activeTrack?.valence ?? 55,
        average: avg((t) => t.valence),
      },
      {
        metric: "Acoustic",
        track: activeTrack?.acoustic ?? 30,
        average: avg((t) => t.acoustic),
      },
      {
        metric: "Popularity",
        track: activeTrack?.popularity ?? 45,
        average: avg((t) => t.popularity),
      },
    ];
  }, [activeTrack, sortedFilteredTracks]);

  const ringPercent = activeTrack ? Math.min(activeTrack.popularity, 100) : 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (ringPercent / 100) * circumference;

  const glassCard = isDark
    ? "bg-white/[0.04] backdrop-blur-2xl border border-white/15 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.15)]"
    : "bg-white/75 backdrop-blur-2xl border border-black/10 shadow-[0_12px_36px_rgba(15,23,42,0.06),inset_0_1px_0_0_rgba(255,255,255,0.9)]";

  return (
    <div
      className={`min-h-screen relative overflow-x-hidden transition-colors duration-300 selection:bg-[#1DB954] selection:text-black ${
        isDark ? "bg-[#06070B] text-zinc-100" : "bg-[#F3F6F9] text-zinc-900"
      }`}
    >
      {/* Iridescent Aurora Background Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className={`absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full blur-[140px] ${
            isDark ? "bg-[#1DB954]/20" : "bg-[#1DB954]/25"
          }`}
        />
        <div
          className={`absolute top-1/3 -right-24 w-[480px] h-[480px] rounded-full blur-[140px] ${
            isDark ? "bg-cyan-500/15" : "bg-cyan-400/25"
          }`}
        />
        <div
          className={`absolute bottom-0 left-10 w-[500px] h-[420px] rounded-full blur-[150px] ${
            isDark ? "bg-violet-600/15" : "bg-violet-400/20"
          }`}
        />
      </div>

      <div className="relative max-w-[1400px] mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Floating Glass Top Navbar */}
        <nav
          className={`rounded-full backdrop-blur-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-4 transition-colors ${
            isDark
              ? "bg-white/[0.04] border border-white/15 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_12px_40px_rgba(0,0,0,0.45)]"
              : "bg-white/80 border border-black/10 shadow-[0_10px_30px_rgba(15,23,42,0.06)]"
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#1DB954] via-emerald-400 to-cyan-300 flex items-center justify-center text-black shadow-[0_0_20px_rgba(29,185,84,0.45)]">
              <Disc3 className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold tracking-wider text-sm uppercase block leading-none">
                MYANMAR PULSE
              </span>
              <span
                className={`text-[10px] tracking-widest uppercase ${
                  isDark ? "text-emerald-300/80" : "text-emerald-700 font-medium"
                }`}
              >
                Spotify Audio Lab
              </span>
            </div>
          </div>

          {/* Ordered Playlist Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {playlists.map((pl) => {
              const active = selectedPlaylist === pl;
              return (
                <button
                  key={pl}
                  onClick={() => {
                    setSelectedPlaylist(pl);
                    setManualTrackId(null); // Reset spotlight to #1 best of that playlist
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-[#1DB954] to-emerald-400 text-black font-semibold shadow-[0_0_20px_rgba(29,185,84,0.4)]"
                      : isDark
                      ? "text-zinc-300 hover:bg-white/10"
                      : "text-zinc-600 hover:bg-black/5"
                  }`}
                >
                  {pl === "All" ? `ALL CHARTS (${tracks.length})` : pl}
                </button>
              );
            })}
          </div>

          {/* Right Controls: Search Pill + Light/Dark Mode Toggle */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-60">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search track, artist, genre..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setManualTrackId(null);
                }}
                className={`w-full rounded-full pl-9 pr-8 py-1.5 text-xs focus:outline-none focus:border-[#1DB954] transition-colors ${
                  isDark
                    ? "bg-black/40 border border-white/15 text-white placeholder:text-zinc-400"
                    : "bg-zinc-100/90 border border-black/10 text-zinc-900 placeholder:text-zinc-500"
                }`}
              />
              {search && (
                <button
                  onClick={() => {
                    setSearch("");
                    setManualTrackId(null);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={() => setIsDark(!isDark)}
              aria-label="Toggle light or dark mode"
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className={`p-2 rounded-full border transition-all cursor-pointer shrink-0 ${
                isDark
                  ? "bg-white/5 border-white/15 text-amber-300 hover:bg-white/15"
                  : "bg-zinc-900 text-amber-300 border-zinc-900 hover:bg-zinc-800 shadow-sm"
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </nav>

        {/* Top Dashboard Title & Description */}
        <header className="px-1 pt-1 flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Trending Burmese Songs on Spotify
            </h1>
            <p
              className={`text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed ${
                isDark ? "text-zinc-400" : "text-zinc-600"
              }`}
            >
              Interactive audio telemetry across Myanmar&apos;s Top 100 charts (2024–2026) — ranked by Spotify popularity with BPM, energy, danceability, and harmonic key insights.
            </p>
          </div>
          <div
            className={`text-[11px] font-mono rounded-full px-3.5 py-1.5 self-start md:self-auto border ${
              isDark
                ? "text-zinc-400 bg-white/[0.03] border-white/10"
                : "text-zinc-600 bg-white/80 border-black/10"
            }`}
          >
            {tracks.length} Tracks · 3 Annual Charts
          </div>
        </header>

        {/* TOP BENTO GRID: Hero Spotlight + 4-Metric Strip + Radial Ring */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 7 Cols: Iridescent Track Spotlight Hero Card */}
          <div
            className={`lg:col-span-7 relative rounded-3xl backdrop-blur-2xl p-6 sm:p-8 flex flex-col justify-between overflow-hidden border ${
              isDark
                ? "bg-gradient-to-br from-[#1DB954]/25 via-cyan-500/10 to-violet-600/20 border-white/20 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25),0_20px_50px_rgba(0,0,0,0.5)]"
                : "bg-gradient-to-br from-[#1DB954]/20 via-cyan-400/15 to-violet-400/20 border-black/10 shadow-[0_16px_40px_rgba(15,23,42,0.08)]"
            }`}
          >
            <div className="pointer-events-none absolute -right-14 -bottom-14 w-64 h-64 rounded-full border-[24px] border-[#1DB954]/15 blur-[2px]" />

            <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-widest font-semibold mb-4">
              <span
                className={`px-3 py-1 rounded-full flex items-center gap-1.5 border ${
                  isDark
                    ? "bg-black/40 border-white/15 text-emerald-300"
                    : "bg-white/80 border-black/10 text-emerald-800"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#1DB954]" />
                {manualTrackId
                  ? `INSPECTING · ${activeTrack?.chartLabel || "TOP 100"}`
                  : `#1 MOST POPULAR · ${activeTrack?.chartLabel || "ALL CHARTS"}`}
              </span>
              <span
                className={`px-3 py-1 rounded-full border ${
                  isDark
                    ? "bg-white/10 border-white/10 text-zinc-200"
                    : "bg-white/70 border-black/10 text-zinc-700"
                }`}
              >
                KEY {activeTrack?.camelot || "8A"} · {activeTrack?.releaseYear || "2026"}
              </span>
              {manualTrackId && (
                <button
                  onClick={() => setManualTrackId(null)}
                  className="px-2.5 py-1 rounded-full bg-[#1DB954] text-black text-[10px] font-bold cursor-pointer hover:opacity-90"
                >
                  Back to #1 Top Hit
                </button>
              )}
            </div>

            {/* Extra vertical breathing room so Burmese stacked vowels/tails never clip */}
            <div className="py-1">
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-[1.5] py-1 break-words">
                {activeTrack?.title || "LOADING TRACKS..."}
              </h2>
              <p
                className={`text-sm sm:text-base mt-1.5 font-medium leading-[1.65] py-0.5 ${
                  isDark ? "text-zinc-200/90" : "text-zinc-700"
                }`}
              >
                {activeTrack?.artist || "—"}
                {activeTrack?.album ? ` · ${activeTrack.album}` : ""}
              </p>
            </div>

            <div
              className={`flex flex-wrap items-center gap-3 mt-5 pt-5 border-t ${
                isDark ? "border-white/15" : "border-black/10"
              }`}
            >
              <span className="px-4 py-2 rounded-full bg-gradient-to-r from-[#1DB954] via-emerald-400 to-cyan-300 text-black text-xs font-bold uppercase tracking-wider shadow-[0_0_25px_rgba(29,185,84,0.35)]">
                {activeTrack?.genre || "Burmese Pop"}
              </span>
              <span
                className={`px-4 py-2 rounded-full border text-xs flex items-center gap-1.5 ${
                  isDark
                    ? "bg-white/10 border-white/15 text-zinc-200"
                    : "bg-white/80 border-black/10 text-zinc-800"
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-[#1DB954]" />
                {activeTrack?.durationMin || "3:30"}
              </span>
              <span
                className={`text-xs ml-auto ${
                  isDark ? "text-zinc-300/80" : "text-zinc-600"
                }`}
              >
                Click any song below to inspect
              </span>
            </div>
          </div>

          {/* Right 5 Cols: Radial Popularity Ring + 4-Stat Glass Grid */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-4">
              {/* Circular Radial Progress Card */}
              <div
                className={`rounded-3xl p-5 flex flex-col items-center justify-center text-center ${glassCard}`}
              >
                <span
                  className={`text-[10px] uppercase tracking-widest mb-2 ${
                    isDark ? "text-zinc-400" : "text-zinc-500"
                  }`}
                >
                  SPOTIFY INDEX
                </span>
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      stroke={isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)"}
                      strokeWidth="8"
                      fill="transparent"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      stroke="#1DB954"
                      strokeWidth="8"
                      strokeLinecap="round"
                      fill="transparent"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-extrabold">
                      {ringPercent}%
                    </span>
                    <span
                      className={`text-[9px] uppercase ${
                        isDark ? "text-emerald-300" : "text-emerald-700 font-semibold"
                      }`}
                    >
                      POPULARITY
                    </span>
                  </div>
                </div>
              </div>

              {/* Active Dataset / Filtered Count Card */}
              <div
                className={`rounded-3xl p-5 flex flex-col justify-between backdrop-blur-2xl border ${
                  isDark
                    ? "bg-gradient-to-b from-cyan-500/15 to-white/[0.03] border-white/15 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.15)]"
                    : "bg-gradient-to-b from-cyan-500/15 to-white/80 border-black/10 shadow-[0_12px_36px_rgba(15,23,42,0.06)]"
                }`}
              >
                <span
                  className={`text-[10px] uppercase tracking-widest ${
                    isDark ? "text-cyan-300" : "text-cyan-700 font-semibold"
                  }`}
                >
                  ACTIVE DATASET
                </span>
                <div>
                  <p className="text-4xl font-black tracking-tight">
                    {sortedFilteredTracks.length}
                  </p>
                  <p
                    className={`text-xs mt-1 ${
                      isDark ? "text-zinc-300" : "text-zinc-600"
                    }`}
                  >
                    Songs matching filters
                  </p>
                </div>
                <div
                  className={`text-[11px] border-t pt-2 leading-relaxed ${
                    isDark
                      ? "text-zinc-400 border-white/10"
                      : "text-zinc-500 border-black/10"
                  }`}
                >
                  Top Artist:{" "}
                  <span
                    className={`font-semibold ${
                      isDark ? "text-white" : "text-zinc-900"
                    }`}
                  >
                    {topArtistsData[0]?.name || "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom 4-Metric Glass Strip */}
            <div
              className={`rounded-3xl p-5 grid grid-cols-4 divide-x text-center ${glassCard} ${
                isDark ? "divide-white/10" : "divide-black/10"
              }`}
            >
              <div className="px-2">
                <Activity className="w-4 h-4 text-[#1DB954] mx-auto mb-1.5" />
                <span className="text-[10px] uppercase text-zinc-400 block">
                  TEMPO
                </span>
                <span className="text-lg font-extrabold">
                  {activeTrack?.bpm || 120}
                </span>
                <span className="text-[9px] text-zinc-400 block">BPM</span>
              </div>
              <div className="px-2">
                <Zap className="w-4 h-4 text-cyan-500 mx-auto mb-1.5" />
                <span className="text-[10px] uppercase text-zinc-400 block">
                  ENERGY
                </span>
                <span className="text-lg font-extrabold">
                  {activeTrack?.energy ?? 65}%
                </span>
                <span className="text-[9px] text-zinc-400 block">POWER</span>
              </div>
              <div className="px-2">
                <Flame className="w-4 h-4 text-violet-500 mx-auto mb-1.5" />
                <span className="text-[10px] uppercase text-zinc-400 block">
                  DANCE
                </span>
                <span className="text-lg font-extrabold">
                  {activeTrack?.danceability ?? 70}%
                </span>
                <span className="text-[9px] text-zinc-400 block">GROOVE</span>
              </div>
              <div className="px-2">
                <Smile className="w-4 h-4 text-amber-500 mx-auto mb-1.5" />
                <span className="text-[10px] uppercase text-zinc-400 block">
                  MOOD
                </span>
                <span className="text-lg font-extrabold">
                  {activeTrack?.valence ?? 55}%
                </span>
                <span className="text-[9px] text-zinc-400 block">VALENCE</span>
              </div>
            </div>
          </div>
        </section>

        {/* MIDDLE BENTO ROW: Interactive Vibe Sliders & Chips + Radar Audio DNA + Artist Chart */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 4 Cols: Glass Vibe Controls */}
          <div
            className={`lg:col-span-4 rounded-3xl p-6 flex flex-col justify-between space-y-5 ${glassCard}`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#1DB954]" />
                  Vibe & Audio Filters
                </span>
                {(minEnergy > 0 || minPopularity > 0 || selectedTag !== "All") && (
                  <button
                    onClick={() => {
                      setMinEnergy(0);
                      setMinPopularity(0);
                      setSelectedTag("All");
                      setManualTrackId(null);
                    }}
                    className="text-[11px] text-[#1DB954] font-semibold hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2 mt-3">
                {[
                  { id: "All", label: "#AllTracks" },
                  { id: "#HighEnergy", label: "#HighEnergy" },
                  { id: "#DanceVibe", label: "#DanceVibe" },
                  { id: "#ChillAcoustic", label: "#ChillAcoustic" },
                  { id: "#2025_2026", label: "#2025–2026" },
                ].map((tag) => (
                  <button
                    key={tag.id}
                    onClick={() => {
                      setSelectedTag(tag.id);
                      setManualTrackId(null);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs border transition-all cursor-pointer ${
                      selectedTag === tag.id
                        ? isDark
                          ? "bg-white/20 border-cyan-300/60 text-white font-semibold shadow-[0_0_15px_rgba(34,211,238,0.25)]"
                          : "bg-zinc-900 border-zinc-900 text-white font-semibold"
                        : isDark
                        ? "bg-black/30 border-white/10 text-zinc-400 hover:text-white"
                        : "bg-black/[0.04] border-black/10 text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    {tag.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`space-y-4 pt-3 border-t ${
                isDark ? "border-white/10" : "border-black/10"
              }`}
            >
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className={isDark ? "text-zinc-300" : "text-zinc-700"}>
                    Min Energy Level
                  </span>
                  <span className="font-mono text-[#1DB954] font-semibold">
                    {minEnergy}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={90}
                  step={5}
                  value={minEnergy}
                  onChange={(e) => {
                    setMinEnergy(Number(e.target.value));
                    setManualTrackId(null);
                  }}
                  className="w-full accent-[#1DB954] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className={isDark ? "text-zinc-300" : "text-zinc-700"}>
                    Min Spotify Popularity
                  </span>
                  <span className="font-mono text-cyan-500 font-semibold">
                    {minPopularity} / 100
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={70}
                  step={5}
                  value={minPopularity}
                  onChange={(e) => {
                    setMinPopularity(Number(e.target.value));
                    setManualTrackId(null);
                  }}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Center 4 Cols: Track Sonic DNA Radar Chart */}
          <div className={`lg:col-span-4 rounded-3xl p-6 ${glassCard}`}>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-xs font-bold uppercase tracking-wider">
                Track Sonic DNA vs. Chart Avg
              </h2>
            </div>
            <p
              className={`text-xs mb-2 leading-[1.75] py-0.5 ${
                isDark ? "text-zinc-400" : "text-zinc-600"
              }`}
            >
              Green = {activeTrack?.title || "Selected"} · Cyan = Playlist Avg
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid
                    stroke={isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.12)"}
                  />
                  <PolarAngleAxis
                    dataKey="metric"
                    tick={{ fill: isDark ? "#d4d4d8" : "#3f3f46", fontSize: 11 }}
                  />
                  <Radar
                    name="Selected Track"
                    dataKey="track"
                    stroke="#1DB954"
                    fill="#1DB954"
                    fillOpacity={0.35}
                  />
                  <Radar
                    name="Chart Average"
                    dataKey="average"
                    stroke="#06b6d4"
                    fill="#06b6d4"
                    fillOpacity={0.18}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right 4 Cols: Most Featured Artists Bar Chart */}
          <div className={`lg:col-span-4 rounded-3xl p-6 ${glassCard}`}>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-xs font-bold uppercase tracking-wider">
                Top Charting Artists
              </h2>
              <span className="text-[10px] text-zinc-400">Click bar to filter</span>
            </div>
            <p
              className={`text-[11px] mb-3 ${
                isDark ? "text-zinc-400" : "text-zinc-600"
              }`}
            >
              Appearances across active playlists
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topArtistsData}
                  layout="vertical"
                  margin={{ left: 4, right: 16 }}
                >
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke={isDark ? "#e4e4e7" : "#27272a"}
                    fontSize={11}
                    width={95}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                    }}
                    contentStyle={{
                      backgroundColor: isDark ? "#0c0d12" : "#ffffff",
                      borderColor: isDark
                        ? "rgba(255,255,255,0.15)"
                        : "rgba(0,0,0,0.1)",
                      borderRadius: "12px",
                      color: isDark ? "#f4f4f5" : "#18181b",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="songs"
                    radius={[0, 8, 8, 0]}
                    className="cursor-pointer"
                    onClick={(data) => {
                      if (data?.name) {
                        setSearch(String(data.name));
                        setManualTrackId(null);
                      }
                    }}
                  >
                    {topArtistsData.map((_, i) => (
                      <Cell
                        key={`cell-${i}`}
                        fill={i === 0 ? "#1DB954" : i < 3 ? "#06b6d4" : "#6366f1"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* BOTTOM GLASS LEADERBOARD TABLE WITH SORTING CONTROLS */}
        <section className={`rounded-3xl overflow-hidden ${glassCard}`}>
          <div
            className={`p-6 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              isDark ? "border-white/10" : "border-black/10"
            }`}
          >
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider">
                Interactive Chart Leaderboard
              </h2>
              <p
                className={`text-xs mt-0.5 ${
                  isDark ? "text-zinc-400" : "text-zinc-600"
                }`}
              >
                {loading
                  ? "Parsing Spotify CSV datasets..."
                  : `Showing ${sortedFilteredTracks.length} tracks · Click any row to load into the Spotlight & Sonic Radar`}
              </p>
            </div>

            {/* Sorting Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs ${
                  isDark
                    ? "bg-black/40 border-white/15 text-zinc-200"
                    : "bg-white/90 border-black/10 text-zinc-800"
                }`}
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-[#1DB954]" />
                <label htmlFor="sort-select" className="text-zinc-400">
                  Sort:
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="bg-transparent font-semibold focus:outline-none cursor-pointer"
                >
                  <option
                    value="pop-desc"
                    className={isDark ? "bg-zinc-900 text-white" : "bg-white text-zinc-900"}
                  >
                    Popularity: Top to Lowest
                  </option>
                  <option
                    value="pop-asc"
                    className={isDark ? "bg-zinc-900 text-white" : "bg-white text-zinc-900"}
                  >
                    Popularity: Lowest to Top
                  </option>
                  <option
                    value="energy-desc"
                    className={isDark ? "bg-zinc-900 text-white" : "bg-white text-zinc-900"}
                  >
                    Energy: Highest to Lowest
                  </option>
                  <option
                    value="bpm-desc"
                    className={isDark ? "bg-zinc-900 text-white" : "bg-white text-zinc-900"}
                  >
                    Tempo (BPM): Fastest to Slowest
                  </option>
                  <option
                    value="year-desc"
                    className={isDark ? "bg-zinc-900 text-white" : "bg-white text-zinc-900"}
                  >
                    Release Year: Newest First
                  </option>
                  <option
                    value="rank-asc"
                    className={isDark ? "bg-zinc-900 text-white" : "bg-white text-zinc-900"}
                  >
                    Original Playlist Order (#1–100)
                  </option>
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead
                className={`sticky top-0 z-10 text-[11px] uppercase tracking-wider border-b ${
                  isDark
                    ? "bg-[#0b0d13] text-zinc-400 border-white/10"
                    : "bg-[#eef2f6] text-zinc-600 border-black/10"
                }`}
              >
                <tr>
                  <th className="py-3.5 px-6 w-16">#</th>
                  <th className="py-3.5 px-4">Track & Artist</th>
                  <th className="py-3.5 px-4 hidden lg:table-cell">Source</th>
                  <th className="py-3.5 px-4 hidden md:table-cell">BPM / Key</th>
                  <th className="py-3.5 px-4 hidden sm:table-cell">Energy</th>
                  <th className="py-3.5 px-4 w-44">
                    <button
                      onClick={() =>
                        setSortBy(sortBy === "pop-desc" ? "pop-asc" : "pop-desc")
                      }
                      className="inline-flex items-center gap-1 hover:text-[#1DB954] transition-colors cursor-pointer uppercase"
                      title="Toggle Popularity Sort"
                    >
                      <span>Popularity</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3.5 px-6 text-right">Time</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y text-sm ${
                  isDark ? "divide-white/5" : "divide-black/5"
                }`}
              >
                {sortedFilteredTracks.map((track, idx) => {
                  const isSelected = activeTrack?.id === track.id;
                  const displayPosition = idx + 1;
                  return (
                    <tr
                      key={track.id}
                      onClick={() => setManualTrackId(track.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-gradient-to-r from-[#1DB954]/20 via-cyan-500/10 to-transparent"
                          : isDark
                          ? "hover:bg-white/[0.04]"
                          : "hover:bg-black/[0.03]"
                      }`}
                    >
                      <td className="py-4 px-6 font-mono">
                        {displayPosition <= 3 ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-tr from-[#1DB954] to-cyan-300 text-black text-xs font-bold">
                            {displayPosition}
                          </span>
                        ) : (
                          <span className="text-zinc-500">{displayPosition}</span>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-semibold flex items-center gap-2 leading-[1.7] py-0.5">
                          <span>{track.title}</span>
                          {isSelected && (
                            <Music className="w-3.5 h-3.5 text-[#1DB954] shrink-0" />
                          )}
                        </div>
                        <div
                          className={`text-xs leading-[1.6] ${
                            isDark ? "text-zinc-400" : "text-zinc-600"
                          }`}
                        >
                          {track.artist}
                        </div>
                      </td>
                      <td className="py-4 px-4 hidden lg:table-cell">
                        <span
                          className={`text-[11px] px-2.5 py-1 rounded-full border ${
                            isDark
                              ? "bg-white/5 border-white/10 text-zinc-300"
                              : "bg-black/[0.04] border-black/10 text-zinc-700"
                          }`}
                        >
                          {track.chartLabel}
                        </span>
                      </td>
                      <td
                        className={`py-4 px-4 hidden md:table-cell font-mono text-xs ${
                          isDark ? "text-zinc-300" : "text-zinc-700"
                        }`}
                      >
                        {track.bpm} BPM ·{" "}
                        <span
                          className={
                            isDark
                              ? "text-cyan-300"
                              : "text-cyan-700 font-semibold"
                          }
                        >
                          {track.camelot}
                        </span>
                      </td>
                      <td
                        className={`py-4 px-4 hidden sm:table-cell font-mono text-xs ${
                          isDark
                            ? "text-emerald-300"
                            : "text-emerald-700 font-semibold"
                        }`}
                      >
                        {track.energy}%
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-full rounded-full h-1.5 overflow-hidden ${
                              isDark ? "bg-white/10" : "bg-black/10"
                            }`}
                          >
                            <div
                              className="bg-gradient-to-r from-[#1DB954] to-cyan-400 h-full rounded-full"
                              style={{
                                width: `${Math.min(track.popularity, 100)}%`,
                              }}
                            />
                          </div>
                          <span
                            className={`text-xs font-mono w-7 ${
                              isDark ? "text-zinc-300" : "text-zinc-700"
                            }`}
                          >
                            {track.popularity}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`py-4 px-6 text-right font-mono text-xs ${
                          isDark ? "text-zinc-400" : "text-zinc-600"
                        }`}
                      >
                        {track.durationMin}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}