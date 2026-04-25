import { proxyGet } from "@/app/api/_proxy";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const ticker = searchParams.get("ticker") ?? "";
  return proxyGet(`/analyze?ticker=${encodeURIComponent(ticker)}`);
}

