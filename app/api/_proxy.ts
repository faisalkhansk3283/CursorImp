import { NextResponse } from "next/server";

const DEFAULT_BACKEND_BASE_URL = "http://127.0.0.1:8000";

export function getBackendBaseUrl() {
  return process.env.BACKEND_BASE_URL || DEFAULT_BACKEND_BASE_URL;
}

export async function proxyGet(pathnameWithQuery: string) {
  const base = getBackendBaseUrl();
  const url = new URL(pathnameWithQuery, base);

  try {
    const res = await fetch(url, { method: "GET", cache: "no-store" });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "content-type": res.headers.get("content-type") || "application/json",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        error: "Failed to reach backend",
        backendBaseUrl: base,
        requestUrl: url.toString(),
        details: err?.message ?? String(err),
      },
      { status: 502 },
    );
  }
}

export async function proxyPost(pathname: string, req: Request) {
  const base = getBackendBaseUrl();
  const url = new URL(pathname, base);
  const body = await req.text();

  try {
    const res = await fetch(url, {
      method: "POST",
      cache: "no-store",
      headers: {
        "content-type": req.headers.get("content-type") || "application/json",
      },
      body,
    });
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "content-type": res.headers.get("content-type") || "application/json",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        error: "Failed to reach backend",
        backendBaseUrl: base,
        requestUrl: url.toString(),
        details: err?.message ?? String(err),
      },
      { status: 502 },
    );
  }
}

