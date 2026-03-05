import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Assistant from "./Assistant";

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
  return { ...actual, aiApi: { chat: vi.fn() } };
});

describe("Assistant", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mockGetToken.mockReturnValue("token");
    Element.prototype.scrollIntoView = vi.fn();
    const { aiApi } = await import("../lib/api");
    vi.mocked(aiApi.chat).mockResolvedValue({
      data: { reply: "Hello!" },
      error: undefined,
    });
  });

  it("renders assistant page", () => {
    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );
    expect(screen.getByText(/assistant/i)).toBeInTheDocument();
  });

  it("sends message and shows reply", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Assistant />
      </MemoryRouter>
    );
    const input = screen.getByPlaceholderText(/ask about your expenses/i);
    await user.type(input, "Hello");
    await user.click(screen.getByRole("button", { name: /^send$/i }));
    await vi.waitFor(() => {
      expect(screen.getByText("Hello!")).toBeInTheDocument();
    });
  });
});
