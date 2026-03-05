import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Categories from "./Categories";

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
    categoriesApi: { list: vi.fn(), create: vi.fn(), update: vi.fn() },
  };
});

describe("Categories", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockGetToken.mockReturnValue("token");
    const { categoriesApi } = await import("../lib/api");
    vi.mocked(categoriesApi.list).mockResolvedValue({
      data: { items: [{ id: "food", name: "Food" }] },
      error: undefined,
    });
  });

  it("renders and loads categories", async () => {
    render(
      <MemoryRouter>
        <Categories />
      </MemoryRouter>
    );
    await vi.waitFor(() => {
      expect(screen.getByText(/categories/i)).toBeInTheDocument();
    });
  });

  it("shows error when create fails", async () => {
    const { categoriesApi } = await import("../lib/api");
    vi.mocked(categoriesApi.list).mockResolvedValue({ data: { items: [] }, error: undefined });
    vi.mocked(categoriesApi.create).mockResolvedValue({
      data: undefined,
      error: { status: 400, error: "Name taken" },
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Categories />
      </MemoryRouter>
    );
    await vi.waitFor(() => {
      expect(screen.getByRole("button", { name: /add category/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: /add category/i }));
    await user.type(screen.getByLabelText(/name/i), "New Cat");
    await user.click(screen.getByRole("button", { name: /^add$/i }));
    await vi.waitFor(() => {
      expect(screen.getByText(/name taken/i)).toBeInTheDocument();
    });
  });
});
