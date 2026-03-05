import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Expenses from "./Expenses";

const mockGetToken = vi.fn(() => "token");
const mockLogout = vi.fn();
const mockNavigate = vi.fn();
vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => ({ getToken: mockGetToken, logout: mockLogout }),
}));
vi.mock("react-router-dom", async (importOriginal) => {
  const orig = await importOriginal<typeof import("react-router-dom")>();
  return { ...orig, useNavigate: () => mockNavigate };
});
vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return {
    ...actual,
    expensesApi: {
      list: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    categoriesApi: { list: vi.fn() },
  };
});

describe("Expenses", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockGetToken.mockReturnValue("token");
    const { expensesApi, categoriesApi } = await import("../lib/api");
    vi.mocked(expensesApi.list).mockResolvedValue({ data: { items: [] }, error: undefined });
    vi.mocked(categoriesApi.list).mockResolvedValue({
      data: { items: [{ id: "food", name: "Food" }] },
      error: undefined,
    });
  });

  it("renders and loads expenses and categories", async () => {
    render(
      <MemoryRouter>
        <Expenses />
      </MemoryRouter>
    );
    await vi.waitFor(() => {
      expect(screen.getByText(/expenses/i)).toBeInTheDocument();
    });
  });

  it("opens add form and shows validation error when amount invalid", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Expenses />
      </MemoryRouter>
    );
    await vi.waitFor(() => {
      expect(screen.getByRole("button", { name: /add expense/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: /add expense/i }));
    const amountInput = screen.getByRole("spinbutton");
    await user.type(amountInput, "-1");
    await user.click(screen.getByRole("button", { name: /^add$/i }));
    await vi.waitFor(() => {
      expect(screen.getByText(/non-negative number/i)).toBeInTheDocument();
    });
  });

  it("redirects on 401", async () => {
    const { expensesApi } = await import("../lib/api");
    vi.mocked(expensesApi.list).mockResolvedValue({
      data: undefined,
      error: { status: 401, error: "Unauthorized" },
    });
    render(
      <MemoryRouter>
        <Expenses />
      </MemoryRouter>
    );
    await vi.waitFor(() => {
      expect(mockLogout).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith("/login", expect.any(Object));
    });
  });
});
