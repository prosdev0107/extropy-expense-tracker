import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./contexts/AuthContext";

vi.mock("./components/ProtectedRoute", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div data-testid="protected">{children}</div>,
}));
vi.mock("./components/Layout", () => ({
  default: () => <div>Layout</div>,
}));

describe("App", () => {
  it("renders login at /login", () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByRole("heading", { name: /log in/i })).toBeInTheDocument();
  });

  it("renders signup at /signup", () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/signup"]}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByRole("heading", { name: /sign up/i })).toBeInTheDocument();
  });

  it("renders protected area at /expenses with mock", () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/expenses"]}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByTestId("protected")).toBeInTheDocument();
  });
});
