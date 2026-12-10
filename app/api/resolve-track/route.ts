import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q");

  if (!query) {
    return NextResponse.json({ error: "Missing query" }, { status: 400 });
  }

  try {
    // 1. Try finding the Spotify track ID via search results
    const ddgRes = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(
        `site:open.spotify.com/track ${query}`
      )}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        next: { revalidate: 86400 },
      }
    );
    const html = await ddgRes.text();
    const spotifyMatch = html.match(
      /open\.spotify\.com\/track\/([a-zA-Z0-9]{22})/
    );

    if (spotifyMatch?.[1]) {
      return NextResponse.json({
        provider: "spotify",
        id: spotifyMatch[1],
      });
    }

    // 2. Fallback: find a YouTube video ID so the song still plays inline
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

    return NextResponse.json({ provider: null, id: null });
  } catch {
    return NextResponse.json({ provider: null, id: null }, { status: 500 });
  }
}