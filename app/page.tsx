"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowUpDown,
  Clock,
  Disc3,
  ExternalLink,
  Moon,
  Music2,
  Pause,
  Play,
  Search,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Sun,
  Volume2,
  Zap,
} from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { loadAllTracks, TrackRow } from "@/lib/loadTracks";

type YearFilter = "ALL" | "2026" | "2025" | "2024";
type VibeFilter = "ALL" | "HIGH_ENERGY" | "DANCE" | "CHILL" | "RECENT";
type SortField = "popularity" | "tempo" | "energy" | "danceability" | "rank";

export default function MyanmarSpotifyPulsePage() {
  const [tracks, setTracks] = useState<TrackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(true);

  // Filters & Sorting
  const [yearFilter, setYearFilter] = useState<YearFilter>("ALL");
  const [vibeFilter, setVibeFilter] = useState<VibeFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedArtist, setSelectedArtist] = useState<string | null>(null);
  const [minEnergy, setMinEnergy] = useState(0);
  const [minPopularity, setMinPopularity] = useState(0);
  const [sortField, setSortField] = useState<SortField>("popularity");
  const [sortAsc, setSortAsc] = useState(false);

  // Spotlight & Sleek Audio Player State
  const [manualTrackId, setManualTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [resolvedMedia, setResolvedMedia] = useState<{
    provider: "spotify" | "audio" | "youtube" | null;
    id?: string | null;
    previewUrl?: string | null;
    artwork?: string | null;
    loading: boolean;
  }>({ provider: null, loading: false });

  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    loadAllTracks().then((data) => {
      setTracks(data);
      setLoading(false);
    });
  }, []);

  const filteredTracks = useMemo(() => {
    return tracks
      .filter((t) => {
        if (yearFilter !== "ALL" && t.year !== yearFilter) return false;
        if (selectedArtist && !t.artist.includes(selectedArtist)) return false;
        if (t.energy < minEnergy) return false;
        if (t.popularity < minPopularity) return false;

        if (vibeFilter === "HIGH_ENERGY" && t.energy < 70) return false;
        if (vibeFilter === "DANCE" && t.danceability < 70) return false;
        if (vibeFilter === "CHILL" && t.acousticness < 45) return false;
        if (vibeFilter === "RECENT" && t.year === "2024") return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q) ||
            t.genre.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const diff = a[sortField] - b[sortField];
        return sortAsc ? diff : -diff;
      });
  }, [
    tracks,
    yearFilter,
    vibeFilter,
    searchQuery,
    selectedArtist,
    minEnergy,
    minPopularity,
    sortField,
    sortAsc,
  ]);

  const activeTrack = useMemo(() => {
    if (filteredTracks.length === 0) return null;
    if (manualTrackId) {
      const found = filteredTracks.find((t) => t.id === manualTrackId);
      if (found) return found;
    }
    return filteredTracks[0];
  }, [filteredTracks, manualTrackId]);

  // Resolve track audio whenever a track is selected while playing (or when Play is clicked)
  useEffect(() => {
    if (!isPlaying || !activeTrack) return;

    if (activeTrack.spotifyId) {
      setResolvedMedia({
        provider: "spotify",
        id: activeTrack.spotifyId,
        loading: false,
      });
      return;
    }

    let cancelled = false;
    setResolvedMedia((prev) => ({ ...prev, loading: true }));

    fetch(
      `/api/resolve-track?q=${encodeURIComponent(
        `${activeTrack.title} ${activeTrack.artist.split(",")[0]}`
      )}`
    )
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setResolvedMedia({
            provider: data.provider || null,
            id: data.id || null,
            previewUrl: data.previewUrl || null,
            artwork: data.artwork || null,
            loading: false,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedMedia({ provider: null, loading: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isPlaying, activeTrack]);

  // Sync Play/Pause command to hidden YouTube iframe or HTML5 audio
  useEffect(() => {
    if (resolvedMedia.provider === "youtube" && ytIframeRef.current?.contentWindow) {
      ytIframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: isPlaying ? "playVideo" : "pauseVideo",
          args: [],
        }),
        "*"
      );
    }
    if (resolvedMedia.provider === "audio" && audioRef.current) {
      if (isPlaying) {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, resolvedMedia]);

  const topArtists = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredTracks.forEach((t) => {
      const primary = t.artist.split(",")[0].trim();
      if (primary) counts[primary] = (counts[primary] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7);
  }, [filteredTracks]);

  const radarData = useMemo(() => {
    if (!activeTrack || filteredTracks.length === 0) return [];
    const avg = (key: keyof TrackRow) =>
      Math.round(
        filteredTracks.reduce((sum, t) => sum + Number(t[key] || 0), 0) /
          filteredTracks.length
      );

    return [
      { metric: "Energy", track: activeTrack.energy, avg: avg("energy") },
      {
        metric: "Dance",
        track: activeTrack.danceability,
        avg: avg("danceability"),
      },
      { metric: "Mood", track: activeTrack.valence, avg: avg("valence") },
      {
        metric: "Acoustic",
        track: activeTrack.acousticness,
        avg: avg("acousticness"),
      },
      {
        metric: "Popularity",
        track: activeTrack.popularity,
        avg: avg("popularity"),
      },
    ];
  }, [activeTrack, filteredTracks]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === "rank");
    }
  };

  const cardSurface = isDark
    ? "bg-white/[0.04] border-white/10 backdrop-blur-xl"
    : "bg-white/85 border-black/10 backdrop-blur-xl shadow-sm";

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        isDark ? "bg-[#070B0E] text-zinc-100" : "bg-[#F4F7F6] text-zinc-900"
      }`}
    >
      {/* Hidden Background YouTube Audio Engine (zero scrunched video box) */}
      {resolvedMedia.provider === "youtube" && resolvedMedia.id && (
        <iframe
          ref={ytIframeRef}
          key={resolvedMedia.id}
          title="Background audio stream"
          src={`https://www.youtube.com/embed/${resolvedMedia.id}?autoplay=1&enablejsapi=1&controls=0`}
          allow="autoplay; encrypted-media"
          className="fixed -left-[9999px] -top-[9999px] w-1 h-1 opacity-0 pointer-events-none"
        />
      )}

      {/* Hidden HTML5 Audio Engine when iTunes preview is used */}
      {resolvedMedia.provider === "audio" && resolvedMedia.previewUrl && (
        <audio
          ref={audioRef}
          key={resolvedMedia.previewUrl}
          src={resolvedMedia.previewUrl}
          autoPlay
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      )}

      {/* Top Glass Header */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-xl ${
          isDark
            ? "bg-[#070B0E]/85 border-white/10"
            : "bg-white/85 border-black/10"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#1DB954] flex items-center justify-center text-black shadow-[0_0_20px_rgba(29,185,84,0.45)]">
              <Disc3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-wider uppercase">
                MYANMAR PULSE
              </h1>
              <span className="text-[10px] tracking-[0.2em] uppercase text-[#1DB954] font-semibold block">
                SPOTIFY AUDIO LAB
              </span>
            </div>
          </div>

          {/* Year Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: "ALL", label: `ALL CHARTS (${tracks.length})` },
                { id: "2026", label: "Top 100 (2026)" },
                { id: "2025", label: "Top 100 (2025)" },
                { id: "2024", label: "Top 100 (2024)" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setYearFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  yearFilter === tab.id
                    ? "bg-[#1DB954] text-black shadow-[0_0_16px_rgba(29,185,84,0.35)]"
                    : isDark
                    ? "text-zinc-400 hover:text-white hover:bg-white/5"
                    : "text-zinc-600 hover:text-black hover:bg-black/5"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search + Theme Toggle */}
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search track, artist, genre..."
                className={`pl-9 pr-4 py-1.5 rounded-full text-xs border outline-none w-48 sm:w-60 ${
                  isDark
                    ? "bg-white/5 border-white/10 text-white placeholder:text-zinc-500 focus:border-[#1DB954]"
                    : "bg-black/5 border-black/10 text-black placeholder:text-zinc-500 focus:border-[#1DB954]"
                }`}
              />
            </div>

            <button
              onClick={() => setIsDark(!isDark)}
              aria-label="Toggle theme"
              className={`p-2 rounded-full border cursor-pointer ${
                isDark
                  ? "bg-white/5 border-white/10 text-amber-300"
                  : "bg-black/5 border-black/10 text-zinc-800"
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* Page Title Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Trending Burmese Songs on Spotify
            </h2>
            <p
              className={`text-xs sm:text-sm mt-1 max-w-2xl ${
                isDark ? "text-zinc-400" : "text-zinc-600"
              }`}
            >
              Interactive audio telemetry across Myanmar&apos;s Top 100 charts
              (2024–2026) — ranked by Spotify popularity with live playback, BPM,
              energy, and harmonic key insights.
            </p>
          </div>
          <span
            className={`px-3.5 py-1.5 rounded-full border text-xs font-mono self-start sm:self-auto ${cardSurface}`}
          >
            {filteredTracks.length} Tracks · 3 Annual Charts
          </span>
        </div>

        {/* Hero Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 7 Cols: Track Spotlight + Clean Custom Audio Pill Bar */}
          <div
            className={`lg:col-span-7 rounded-3xl border p-6 sm:p-7 flex flex-col justify-between relative overflow-hidden ${
              isDark
                ? "bg-gradient-to-br from-[#10261B] via-[#0E161B] to-[#171226] border-white/15"
                : "bg-gradient-to-br from-emerald-50 via-white to-indigo-50 border-black/10"
            }`}
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="px-3 py-1 rounded-full bg-[#1DB954]/20 border border-[#1DB954]/40 text-[#1DB954] text-[11px] font-bold uppercase tracking-wider">
                  #1 MOST POPULAR · TOP 100 ({activeTrack?.year || "2026"})
                </span>
                <span
                  className={`px-3 py-1 rounded-full border text-[11px] font-mono ${
                    isDark
                      ? "bg-white/5 border-white/10 text-zinc-300"
                      : "bg-black/5 border-black/10 text-zinc-700"
                  }`}
                >
                  {activeTrack?.keyLabel || "KEY —"}
                </span>
              </div>

              <h3 className="text-2xl sm:text-4xl font-extrabold leading-[1.6] py-1">
                {loading
                  ? "Loading Myanmar Charts..."
                  : activeTrack?.title || "No matching track"}
              </h3>
              <p
                className={`text-sm sm:text-base leading-[1.6] ${
                  isDark ? "text-zinc-300" : "text-zinc-700"
                }`}
              >
                {activeTrack?.artist} · {activeTrack?.album}
              </p>
            </div>

            <div
              className={`mt-6 pt-5 border-t space-y-4 ${
                isDark ? "border-white/15" : "border-black/10"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#1DB954] via-emerald-400 to-cyan-300 text-black text-xs font-extrabold uppercase tracking-wider shadow-[0_0_25px_rgba(29,185,84,0.35)] inline-flex items-center gap-2 cursor-pointer hover:opacity-95 transition-opacity"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5 fill-black" />
                        <span>Pause Track</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-black" />
                        <span>Play Track</span>
                      </>
                    )}
                  </button>

                  <span
                    className={`px-3.5 py-2 rounded-full border text-xs font-semibold ${
                      isDark
                        ? "bg-white/10 border-white/15 text-emerald-300"
                        : "bg-white/80 border-black/10 text-emerald-800"
                    }`}
                  >
                    {activeTrack?.genre || "BURMESE POP"}
                  </span>

                  <span
                    className={`px-3.5 py-2 rounded-full border text-xs flex items-center gap-1.5 ${
                      isDark
                        ? "bg-white/10 border-white/15 text-zinc-200"
                        : "bg-white/80 border-black/10 text-zinc-800"
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 text-[#1DB954]" />
                    {activeTrack?.durationMin || "3:30"}
                  </span>
                </div>

                {/* External quick-open icons */}
                {activeTrack && (
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://open.spotify.com/search/${encodeURIComponent(
                        `${activeTrack.title} ${activeTrack.artist}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                        isDark
                          ? "bg-white/5 border-white/10 text-zinc-300 hover:border-[#1DB954] hover:text-[#1DB954]"
                          : "bg-black/5 border-black/10 text-zinc-700 hover:border-[#1DB954]"
                      }`}
                    >
                      Spotify <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>

              {/* Sleek Custom Glass Now-Playing Strip (No Scrunched Video!) */}
              {activeTrack && (isPlaying || resolvedMedia.provider) && (
                <div
                  className={`px-4 py-3 rounded-2xl border flex items-center justify-between gap-4 ${
                    isDark
                      ? "bg-black/45 border-[#1DB954]/30"
                      : "bg-white/90 border-emerald-500/30"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Animated Equalizer Bars */}
                    <div className="w-9 h-9 rounded-xl bg-[#1DB954]/15 border border-[#1DB954]/30 flex items-end justify-center gap-1 p-2 shrink-0">
                      <span
                        className={`w-1 bg-[#1DB954] rounded-full transition-all duration-300 ${
                          isPlaying ? "h-4 animate-pulse" : "h-1.5"
                        }`}
                      />
                      <span
                        className={`w-1 bg-cyan-400 rounded-full transition-all duration-150 ${
                          isPlaying ? "h-5 animate-bounce" : "h-2.5"
                        }`}
                      />
                      <span
                        className={`w-1 bg-[#1DB954] rounded-full transition-all duration-500 ${
                          isPlaying ? "h-3 animate-pulse" : "h-1.5"
                        }`}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#1DB954]">
                          {resolvedMedia.loading
                            ? "CONNECTING AUDIO STREAM..."
                            : isPlaying
                            ? "NOW PLAYING AUDIO"
                            : "PAUSED"}
                        </span>
                      </div>
                      <p className="text-xs font-semibold truncate leading-[1.6]">
                        {activeTrack.title} —{" "}
                        <span className="text-zinc-400 font-normal">
                          {activeTrack.artist}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Volume2 className="w-4 h-4 text-[#1DB954]" />
                    <button
                      onClick={() => setIsPlaying(!isPlaying)}
                      className="w-8 h-8 rounded-full bg-[#1DB954] text-black flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                      aria-label={isPlaying ? "Pause" : "Play"}
                    >
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5 fill-black" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-black ml-0.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right 5 Cols: Spotify Index + Active Dataset + 4 Telemetry Tiles */}
          <div className="lg:col-span-5 space-y-5">
            <div className="grid grid-cols-2 gap-5">
              <div
                className={`rounded-3xl border p-5 flex flex-col items-center justify-center text-center ${cardSurface}`}
              >
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-3">
                  SPOTIFY INDEX
                </span>
                <div className="w-24 h-24 rounded-full border-4 border-[#1DB954] flex flex-col items-center justify-center shadow-[0_0_25px_rgba(29,185,84,0.2)]">
                  <span className="text-2xl font-extrabold">
                    {activeTrack?.popularity ?? 0}%
                  </span>
                  <span className="text-[9px] uppercase tracking-wider text-zinc-400">
                    POPULARITY
                  </span>
                </div>
              </div>

              <div
                className={`rounded-3xl border p-5 flex flex-col justify-between ${cardSurface}`}
              >
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                  ACTIVE DATASET
                </span>
                <div>
                  <span className="text-4xl font-extrabold block">
                    {filteredTracks.length}
                  </span>
                  <span className="text-xs text-zinc-400">
                    Songs matching filters
                  </span>
                </div>
                <p className="text-xs text-zinc-400 truncate">
                  Top Artist:{" "}
                  <strong className="text-[#1DB954]">
                    {topArtists[0]?.[0] || "—"}
                  </strong>
                </p>
              </div>
            </div>

            <div
              className={`rounded-3xl border p-5 grid grid-cols-4 gap-3 text-center ${cardSurface}`}
            >
              <div>
                <Activity className="w-4 h-4 mx-auto text-[#1DB954] mb-1" />
                <span className="text-[10px] uppercase text-zinc-400 block">
                  TEMPO
                </span>
                <span className="text-lg font-extrabold">
                  {activeTrack?.tempo ?? 0}
                </span>
                <span className="text-[9px] text-zinc-500 block">BPM</span>
              </div>
              <div>
                <Zap className="w-4 h-4 mx-auto text-cyan-400 mb-1" />
                <span className="text-[10px] uppercase text-zinc-400 block">
                  ENERGY
                </span>
                <span className="text-lg font-extrabold">
                  {activeTrack?.energy ?? 0}%
                </span>
                <span className="text-[9px] text-zinc-500 block">POWER</span>
              </div>
              <div>
                <Music2 className="w-4 h-4 mx-auto text-indigo-400 mb-1" />
                <span className="text-[10px] uppercase text-zinc-400 block">
                  DANCE
                </span>
                <span className="text-lg font-extrabold">
                  {activeTrack?.danceability ?? 0}%
                </span>
                <span className="text-[9px] text-zinc-500 block">GROOVE</span>
              </div>
              <div>
                <Smile className="w-4 h-4 mx-auto text-amber-400 mb-1" />
                <span className="text-[10px] uppercase text-zinc-400 block">
                  MOOD
                </span>
                <span className="text-lg font-extrabold">
                  {activeTrack?.valence ?? 0}%
                </span>
                <span className="text-[9px] text-zinc-500 block">VALENCE</span>
              </div>
            </div>
          </div>
        </div>

        {/* Middle Analytics Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Vibe & Audio Sliders */}
          <div className={`lg:col-span-4 rounded-3xl border p-6 space-y-5 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#1DB954]" />
                VIBE &amp; AUDIO FILTERS
              </span>
              {(vibeFilter !== "ALL" ||
                selectedArtist ||
                minEnergy > 0 ||
                minPopularity > 0) && (
                <button
                  onClick={() => {
                    setVibeFilter("ALL");
                    setSelectedArtist(null);
                    setMinEnergy(0);
                    setMinPopularity(0);
                  }}
                  className="text-[11px] text-[#1DB954] font-semibold cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "ALL", label: "#AllTracks" },
                  { id: "HIGH_ENERGY", label: "#HighEnergy" },
                  { id: "DANCE", label: "#DanceVibe" },
                  { id: "CHILL", label: "#ChillAcoustic" },
                  { id: "RECENT", label: "#2025-2026" },
                ] as const
              ).map((tag) => (
                <button
                  key={tag.id}
                  onClick={() => setVibeFilter(tag.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    vibeFilter === tag.id
                      ? "bg-[#1DB954]/20 border-[#1DB954] text-[#1DB954]"
                      : isDark
                      ? "bg-white/5 border-white/10 text-zinc-400"
                      : "bg-black/5 border-black/10 text-zinc-700"
                  }`}
                >
                  {tag.label}
                </button>
              ))}
            </div>

            <div className="space-y-4 pt-2">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-zinc-400">Min Energy Level</span>
                  <span className="font-mono text-[#1DB954] font-bold">
                    {minEnergy}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={minEnergy}
                  onChange={(e) => setMinEnergy(Number(e.target.value))}
                  className="w-full accent-[#1DB954] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-zinc-400">Min Spotify Popularity</span>
                  <span className="font-mono text-cyan-400 font-bold">
                    {minPopularity} / 100
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={minPopularity}
                  onChange={(e) => setMinPopularity(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Sonic DNA Radar */}
          <div className={`lg:col-span-4 rounded-3xl border p-6 ${cardSurface}`}>
            <span className="text-xs font-extrabold uppercase tracking-wider block">
              TRACK SONIC DNA VS. CHART AVG
            </span>
            <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
              Green = {activeTrack?.title || "Selected"} · Cyan = Playlist Avg
            </p>
            <div className="h-56 w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke={isDark ? "#27272A" : "#D4D4D8"} />
                  <PolarAngleAxis
                    dataKey="metric"
                    tick={{ fill: "#A1A1AA", fontSize: 11 }}
                  />
                  <Tooltip />
                  <Radar
                    name="Selected Track"
                    dataKey="track"
                    stroke="#1DB954"
                    fill="#1DB954"
                    fillOpacity={0.35}
                  />
                  <Radar
                    name="Chart Avg"
                    dataKey="avg"
                    stroke="#22D3EE"
                    fill="#22D3EE"
                    fillOpacity={0.18}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top Charting Artists Bar List */}
          <div className={`lg:col-span-4 rounded-3xl border p-6 space-y-3 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider block">
                  TOP CHARTING ARTISTS
                </span>
                <span className="text-[11px] text-zinc-400">
                  Appearances across active playlists
                </span>
              </div>
              <span className="text-[10px] text-zinc-400">
                Click bar to filter
              </span>
            </div>

            <div className="space-y-2.5 pt-1">
              {topArtists.map(([artist, count], idx) => {
                const maxCount = topArtists[0]?.[1] || 1;
                const widthPct = Math.max(18, Math.round((count / maxCount) * 100));
                const active = selectedArtist === artist;

                return (
                  <button
                    key={artist}
                    onClick={() => setSelectedArtist(active ? null : artist)}
                    className="w-full flex items-center gap-3 text-left group cursor-pointer"
                  >
                    <span className="w-24 text-xs truncate font-medium group-hover:text-[#1DB954]">
                      {artist}
                    </span>
                    <div className="flex-1 h-5 rounded-md bg-white/5 overflow-hidden">
                      <div
                        className={`h-full rounded-md transition-all ${
                          idx === 0
                            ? "bg-[#1DB954]"
                            : idx === 1
                            ? "bg-cyan-400"
                            : "bg-indigo-400"
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono text-zinc-400 w-6 text-right">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Interactive Chart Leaderboard */}
        <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
          <div className="p-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1DB954]" />
                INTERACTIVE CHART LEADERBOARD
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Click any row to play &amp; inspect audio DNA · Click column headers
                to sort
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className={`text-[11px] uppercase tracking-wider border-b ${
                    isDark
                      ? "text-zinc-400 border-white/10 bg-white/[0.02]"
                      : "text-zinc-600 border-black/10 bg-black/[0.02]"
                  }`}
                >
                  <th className="py-3.5 px-4">Play</th>
                  <th
                    onClick={() => handleSort("rank")}
                    className="py-3.5 px-3 cursor-pointer hover:text-[#1DB954]"
                  >
                    Chart # <ArrowUpDown className="w-3 h-3 inline" />
                  </th>
                  <th className="py-3.5 px-4">Track &amp; Artist</th>
                  <th className="py-3.5 px-3">Year</th>
                  <th
                    onClick={() => handleSort("popularity")}
                    className="py-3.5 px-4 cursor-pointer hover:text-[#1DB954]"
                  >
                    Popularity <ArrowUpDown className="w-3 h-3 inline" />
                  </th>
                  <th
                    onClick={() => handleSort("tempo")}
                    className="py-3.5 px-3 cursor-pointer hover:text-[#1DB954]"
                  >
                    BPM <ArrowUpDown className="w-3 h-3 inline" />
                  </th>
                  <th
                    onClick={() => handleSort("energy")}
                    className="py-3.5 px-3 cursor-pointer hover:text-[#1DB954]"
                  >
                    Energy <ArrowUpDown className="w-3 h-3 inline" />
                  </th>
                  <th
                    onClick={() => handleSort("danceability")}
                    className="py-3.5 px-3 cursor-pointer hover:text-[#1DB954]"
                  >
                    Dance <ArrowUpDown className="w-3 h-3 inline" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs sm:text-sm">
                {filteredTracks.map((track) => {
                  const isSelected = activeTrack?.id === track.id;
                  return (
                    <tr
                      key={track.id}
                      onClick={() => {
                        setManualTrackId(track.id);
                        setIsPlaying(true);
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-[#1DB954]/15"
                          : isDark
                          ? "hover:bg-white/[0.04]"
                          : "hover:bg-black/[0.04]"
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <span
                          className={`w-8 h-8 rounded-full inline-flex items-center justify-center ${
                            isSelected && isPlaying
                              ? "bg-[#1DB954] text-black"
                              : "bg-white/10 text-[#1DB954]"
                          }`}
                        >
                          {isSelected && isPlaying ? (
                            <Pause className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-zinc-400">
                        #{track.rank}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold leading-[1.6]">
                          {track.title}
                        </div>
                        <div className="text-xs text-zinc-400 leading-[1.5]">
                          {track.artist}
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-white/5 border border-white/10">
                          {track.year}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#1DB954]">
                        {track.popularity}%
                      </td>
                      <td className="py-3.5 px-3 font-mono">{track.tempo}</td>
                      <td className="py-3.5 px-3">{track.energy}%</td>
                      <td className="py-3.5 px-3">{track.danceability}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}