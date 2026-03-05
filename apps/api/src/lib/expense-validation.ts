/**
 * Shared validation for expense create/update bodies. Used by the expenses handler and tests.
 */
export interface ExpenseBody {
  amount?: number;
  description?: string;
  categoryId?: string;
  date?: string;
}

export function validateExpenseCreateBody(body: unknown): { valid: true; data: { amount: number; description?: string; categoryId: string; date: string } } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "amount, categoryId, and date are required" };
  }
  const b = body as Record<string, unknown>;
  if (b.amount == null || !b.categoryId || !b.date) {
    return { valid: false, error: "amount, categoryId, and date are required" };
  }
  const amount = Number(b.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    return { valid: false, error: "amount must be a non-negative number" };
  }
  return {
    valid: true,
    data: {
      amount,
      description: typeof b.description === "string" ? b.description : undefined,
      categoryId: String(b.categoryId),
      date: String(b.date).slice(0, 10),
    },
  };
}
