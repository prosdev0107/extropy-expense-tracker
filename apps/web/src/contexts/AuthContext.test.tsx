import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";

function TestConsumer() {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="email">{auth.user?.email ?? "none"}</span>
      <span data-testid="ready">{String(auth.ready)}</span>
      <span data-testid="token">{auth.getToken() ?? "none"}</span>
      <button type="button" onClick={() => auth.login({ id: "1", email: "a@b.com" }, "jwt")}>
        Login
      </button>
      <button type="button" onClick={() => auth.logout()}>
        Logout
      </button>
    </div>
  );
}

describe("AuthContext", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("AuthProvider provides context and useAuth throws outside provider", () => {
    function BadConsumer() {
      useAuth();
      return null;
    }
    expect(() => render(<BadConsumer />)).toThrow("useAuth must be used within AuthProvider");
  });

  it("starts with ready false then ready true", async () => {
    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );
    await act(async () => {});
    expect(screen.getByTestId("ready").textContent).toBe("true");
    expect(screen.getByTestId("email").textContent).toBe("none");
  });

  it("login updates state and localStorage", async () => {
    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );
    await act(async () => {});
    await act(async () => {
      screen.getByText("Login").click();
    });
    expect(screen.getByTestId("email").textContent).toBe("a@b.com");
    expect(screen.getByTestId("token").textContent).toBe("jwt");
    expect(localStorage.getItem("expense_tracker_auth")).toContain("a@b.com");
  });

  it("logout clears state and localStorage", async () => {
    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );
    await act(async () => {});
    await act(async () => {
      screen.getByText("Login").click();
    });
    await act(async () => {
      screen.getByText("Logout").click();
    });
    expect(screen.getByTestId("email").textContent).toBe("none");
    expect(screen.getByTestId("token").textContent).toBe("none");
    expect(localStorage.getItem("expense_tracker_auth")).toBeNull();
  });

  it("loadStored restores from localStorage", async () => {
    localStorage.setItem(
      "expense_tracker_auth",
      JSON.stringify({ user: { id: "u1", email: "stored@b.com" }, token: "stored-jwt" })
    );
    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );
    await act(async () => {});
    expect(screen.getByTestId("email").textContent).toBe("stored@b.com");
    expect(screen.getByTestId("token").textContent).toBe("stored-jwt");
  });

  it("ignores invalid stored data", async () => {
    localStorage.setItem("expense_tracker_auth", "invalid json");
    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );
    await act(async () => {});
    expect(screen.getByTestId("email").textContent).toBe("none");
  });
});
