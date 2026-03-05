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
    setEditingId(null);
    setShowForm(true);
  };

  const openEdit = (c: Category) => {
    setFormName(c.name);
    setEditingId(c.id);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    if (!token) return;
    const name = formName.trim();
    if (!name) {
      setError("Name is required.");
      return;
    }
    setSubmitLoading(true);
    setError("");
    if (editingId) {
      const { error: err } = await categoriesApi.update(
        editingId,
        { name },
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
      const { error: err } = await categoriesApi.create({ name }, token);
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
          <h3>{editingId ? "Edit category" : "New category"}</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="category-name">Name</label>
              <input
                id="category-name"
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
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
                </span>
                {c.isCustom && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => openEdit(c)}
                  >
                    Edit
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
