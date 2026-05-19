import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Per-minute write limits. Tuned for a household: a single device shouldn't
// report more than 3 times a minute (you're not really hearing 4 trucks in 60s),
// and one IP shouldn't write more than 6 (parents + kid both reporting).
const PER_UID_LIMIT = 3;
const PER_IP_LIMIT = 6;
const WINDOW_SECONDS = 60;

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

async function upstash(url: string, token: string, cmd: string[]): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(cmd),
  });
  if (!res.ok) throw new Error(`upstash ${res.status}`);
  const data = (await res.json()) as { result?: unknown };
  return data.result;
}

export async function POST(req: Request) {
  let uid = "";
  try {
    const body = (await req.json()) as { uid?: string };
    uid = body.uid ?? "";
  } catch {
    return NextResponse.json({ allowed: false, reason: "bad-body" }, { status: 400 });
  }
  if (!uid) {
    return NextResponse.json({ allowed: false, reason: "no-uid" }, { status: 400 });
  }

  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  // No backing store provisioned yet — fail open with a header that clients can
  // log. This lets the app keep working until Vercel KV is connected.
  if (!url || !token) {
    return NextResponse.json(
      { allowed: true, reason: "no-store-configured" },
      { headers: { "X-Cone-Ar-Throttle": "not-configured" } },
    );
  }

  const ip = getClientIp(req);
  const window = Math.floor(Date.now() / 1000 / WINDOW_SECONDS);
  const uidKey = `cone-ar:rl:uid:${uid}:${window}`;
  const ipKey = `cone-ar:rl:ip:${ip}:${window}`;

  try {
    const [uidCount, ipCount] = await Promise.all([
      upstash(url, token, ["INCR", uidKey]),
      upstash(url, token, ["INCR", ipKey]),
    ]);
    // Set TTL just past the window so the counter auto-clears.
    await Promise.all([
      upstash(url, token, ["EXPIRE", uidKey, String(WINDOW_SECONDS + 5)]),
      upstash(url, token, ["EXPIRE", ipKey, String(WINDOW_SECONDS + 5)]),
    ]);

    const uidNum = Number(uidCount ?? 0);
    const ipNum = Number(ipCount ?? 0);
    if (uidNum > PER_UID_LIMIT || ipNum > PER_IP_LIMIT) {
      return NextResponse.json(
        {
          allowed: false,
          reason: "rate-limited",
          uidCount: uidNum,
          ipCount: ipNum,
        },
        { status: 429 },
      );
    }
    return NextResponse.json({ allowed: true, uidCount: uidNum, ipCount: ipNum });
  } catch (err) {
    // Fail open on Upstash errors so a backend hiccup doesn't take the app down.
    console.warn("[cone-ar] throttle backend error:", err);
    return NextResponse.json({ allowed: true, reason: "store-error" });
  }
}
