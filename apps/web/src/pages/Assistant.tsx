import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { aiApi, whenUnauthorized } from "../lib/api";

type Message = { role: "user" | "assistant" | "error"; text: string };

export default function Assistant() {
  const navigate = useNavigate();
  const { getToken, logout } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    const token = getToken();
    if (!token) {
      logout();
      navigate("/login", { replace: true });
      return;
    }
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text }]);
    setLoading(true);
    const { data, error: err } = await aiApi.chat(text, token);
    setLoading(false);
    if (whenUnauthorized(err, logout, navigate)) return;
    if (err) {
      const message = err.networkError
        ? "Network error. Try again."
        : (err.error ?? "Assistant is temporarily unavailable.");
      setMessages((prev) => [...prev, { role: "error", text: message }]);
      return;
    }
    if (data?.reply) {
      setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>AI Assistant</h1>
      </div>
      <p className="chat-hint">
        Ask questions about your spending, e.g. &ldquo;What were my top categories last month?&rdquo;
      </p>
      <div className="chat-container">
        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="chat-message assistant">
              Send a message to get started.
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`chat-message ${m.role}`}>
              {m.text}
            </div>
          ))}
          {loading && (
            <div className="chat-message assistant">Thinking…</div>
          )}
          <div ref={messagesEndRef} />
        </div>
        <form className="chat-form" onSubmit={handleSubmit}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your expenses…"
            disabled={loading}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
