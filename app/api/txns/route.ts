import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const fromIso = from ? `${from}T00:00:00` : undefined;
  const toIso = to ? `${to}T23:59:59` : undefined;

  let q = supabaseAdmin.from("txns").select("*");
  if (fromIso) q = q.gte("occurred_at", fromIso);
  if (toIso) q = q.lte("occurred_at", toIso);
  q = q.order("occurred_at", { ascending: false });

  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ txns: data ?? [] });
}
