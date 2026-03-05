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
  AreaChart,
  Area,
} from "recharts";
import { useAuth } from "../contexts/AuthContext";
import { reportApi, whenUnauthorized, type ReportResponse, type ReportTrendsResponse } from "../lib/api";

function formatMonthLabel(month: string): string {
  const [y, m] = month.split("-");
  if (!m) return month;
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const name = names[parseInt(m, 10) - 1] ?? m;
  return y ? `${name} ${y}` : name;
}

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
  const [exportLoading, setExportLoading] = useState(false);

  const [trendsData, setTrendsData] = useState<ReportTrendsResponse | null>(null);
  const [trendsLoading, setTrendsLoading] = useState(true);
  const [trendsMonths, setTrendsMonths] = useState(6);

  const loadTrends = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setTrendsLoading(true);
    const { data: res, error: err } = await reportApi.getTrends({ months: trendsMonths }, token);
    setTrendsLoading(false);
    if (whenUnauthorized(err, logout, navigate)) return;
    if (err) return;
    setTrendsData(res ?? null);
  }, [getToken, trendsMonths, logout, navigate]);

  useEffect(() => {
    loadTrends();
  }, [loadTrends]);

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

  const handleExportCsv = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setExportLoading(true);
    setError("");
    const params =
      rangeMode === "month"
        ? { month }
        : { dateFrom: dateFrom || undefined, dateTo: dateTo || undefined };
    const { error: err } = await reportApi.exportCsv(params, token);
    setExportLoading(false);
    if (whenUnauthorized(err, logout, navigate)) return;
    if (err) setError(err.error ?? "Export failed.");
  }, [getToken, rangeMode, month, dateFrom, dateTo, logout, navigate]);

  return (
    <div className="page">
      <div className="page-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <h1>Report</h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleExportCsv}
          disabled={loading || exportLoading || (rangeMode === "range" && (!dateFrom || !dateTo))}
        >
          {exportLoading ? "Exporting…" : "Export CSV"}
        </button>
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
        <p style={{ margin: "0 0 0.5rem", fontSize: "0.95rem", fontWeight: 600 }}>
          Spending trends
        </p>
        <div className="filters" style={{ marginBottom: "0.75rem" }}>
          <div className="form-group">
            <label>Last</label>
            <select
              value={trendsMonths}
              onChange={(e) => setTrendsMonths(Number(e.target.value))}
            >
              <option value={3}>3 months</option>
              <option value={6}>6 months</option>
              <option value={12}>12 months</option>
              <option value={24}>24 months</option>
            </select>
          </div>
        </div>
        {trendsLoading ? (
          <p>Loading…</p>
        ) : trendsData?.points && trendsData.points.length > 0 ? (
          <div className="report-chart">
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart
                data={trendsData.points.map((p) => ({
                  ...p,
                  total: Number(p.total),
                  label: formatMonthLabel(p.month),
                }))}
                margin={{ top: 8, right: 8, left: 8, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="trendsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12 }}
                />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => String(v)} />
                <Tooltip
                  formatter={(value: number) => [Number(value).toFixed(2), "Total"]}
                  labelFormatter={(label) => label}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="url(#trendsFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="empty-state">No spending data in this range.</p>
        )}
      </div>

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
                  {data.byCategory.map((row) => {
                    const total = Number(row.total);
                    const budget = row.budget != null ? Number(row.budget) : null;
                    return (
                      <li key={row.categoryId}>
                        <span>{row.categoryName}</span>
                        <span>
                          {total.toFixed(2)}
                          {budget != null && budget > 0 && (
                            <span className="report-budget" style={{ marginLeft: "0.5rem", color: "#64748b", fontSize: "0.9rem" }}>
                              / {budget.toFixed(2)} budget
                              {total > budget && (
                                <span style={{ color: "#dc2626", marginLeft: "0.25rem" }}> (over)</span>
                              )}
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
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
