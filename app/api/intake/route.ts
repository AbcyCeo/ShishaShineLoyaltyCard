import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { Account } from "@/lib/types";

const norm = (v: string) => v.replace(/\s+/g, " ").trim().toUpperCase();

export async function POST(req: Request) {
  try {
    const { plate, phone, start = 0 } = await req.json();
    if (!plate || typeof plate !== "string") return NextResponse.json({ error: "plate required" }, { status: 400 });
    const p = norm(plate);
    const count = Math.max(0, Math.min(5, Number(start) || 0));
    const now = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from("accounts")
      .upsert({ plate: p, phone: phone || null, current_count: count, updated_at: now } satisfies Partial<Account>, { onConflict: "plate" })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ account: data });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "unknown" }, { status: 500 });
  }
}
