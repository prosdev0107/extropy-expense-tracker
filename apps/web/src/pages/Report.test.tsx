import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Report from "./Report";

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
    reportApi: {
      get: vi.fn(),
      getTrends: vi.fn(),
    },
  };
});

describe("Report", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockGetToken.mockReturnValue("token");
    const { reportApi } = await import("../lib/api");
    vi.mocked(reportApi.get).mockResolvedValue({
      data: { total: 100, byCategory: [{ categoryId: "food", categoryName: "Food", total: 50 }] },
      error: undefined,
    });
    vi.mocked(reportApi.getTrends).mockResolvedValue({
      data: { points: [{ month: "2025-01", total: 100 }, { month: "2025-02", total: 80 }] },
      error: undefined,
    });
  });

  it("renders and loads report", async () => {
    render(
      <MemoryRouter>
        <Report />
      </MemoryRouter>
    );
    await vi.waitFor(() => {
      expect(screen.getByText(/report/i)).toBeInTheDocument();
    });
  });

  it("switches to custom date range", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Report />
      </MemoryRouter>
    );
    await vi.waitFor(() => {
      expect(screen.getByText(/report/i)).toBeInTheDocument();
    });
    const periodSelect = screen.getAllByRole("combobox")[0];
    await user.selectOptions(periodSelect, "range");
    expect(screen.getByText("From")).toBeInTheDocument();
  });
});
