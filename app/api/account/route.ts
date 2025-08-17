import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const norm = (v: string) => v.replace(/\s+/g, " ").trim().toUpperCase();

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("plate");
  if (!q) return NextResponse.json({ error: "plate required" }, { status: 400 });
  const p = norm(q);

  const { data: acc } = await supabaseAdmin.from("accounts").select("*").eq("plate", p).maybeSingle();
  const { data: last } = await supabaseAdmin
    .from("txns")
    .select("action")
    .eq("plate", p)
    .order("occurred_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return NextResponse.json({ account: acc ?? null, lastAction: last?.action ?? null });
}
