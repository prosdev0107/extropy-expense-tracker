/**
 * Auth validation helpers (no DB). Used by auth handler and tests.
 */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export interface RegisterInput {
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function validateRegisterInput(body: RegisterInput | null): { valid: true; email: string } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Email and password are required" };
  }
  if (!body.email || !body.password) {
    return { valid: false, error: "Email and password are required" };
  }
  if (typeof body.password !== "string" || body.password.length < 8) {
    return { valid: false, error: "Password must be at least 8 characters" };
  }
  if (body.confirmPassword !== undefined && body.password !== body.confirmPassword) {
    return { valid: false, error: "Passwords do not match" };
  }
  const email = String(body.email).trim().toLowerCase();
  if (!email) {
    return { valid: false, error: "Email and password are required" };
  }
  if (!isValidEmail(email)) {
    return { valid: false, error: "Invalid email format" };
  }
  return { valid: true, email };
}

export interface LoginInput {
  email?: string;
  password?: string;
}

export function validateLoginInput(body: LoginInput | null): { valid: true; email: string; password: string } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Email and password are required" };
  }
  if (!body.email || !body.password) {
    return { valid: false, error: "Email and password are required" };
  }
  const email = String(body.email).trim().toLowerCase();
  if (!email) {
    return { valid: false, error: "Email and password are required" };
  }
  return { valid: true, email, password: String(body.password) };
}
