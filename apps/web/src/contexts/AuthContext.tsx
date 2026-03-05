import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const STORAGE_KEY = "expense_tracker_auth";

export interface User {
  id: string;
  email: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  ready: boolean;
}

interface AuthContextValue extends AuthState {
  login: (user: User, token: string) => void;
  logout: () => void;
  getToken: () => string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStored(): { user: User; token: string } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as { user: User; token: string };
    if (data?.user?.id && data?.token) return data;
  } catch {
    // ignore
  }
  return null;
}

function saveStored(user: User, token: string) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token }));
}

function clearStored() {
  localStorage.removeItem(STORAGE_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    ready: false,
  });

  useEffect(() => {
    const stored = loadStored();
    if (stored) {
      setState({ user: stored.user, token: stored.token, ready: true });
    } else {
      setState((s) => ({ ...s, ready: true }));
    }
  }, []);

  const login = useCallback((user: User, token: string) => {
    saveStored(user, token);
    setState({ user, token, ready: true });
  }, []);

  const logout = useCallback(() => {
    clearStored();
    setState({ user: null, token: null, ready: true });
  }, []);

  const getToken = useCallback(() => state.token, [state.token]);

  const value: AuthContextValue = {
    ...state,
    login,
    logout,
    getToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
