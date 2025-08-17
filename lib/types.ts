export type TxnAction = "PAID_WASH" | "REDEEM_FREE";
export type Txn = { id: string; plate: string; action: TxnAction; occurred_at: string };
export type Account = { plate: string; phone?: string | null; current_count: number; updated_at: string };
