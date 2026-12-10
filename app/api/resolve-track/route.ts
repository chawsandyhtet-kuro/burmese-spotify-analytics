import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q");

  if (!query) {
    return NextResponse.json({ error: "Missing query" }, { status: 400 });
  }

  try {
    // 1. Free official iTunes Search API (reliable on Vercel, returns instant 30s M4A audio preview)
    const itunesRes = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(
        query
      )}&media=music&limit=1`,
      { next: { revalidate: 86400 } }
    );
    const itunesData = await itunesRes.json();
    const match = itunesData?.results?.[0];

    if (match?.previewUrl) {
      return NextResponse.json({
        provider: "audio",
        previewUrl: match.previewUrl,
        artwork: match.artworkUrl100,
        trackViewUrl: match.trackViewUrl,
      });
    }

    // 2. Fallback: YouTube search videoId for Burmese indie/local releases not on iTunes
    const ytRes = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${query} official audio`
      )}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        next: { revalidate: 86400 },
      }
    );
    const ytHtml = await ytRes.text();
    const ytMatch = ytHtml.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);

    if (ytMatch?.[1]) {
      return NextResponse.json({
        provider: "youtube",
        id: ytMatch[1],
      });
    }

    return NextResponse.json({ provider: null });
  } catch {
    return NextResponse.json({ provider: null }, { status: 500 });
  }
}