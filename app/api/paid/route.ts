import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { Txn } from "@/lib/types";

const norm = (v: string) => v.replace(/\s+/g, " ").trim().toUpperCase();

export async function POST(req: Request) {
  const { plate } = await req.json();
  if (!plate) return NextResponse.json({ error: "plate required" }, { status: 400 });
  const p = norm(plate);

  const { data: acc, error: e1 } = await supabaseAdmin.from("accounts").select("*").eq("plate", p).single();
  if (e1) return NextResponse.json({ error: e1.message }, { status: 500 });
  if (!acc) return NextResponse.json({ error: "Plate not found. Intake first." }, { status: 404 });
  if (acc.current_count >= 5) return NextResponse.json({ error: "Blocked: 6th paid wash not allowed. Redeem instead." }, { status: 400 });

  const now = new Date().toISOString();
  const { error: e2 } = await supabaseAdmin.from("accounts").update({ current_count: acc.current_count + 1, updated_at: now }).eq("plate", p);
  if (e2) return NextResponse.json({ error: e2.message }, { status: 500 });

  const txn: Partial<Txn> = { plate: p, action: "PAID_WASH", occurred_at: now };
  const { error: e3 } = await supabaseAdmin.from("txns").insert(txn);
  if (e3) return NextResponse.json({ error: e3.message }, { status: 500 });

  return NextResponse.json({ ok: true, updated_at: now, current_count: acc.current_count + 1 });
}
