import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Login from "./Login";

const mockLogin = vi.fn();
const mockNavigate = vi.fn();
vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => ({ login: mockLogin, token: null }),
}));
vi.mock("react-router-dom", async (importOriginal) => {
  const orig = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...orig,
    useNavigate: () => mockNavigate,
  };
});
vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, authApi: { login: vi.fn() } };
});

describe("Login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders login form and session expired when state has sessionExpired", () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: "/login", state: { sessionExpired: true } }]}>
        <Routes>
          <Route path="/login" element={<Login />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByRole("heading", { name: /log in/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log in/i })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/session expired/i);
  });

  it("does not show session expired when state is missing", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<Login />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows error when submitting empty", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<Login />} />
        </Routes>
      </MemoryRouter>
    );
    await user.click(screen.getByRole("button", { name: /log in/i }));
    expect(screen.getByText(/email and password are required/i)).toBeInTheDocument();
  });

  it("calls authApi.login and navigate on success", async () => {
    const { authApi } = await import("../lib/api");
    vi.mocked(authApi.login).mockResolvedValue({
      data: { token: "jwt", user: { id: "1", email: "a@b.com" } },
      error: undefined,
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<Login />} />
        </Routes>
      </MemoryRouter>
    );
    await user.type(screen.getByLabelText(/email/i), "a@b.com");
    await user.type(screen.getByLabelText(/password/i), "password123");
    await user.click(screen.getByRole("button", { name: /log in/i }));
    await vi.waitFor(() => {
      expect(authApi.login).toHaveBeenCalledWith("a@b.com", "password123");
      expect(mockLogin).toHaveBeenCalledWith({ id: "1", email: "a@b.com" }, "jwt");
      expect(mockNavigate).toHaveBeenCalled();
    });
  });

  it("shows error when login API returns error", async () => {
    const { authApi } = await import("../lib/api");
    vi.mocked(authApi.login).mockResolvedValue({
      data: undefined,
      error: { status: 401, error: "Invalid credentials" },
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<Login />} />
        </Routes>
      </MemoryRouter>
    );
    await user.type(screen.getByLabelText(/email/i), "a@b.com");
    await user.type(screen.getByLabelText(/password/i), "pass");
    await user.click(screen.getByRole("button", { name: /log in/i }));
    await vi.waitFor(() => {
      expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
    });
  });
});
