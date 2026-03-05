import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { categoriesApi, whenUnauthorized, type Category } from "../lib/api";

export default function Categories() {
  const navigate = useNavigate();
  const { getToken, logout } = useAuth();
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formBudget, setFormBudget] = useState<string>("");
  const [submitLoading, setSubmitLoading] = useState(false);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setLoading(true);
    setError("");
    const { data, error: err } = await categoriesApi.list(token);
    setLoading(false);
    if (whenUnauthorized(err, logout, navigate)) return;
    if (err) {
      setError(err.error ?? "Failed to load categories.");
      return;
    }
    setItems(data?.items ?? []);
  }, [getToken, logout, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setFormName("");
    setFormBudget("");
    setEditingId(null);
    setShowForm(true);
  };

  const openEdit = (c: Category) => {
    setFormName(c.name);
    setFormBudget(c.budget != null ? String(c.budget) : "");
    setEditingId(c.id);
    setShowForm(true);
  };

  const parseBudgetInput = (): number | null => {
    const s = formBudget.trim();
    if (s === "") return null;
    const n = parseFloat(s);
    if (Number.isNaN(n) || n < 0) return null;
    return n;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    if (!token) return;
    const name = formName.trim();
    const editing = items.find((c) => c.id === editingId);
    const isPredefined = editing && !editing.isCustom;
    if (!isPredefined && !name) {
      setError("Name is required.");
      return;
    }
    const budget = parseBudgetInput();
    if (isPredefined && budget === null && formBudget.trim() !== "") {
      setError("Budget must be a number >= 0.");
      return;
    }
    setSubmitLoading(true);
    setError("");
    if (editingId) {
      const updateBody: { name?: string; budget?: number | null } = {};
      if (!isPredefined) updateBody.name = name;
      if (isPredefined) {
        updateBody.budget = budget !== null ? budget : 0;
      } else {
        if (formBudget.trim() !== "") updateBody.budget = budget ?? null;
        else updateBody.budget = budget;
      }
      const { error: err } = await categoriesApi.update(
        editingId,
        updateBody as { name?: string; budget?: number | null },
        token
      );
      setSubmitLoading(false);
      if (whenUnauthorized(err, logout, navigate)) return;
      if (err) {
        setError(err.error ?? "Update failed.");
        return;
      }
      load();
      setShowForm(false);
      setEditingId(null);
    } else {
      const createBody: { name: string; budget?: number } = { name };
      if (budget !== null) createBody.budget = budget;
      const { error: err } = await categoriesApi.create(createBody, token);
      setSubmitLoading(false);
      if (whenUnauthorized(err, logout, navigate)) return;
      if (err) {
        setError(err.error ?? "Create failed.");
        return;
      }
      load();
      setShowForm(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Categories</h1>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          Add category
        </button>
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

      {showForm && (
        <div className="card">
          <h3>
            {editingId
              ? items.find((c) => c.id === editingId)?.isCustom === false
                ? "Set budget"
                : "Edit category"
              : "New category"}
          </h3>
          {editingId && items.find((c) => c.id === editingId)?.isCustom === false && (
            <p style={{ margin: "0 0 1rem", color: "#555" }}>
              Category: <strong>{items.find((c) => c.id === editingId)?.name}</strong>
            </p>
          )}
          <form onSubmit={handleSubmit}>
            {(editingId == null || items.find((c) => c.id === editingId)?.isCustom !== false) && (
              <div className="form-group">
                <label htmlFor="category-name">Name</label>
                <input
                  id="category-name"
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required={editingId == null}
                  disabled={submitLoading}
                />
              </div>
            )}
            <div className="form-group">
              <label htmlFor="category-budget">
                Budget {editingId && items.find((c) => c.id === editingId)?.isCustom === false ? "" : "(optional)"}
              </label>
              <input
                id="category-budget"
                type="number"
                min={0}
                step={0.01}
                value={formBudget}
                onChange={(e) => setFormBudget(e.target.value)}
                placeholder="e.g. 500"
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
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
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
          <div className="empty-state">No categories.</div>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {items.map((c) => (
              <li
                key={c.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0.5rem 0",
                  borderBottom: "1px solid #eee",
                }}
              >
                <span>
                  {c.name}
                  {c.isCustom && (
                    <span style={{ marginLeft: "0.5rem", color: "#666", fontSize: "0.85rem" }}>
                      (custom)
                    </span>
                  )}
                  {c.budget != null && c.budget > 0 && (
                    <span style={{ marginLeft: "0.5rem", color: "#2563eb", fontSize: "0.85rem" }}>
                      Budget: {Number(c.budget).toFixed(2)}
                    </span>
                  )}
                </span>
                <span style={{ display: "flex", gap: "0.5rem" }}>
                  {!c.isCustom && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => openEdit(c)}
                    >
                      {c.budget != null && c.budget > 0 ? "Edit budget" : "Set budget"}
                    </button>
                  )}
                  {c.isCustom && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => openEdit(c)}
                    >
                      Edit
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
