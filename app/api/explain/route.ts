import { proxyPost } from "@/app/api/_proxy";

export async function POST(req: Request) {
  return proxyPost(`/explain`, req);
}

