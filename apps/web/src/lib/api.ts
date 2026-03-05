import { getApiUrl } from "./env";

const API_URL = getApiUrl();

export type ApiError = { status: number; error?: string; networkError?: boolean };

/** If error is 401, runs logout and redirects to login. Returns true if handled. */
export function whenUnauthorized(
  err: ApiError | undefined,
  logout: () => void,
  navigate: (to: string, opts?: { replace?: boolean; state?: { sessionExpired?: boolean } }) => void
): boolean {
  if (err?.status === 401) {
    logout();
    navigate("/login", { replace: true, state: { sessionExpired: true } });
    return true;
  }
  return false;
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<{ data?: T; error?: ApiError }> {
  const { token, ...init } = options;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    return { error: { status: 0, error: "Network error. Try again.", networkError: true } };
  }
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const error = typeof body === "object" && body !== null && "error" in body
      ? String((body as { error: unknown }).error)
      : res.statusText;
    return { error: { status: res.status, error } };
  }
  return { data: body as T };
}

// Auth
export interface AuthResponse {
  token: string;
  user: { id: string; email: string };
}

export const authApi = {
  register: (email: string, password: string, confirmPassword?: string) =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, confirmPassword }),
    }),
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
};

// Expenses
export interface Expense {
  id?: string;
  expenseId?: string;
  amount: number;
  description?: string;
  categoryId: string;
  date: string;
  createdAt?: string;
}

export interface ExpenseListResponse {
  items: Expense[];
}

export const expensesApi = {
  list: (params: { dateFrom?: string; dateTo?: string; categoryId?: string }, token: string) => {
    const q = new URLSearchParams();
    if (params.dateFrom) q.set("dateFrom", params.dateFrom);
    if (params.dateTo) q.set("dateTo", params.dateTo);
    if (params.categoryId) q.set("categoryId", params.categoryId);
    const query = q.toString();
    return request<ExpenseListResponse>(`/expenses${query ? `?${query}` : ""}`, { token });
  },
  get: (id: string, token: string) =>
    request<Expense>(`/expenses/${id}`, { token }),
  create: (body: { amount: number; description?: string; categoryId: string; date: string }, token: string) =>
    request<Expense>("/expenses", {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),
  update: (id: string, body: { amount?: number; description?: string; categoryId?: string; date?: string }, token: string) =>
    request<Expense>(`/expenses/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
      token,
    }),
  delete: (id: string, token: string) =>
    request<unknown>(`/expenses/${id}`, { method: "DELETE", token }),
};

// Categories
export interface Category {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  isCustom?: boolean;
  budget?: number;
}

export interface CategoryListResponse {
  items: Category[];
}

export const categoriesApi = {
  list: (token: string) =>
    request<CategoryListResponse>("/categories", { token }),
  create: (body: { name: string; icon?: string; color?: string; budget?: number }, token: string) =>
    request<Category>("/categories", {
      method: "POST",
      body: JSON.stringify(body),
      token,
    }),
  update: (id: string, body: { name?: string; icon?: string; color?: string; budget?: number | null }, token: string) =>
    request<Category>(`/categories/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
      token,
    }),
};

// Report
export interface CategoryTotal {
  categoryId: string;
  categoryName: string;
  total: number;
  budget?: number;
}

export interface ReportResponse {
  total: number;
  byCategory: CategoryTotal[];
}

export interface ReportTrendsPoint {
  month: string;
  total: number;
}

export interface ReportTrendsResponse {
  points: ReportTrendsPoint[];
}

export const reportApi = {
  get: (params: { month?: string; dateFrom?: string; dateTo?: string }, token: string) => {
    const q = new URLSearchParams();
    if (params.month) q.set("month", params.month);
    if (params.dateFrom) q.set("dateFrom", params.dateFrom);
    if (params.dateTo) q.set("dateTo", params.dateTo);
    return request<ReportResponse>(`/report?${q.toString()}`, { token });
  },
  getTrends: (params: { months?: number }, token: string) => {
    const q = new URLSearchParams();
    if (params.months != null) q.set("months", String(params.months));
    return request<ReportTrendsResponse>(`/report/trends?${q.toString()}`, { token });
  },
  /** Fetches CSV and triggers browser download. Returns error if not ok or 401. */
  exportCsv: async (
    params: { month?: string; dateFrom?: string; dateTo?: string },
    token: string
  ): Promise<{ error?: ApiError }> => {
    const q = new URLSearchParams();
    if (params.month) q.set("month", params.month);
    if (params.dateFrom) q.set("dateFrom", params.dateFrom);
    if (params.dateTo) q.set("dateTo", params.dateTo);
    const url = `${API_URL}/report/export?${q.toString()}`;
    let res: Response;
    try {
      res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    } catch {
      return { error: { status: 0, error: "Network error. Try again.", networkError: true } };
    }
    if (res.status === 401) return { error: { status: 401, error: "Unauthorized" } };
    if (!res.ok) {
      const text = await res.text();
      let error = res.statusText;
      try {
        const j = JSON.parse(text);
        if (j?.error) error = j.error;
      } catch {
        /* ignore */
      }
      return { error: { status: res.status, error } };
    }
    const csv = await res.text();
    const disposition = res.headers.get("Content-Disposition");
    let filename = "expenses.csv";
    if (disposition) {
      const match = /filename="?([^";\n]+)"?/.exec(disposition);
      if (match?.[1]) filename = match[1].trim();
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
    return {};
  },
};

// AI Chat
export interface ChatResponse {
  reply: string;
  conversationId?: string;
}

export const aiApi = {
  chat: (message: string, token: string) =>
    request<ChatResponse>("/ai/chat", {
      method: "POST",
      body: JSON.stringify({ message }),
      token,
    }),
};
