"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Montserrat } from "next/font/google";

const montserrat = Montserrat({ subsets: ["latin"] });

type TxnAction = "PAID_WASH" | "REDEEM_FREE";
type Txn = { id: string; plate: string; action: TxnAction; occurred_at: string };
type Account = { plate: string; phone?: string; current_count: number; updated_at: string };

const HEARTBEAT_SECONDS = 10;
const AUTOCLEAR_DAYS = 90;
const CLEAR_PIN = "1990"; // per your request

// helpers
const toISODate = (d: Date) => d.toISOString().slice(0, 10);
const normalizePlate = (v: string) => v.replace(/\s+/g, " ").trim().toUpperCase();

function downloadCsv(filename: string, rows: any[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((r) =>
      headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(","),
    ),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.setAttribute("download", filename);
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

export default function Home() {
  // inputs
  const [plateInput, setPlateInput] = useState("");
  const [intakePlate, setIntakePlate] = useState("");
  const [intakePhone, setIntakePhone] = useState("");
  const [intakeCount, setIntakeCount] = useState<number | "">("");
  const [searchPlate, setSearchPlate] = useState("");

  // data (in-memory demo until we wire Google Sheets)
  const [txns, setTxns] = useState<Txn[]>([]);
  const [accounts, setAccounts] = useState<Record<string, Account>>({});

  // heartbeat — hydration-safe (render time only after mount)
  const [lastBeat, setLastBeat] = useState<string | null>(null);
  const hbRef = useRef<number | null>(null);
  useEffect(() => {
    setLastBeat(new Date().toLocaleTimeString());
    hbRef.current = window.setInterval(
      () => setLastBeat(new Date().toLocaleTimeString()),
      HEARTBEAT_SECONDS * 1000
    );
    return () => { if (hbRef.current) clearInterval(hbRef.current); };
  }, []);

  // export range
  const [exportFrom, setExportFrom] = useState(
    toISODate(new Date(Date.now() - 1000 * 60 * 60 * 24 * 30))
  );
  const [exportTo, setExportTo] = useState(toISODate(new Date()));

  // derived
  const normalizedPlateInput = normalizePlate(plateInput);
  const accountForInput = accounts[normalizedPlateInput];
  const isRedeemDue = !!accountForInput && accountForInput.current_count === 5;

  // business logic (matches your rules)
  function handleSaveIntake() {
    const plate = normalizePlate(intakePlate);
    const phone = intakePhone.trim();
    const start = intakeCount === "" ? 0 : Math.max(0, Math.min(5, Number(intakeCount)));
    if (!plate) return alert("Enter a plate.");
    if (accounts[plate]) return alert("This plate is already intaked.");
    const now = new Date().toISOString();
    setAccounts((p) => ({ ...p, [plate]: { plate, phone, current_count: start, updated_at: now } }));
    setIntakePlate(""); setIntakePhone(""); setIntakeCount("");
  }

  function handlePaidWash() {
    const plate = normalizePlate(plateInput);
    if (!plate) return alert("Enter a plate.");
    const acc = accounts[plate];
    if (!acc) return alert("Plate not found. Please intake first.");
    if (acc.current_count >= 5) return alert("Blocked: 6th paid wash not allowed. Redeem instead.");
    const now = new Date().toISOString();
    setAccounts((p) => ({ ...p, [plate]: { ...acc, current_count: acc.current_count + 1, updated_at: now } }));
    setTxns((p) => [{ id: crypto.randomUUID(), plate, action: "PAID_WASH", occurred_at: now }, ...p]);
  }

  function handleRedeem() {
    const plate = normalizePlate(plateInput);
    if (!plate) return alert("Enter a plate.");
    const acc = accounts[plate];
    if (!acc) return alert("Plate not found. Please intake first.");
    if (acc.current_count !== 5) return alert("Redeem allowed only when count is exactly 5/5.");
    const now = new Date().toISOString();
    setTxns((p) => [{ id: crypto.randomUUID(), plate, action: "REDEEM_FREE", occurred_at: now }, ...p]);
    setAccounts((p) => ({ ...p, [plate]: { ...acc, current_count: 0, updated_at: now } }));
  }

  function runAutoClearNow() {
    const pin = window.prompt("Enter CLEAR PIN to remove ALL history (transactions).");
    if (pin !== CLEAR_PIN) return alert("Incorrect PIN. History was not cleared.");
    setTxns([]); // history gone; accounts remain
  }

  const txnsWithinRange = useMemo(() => {
    const from = new Date(`${exportFrom}T00:00:00`);
    const to = new Date(`${exportTo}T23:59:59`);
    return txns.filter((t) => {
      const when = new Date(t.occurred_at);
      return when >= from && when <= to;
    });
  }, [txns, exportFrom, exportTo]);

  // History summary (one card only)
  const normalizedSearch = normalizePlate(searchPlate);
  const exactAcc = normalizedSearch ? accounts[normalizedSearch] : undefined;
  const lastActionForExact =
    normalizedSearch && txns.find((t) => normalizePlate(t.plate) === normalizedSearch)?.action;

  return (
    <main className={`${montserrat.className} min-h-screen bg-gray-50 text-gray-900`}>
      {/* Header island */}
      <header className="px-6 pt-8 pb-6">
        <div className="mx-auto max-w-7xl">
          <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-start justify-between gap-6 px-8 py-6">
              <div>
                <h1 className="text-3xl font-bold tracking-tight">Shisha Shine Loyalty Dashboard</h1>
                <p className="text-gray-500">Manage intakes, washes, and redemptions with ease.</p>
              </div>
              <div className="shrink-0 flex flex-col items-end">
                <Image
                  src="/logo.jpg"
                  alt="Shisha Shine Logo"
                  width={112}
                  height={64}
                  className="object-contain rounded-md"
                  priority
                />
                <div className="mt-2 flex items-center gap-2 text-sm text-gray-600">
                  <span className="relative inline-flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-600" />
                  </span>
                  <span>Live · Last refresh {lastBeat ?? "—:—:—"}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <section className="mx-auto max-w-7xl px-6 pb-10 grid md:grid-cols-3 gap-8">
        {/* Panel 1 – Daily Actions */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md transition">
          <h2 className="font-semibold text-lg mb-4">Daily Actions</h2>
          <input
            type="text"
            placeholder="Enter Number Plate"
            value={plateInput}
            onChange={(e) => setPlateInput(e.target.value)}
            className="w-full p-3 mb-3 border rounded-lg"
          />
          <div className="flex space-x-3">
            <button
              className="flex-1 bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 transition"
              onClick={handlePaidWash}
            >
              Paid Wash
            </button>
            <button
              className={
                "flex-1 px-4 py-2 rounded-lg font-medium transition border " +
                (isRedeemDue
                  ? "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                  : "bg-white text-gray-900 border-gray-300 hover:bg-gray-50")
              }
              onClick={handleRedeem}
              title={isRedeemDue ? "Free wash available" : "Redeem enabled only at 5/5"}
            >
              Redeem Free Wash
            </button>
          </div>
          <p className="mt-3 text-sm text-gray-500">
            System blocks the 6th paid wash; redeem instead.
          </p>
        </div>

        {/* Panel 2 – Intake */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md transition">
          <h2 className="font-semibold text-lg mb-4">Intake</h2>
          <input
            type="text"
            placeholder="Plate"
            value={intakePlate}
            onChange={(e) => setIntakePlate(e.target.value)}
            className="w-full p-3 mb-3 border rounded-lg"
          />
          <input
            type="text"
            placeholder="Phone"
            value={intakePhone}
            onChange={(e) => setIntakePhone(e.target.value)}
            className="w-full p-3 mb-3 border rounded-lg"
          />
          <input
            type="number"
            placeholder="Existing washes (0–5)"
            min={0}
            max={5}
            value={intakeCount}
            onChange={(e) => {
              const v = e.target.value === "" ? "" : Math.max(0, Math.min(5, Number(e.target.value)));
              setIntakeCount(v as number | "");
            }}
            className="w-full p-3 mb-3 border rounded-lg"
          />
          <button
            className="w-full bg-gray-900 text-white px-4 py-2 rounded-lg font-medium hover:bg-black transition"
            onClick={handleSaveIntake}
          >
            Save Intake
          </button>
        </div>

        {/* Panel 3 – History & Search (single summary card) */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md transition">
          <h2 className="font-semibold text-lg mb-4">History & Search</h2>
          <input
            type="text"
            placeholder="Search by Plate"
            value={searchPlate}
            onChange={(e) => setSearchPlate(e.target.value)}
            className="w-full p-3 mb-4 border rounded-lg"
          />

          {!normalizePlate(searchPlate) ? (
            <div className="text-sm text-gray-500">Type a plate to view account summary.</div>
          ) : !accounts[normalizePlate(searchPlate)] ? (
            <div className="rounded-xl border p-4 bg-gray-50 text-sm text-gray-600">
              No account found for <span className="font-semibold">{normalizePlate(searchPlate)}</span>.
            </div>
          ) : (
            (() => {
              const plate = normalizePlate(searchPlate);
              const acc = accounts[plate]!;
              const lastAction =
                txns.find((t) => normalizePlate(t.plate) === plate)?.action;

              return (
                <div className="rounded-xl border p-4 bg-gray-50">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-base font-semibold">{acc.plate}</div>
                      {acc.phone && <div className="text-sm text-gray-600">{acc.phone}</div>}
                    </div>
                    <div className="text-sm text-gray-500">
                      Updated {new Date(acc.updated_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="mt-3">
                    <span className="text-sm">{acc.current_count}/5</span>
                    {acc.current_count === 5 && (
                      <span className="ml-2 inline-flex items-center rounded-full bg-yellow-100 px-2 py-0.5 text-xs text-yellow-800">
                        Free wash due
                      </span>
                    )}
                    {lastAction === "REDEEM_FREE" && (
                      <span className="ml-2 inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">
                        Free wash redeemed
                      </span>
                    )}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-white">
        <div className="mx-auto max-w-7xl px-6 py-4 text-xs text-gray-600 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <span>Note: Heartbeat refreshes every {HEARTBEAT_SECONDS}s. Auto-clear after {AUTOCLEAR_DAYS} days.</span>
            <div className="flex items-center gap-2">
              <span>Auto-clear</span>
              <button
                onClick={runAutoClearNow}
                className="px-2 py-1 rounded bg-gray-900 text-white text-xs hover:bg-black transition"
                title="Clears ALL history (transactions). Password required."
              >
                Run clear now
              </button>
            </div>
            <ExportControls
              exportFrom={exportFrom}
              exportTo={exportTo}
              setExportFrom={setExportFrom}
              setExportTo={setExportTo}
              txnsWithinRange={txnsWithinRange}
            />
          </div>
          <div className="text-right">
            ® 2025 &nbsp; Developers: <a className="underline" href="mailto:abcyreal@gmail.com">abcyreal@gmail.com</a>
          </div>
        </div>
      </footer>
    </main>
  );
}

function ExportControls({
  exportFrom, exportTo, setExportFrom, setExportTo, txnsWithinRange,
}: {
  exportFrom: string; exportTo: string;
  setExportFrom: (v: string) => void; setExportTo: (v: string) => void;
  txnsWithinRange: { id: string; plate: string; action: string; occurred_at: string }[];
}) {
  function handleExport() {
    const rows = txnsWithinRange.map((t) => ({
      id: t.id, plate: t.plate, action: t.action, occurred_at: t.occurred_at,
    }));
    const fname = `shisha_txns_${exportFrom}_to_${exportTo}.csv`;
    downloadCsv(fname, rows);
  }
  return (
    <div className="flex items-center gap-2">
      <label>From</label>
      <input type="date" value={exportFrom} onChange={(e) => setExportFrom(e.target.value)} className="border rounded p-1 text-xs" />
      <label>To</label>
      <input type="date" value={exportTo} onChange={(e) => setExportTo(e.target.value)} className="border rounded p-1 text-xs" />
      <button onClick={handleExport} className="px-2 py-1 rounded bg-indigo-600 text-white text-xs hover:bg-indigo-700 transition">Export CSV</button>
    </div>
  );
}
