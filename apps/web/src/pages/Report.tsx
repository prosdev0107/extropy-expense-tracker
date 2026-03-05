import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { useAuth } from "../contexts/AuthContext";
import { reportApi, whenUnauthorized, type ReportResponse } from "../lib/api";

export default function Report() {
  const navigate = useNavigate();
  const { getToken, logout } = useAuth();
  const [data, setData] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rangeMode, setRangeMode] = useState<"month" | "range">("month");
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setLoading(true);
    setError("");
    const params = rangeMode === "month"
      ? { month }
      : { dateFrom: dateFrom || undefined, dateTo: dateTo || undefined };
    const { data: res, error: err } = await reportApi.get(params, token);
    setLoading(false);
    if (whenUnauthorized(err, logout, navigate)) return;
    if (err) {
      setError(err.error ?? "Failed to load report.");
      return;
    }
    setData(res ?? null);
  }, [getToken, rangeMode, month, dateFrom, dateTo, logout, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="page">
      <div className="page-header">
        <h1>Report</h1>
      </div>

      <div className="filters">
        <div className="form-group">
          <label>Period</label>
          <select
            value={rangeMode}
            onChange={(e) => setRangeMode(e.target.value as "month" | "range")}
          >
            <option value="month">Month</option>
            <option value="range">Custom range</option>
          </select>
        </div>
        {rangeMode === "month" ? (
          <div className="form-group">
            <label>Month</label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>
        ) : (
          <>
            <div className="form-group">
              <label>From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>To</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
          </>
        )}
      </div>

      {error && (
        <div className="form-group error">
          {error}
          {error.includes("Network error") && (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => load()} style={{ marginTop: "0.5rem" }}>
              Try again
            </button>
          )}
        </div>
      )}

      <div className="card">
        {loading ? (
          <p>Loading…</p>
        ) : data ? (
          <>
            <div className="report-total">
              Total: {Number(data.total).toFixed(2)}
            </div>
            {data.byCategory.length === 0 ? (
              <p className="empty-state">No expenses in this period.</p>
            ) : (
              <>
                <div className="report-chart">
                  <p style={{ margin: "0 0 0.5rem", fontSize: "0.95rem", fontWeight: 500 }}>
                    Spending by category
                  </p>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={data.byCategory.map((row) => ({
                        name: row.categoryName,
                        total: Number(row.total),
                      }))}
                      margin={{ top: 8, right: 8, left: 8, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 12 }}
                        tickFormatter={(v) => (v.length > 10 ? v.slice(0, 10) + "…" : v)}
                      />
                      <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => String(v)} />
                      <Tooltip
                        formatter={(value: number) => [Number(value).toFixed(2), "Total"]}
                        labelFormatter={(label) => label}
                      />
                      <Bar dataKey="total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <ul className="report-by-category">
                  {data.byCategory.map((row) => (
                    <li key={row.categoryId}>
                      <span>{row.categoryName}</span>
                      <span>{Number(row.total).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : (
          <div className="empty-state">No data.</div>
        )}
      </div>
    </div>
  );
}
