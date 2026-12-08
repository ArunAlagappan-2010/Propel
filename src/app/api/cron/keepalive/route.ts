import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Daily ping from .github/workflows/supabase-keepalive.yml so the free-tier
 * Supabase project never auto-pauses. Requires `Authorization: Bearer
 * <CRON_SECRET>`; anything else gets a 401.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const ok =
    !!secret &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return NextResponse.json({ ok: false }, { status: 401 });

  const supabase = await createClient();
  const { error } = await supabase.rpc("list_public_projects");
  if (error) return NextResponse.json({ ok: false }, { status: 500 });
  return NextResponse.json({ ok: true });
}
