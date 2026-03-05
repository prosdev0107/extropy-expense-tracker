import { describe, it, expect, afterEach } from "vitest";
import { getTableNames } from "./dynamo";

describe("getTableNames", () => {
  const orig: Record<string, string | undefined> = {};

  afterEach(() => {
    process.env.USERS_TABLE = orig.USERS_TABLE;
    process.env.EXPENSES_TABLE = orig.EXPENSES_TABLE;
    process.env.CATEGORIES_TABLE = orig.CATEGORIES_TABLE;
  });

  it("returns table names from process.env", () => {
    orig.USERS_TABLE = process.env.USERS_TABLE;
    orig.EXPENSES_TABLE = process.env.EXPENSES_TABLE;
    orig.CATEGORIES_TABLE = process.env.CATEGORIES_TABLE;
    process.env.USERS_TABLE = "users-table";
    process.env.EXPENSES_TABLE = "expenses-table";
    process.env.CATEGORIES_TABLE = "categories-table";
    expect(getTableNames()).toEqual({
      users: "users-table",
      expenses: "expenses-table",
      categories: "categories-table",
    });
  });

  it("returns empty string when env var is missing", () => {
    orig.USERS_TABLE = process.env.USERS_TABLE;
    orig.EXPENSES_TABLE = process.env.EXPENSES_TABLE;
    orig.CATEGORIES_TABLE = process.env.CATEGORIES_TABLE;
    delete process.env.USERS_TABLE;
    delete process.env.EXPENSES_TABLE;
    delete process.env.CATEGORIES_TABLE;
    expect(getTableNames()).toEqual({
      users: "",
      expenses: "",
      categories: "",
    });
  });
});
