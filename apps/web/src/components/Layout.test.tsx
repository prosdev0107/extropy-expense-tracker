import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Layout from "./Layout";
import { AuthProvider } from "../contexts/AuthContext";

vi.mock("../contexts/AuthContext", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({
    user: { id: "1", email: "user@test.com" },
    logout: vi.fn(),
  }),
}));

describe("Layout", () => {
  it("renders header with brand and nav links", () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/expenses"]}>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route path="expenses" element={<div>Expenses page</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByText("Expense Tracker")).toBeInTheDocument();
    expect(screen.getByText("Expenses")).toBeInTheDocument();
    expect(screen.getByText("Categories")).toBeInTheDocument();
    expect(screen.getByText("Report")).toBeInTheDocument();
    expect(screen.getByText("Assistant")).toBeInTheDocument();
    expect(screen.getByText("user@test.com")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log out/i })).toBeInTheDocument();
  });
});
