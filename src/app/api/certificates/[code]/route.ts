import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Machine-readable certificate check: GET /api/certificates/ABC123DEF4 */
export async function GET(_req: Request, ctx: RouteContext<"/api/certificates/[code]">) {
  const { code } = await ctx.params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("verify_certificate", { p_code: code });
  if (!data) return NextResponse.json({ valid: false }, { status: 404 });
  return NextResponse.json({ valid: true, certificate: data });
}
