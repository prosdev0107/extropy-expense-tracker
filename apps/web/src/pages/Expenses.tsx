import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  expensesApi,
  categoriesApi,
  whenUnauthorized,
  type Expense,
  type Category,
} from "../lib/api";

export default function Expenses() {
  const navigate = useNavigate();
  const { getToken, logout } = useAuth();
  const [items, setItems] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formAmount, setFormAmount] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategoryId, setFormCategoryId] = useState("");
  const [formDate, setFormDate] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);

  const loadCategories = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    const { data, error: err } = await categoriesApi.list(token);
    if (whenUnauthorized(err, logout, navigate)) return;
    if (data?.items) setCategories(data.items);
  }, [getToken, logout, navigate]);

  const loadExpenses = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setLoading(true);
    setError("");
    const params: { dateFrom?: string; dateTo?: string; categoryId?: string } = {};
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    if (categoryId) params.categoryId = categoryId;
    const { data, error: err } = await expensesApi.list(params, token);
    setLoading(false);
    if (whenUnauthorized(err, logout, navigate)) return;
    if (err) {
      setError(err.error ?? "Failed to load expenses.");
      return;
    }
    setItems(data?.items ?? []);
  }, [getToken, dateFrom, dateTo, categoryId, logout, navigate]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const resetForm = () => {
    setFormAmount("");
    setFormDescription("");
    setFormCategoryId(categories[0]?.id ?? "");
    setFormDate(new Date().toISOString().slice(0, 10));
    setEditingId(null);
    setShowForm(false);
  };

  const openAdd = () => {
    resetForm();
    setFormCategoryId(categories[0]?.id ?? "");
    setShowForm(true);
  };

  const openEdit = (e: Expense) => {
    const id = e.expenseId ?? e.id ?? "";
    setEditingId(id);
    setFormAmount(String(e.amount));
    setFormDescription(e.description ?? "");
    setFormCategoryId(e.categoryId);
    setFormDate(e.date?.slice(0, 10) ?? "");
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    if (!token) return;
    const amount = parseFloat(formAmount);
    if (isNaN(amount) || amount < 0) {
      setError("Amount must be a non-negative number.");
      return;
    }
    if (!formCategoryId || !formDate) {
      setError("Category and date are required.");
      return;
    }
    setSubmitLoading(true);
    setError("");
    if (editingId) {
      const { error: err } = await expensesApi.update(
        editingId,
        {
          amount,
          description: formDescription || undefined,
          categoryId: formCategoryId,
          date: formDate,
        },
        token
      );
      setSubmitLoading(false);
      if (whenUnauthorized(err, logout, navigate)) return;
      if (err) {
        setError(err.error ?? "Update failed.");
        return;
      }
      loadExpenses();
      resetForm();
    } else {
      const { error: err } = await expensesApi.create(
        {
          amount,
          description: formDescription || undefined,
          categoryId: formCategoryId,
          date: formDate,
        },
        token
      );
      setSubmitLoading(false);
      if (whenUnauthorized(err, logout, navigate)) return;
      if (err) {
        setError(err.error ?? "Create failed.");
        return;
      }
      loadExpenses();
      resetForm();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this expense?")) return;
    const token = getToken();
    if (!token) return;
    const { error: err } = await expensesApi.delete(id, token);
    if (whenUnauthorized(err, logout, navigate)) return;
    if (!err) loadExpenses();
  };

  const categoryName = (id: string) =>
    categories.find((c) => c.id === id)?.name ?? id;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Expenses</h1>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          Add expense
        </button>
      </div>

      <div className="filters">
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
        <div className="form-group">
          <label>Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">All</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="form-group error">
          {error}
          {error.includes("Network error") && (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => loadExpenses()} style={{ marginTop: "0.5rem" }}>
              Try again
            </button>
          )}
        </div>
      )}

      {showForm && (
        <div className="card">
          <h3>{editingId ? "Edit expense" : "New expense"}</h3>
          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label>Amount</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                required
                disabled={submitLoading}
              />
            </div>
            <div className="form-group">
              <label>Description</label>
              <input
                type="text"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                disabled={submitLoading}
              />
            </div>
            <div className="form-group">
              <label>Category</label>
              <select
                value={formCategoryId}
                onChange={(e) => setFormCategoryId(e.target.value)}
                required
                disabled={submitLoading}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Date</label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                required
                disabled={submitLoading}
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={submitLoading}>
                {submitLoading ? "Saving…" : editingId ? "Update" : "Add"}
              </button>
              <button
                type="button"
                className="btn"
                onClick={resetForm}
                disabled={submitLoading}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        {loading ? (
          <p>Loading…</p>
        ) : items.length === 0 ? (
          <div className="empty-state">No expenses. Add one above.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((e) => {
                  const id = e.expenseId ?? e.id ?? "";
                  return (
                    <tr key={id}>
                      <td>{e.date}</td>
                      <td>{Number(e.amount).toFixed(2)}</td>
                      <td>{e.description ?? "—"}</td>
                      <td>{categoryName(e.categoryId)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => openEdit(e)}
                        >
                          Edit
                        </button>{" "}
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDelete(id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
