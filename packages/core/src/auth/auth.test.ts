import { describe, expect, it } from "vitest";
import { safeNextPath, signInSchema, signUpSchema } from "./auth";

describe("signUpSchema", () => {
  it("normalises email and trims the name", () => {
    const result = signUpSchema.parse({
      fullName: "  Asha Rao ",
      email: "  Asha@Example.COM ",
      password: "correct-horse",
    });
    expect(result).toEqual({
      fullName: "Asha Rao",
      email: "asha@example.com",
      password: "correct-horse",
    });
  });

  it.each([
    ["short password", { password: "1234567" }, "password", "Use at least 8 characters"],
    ["too long password", { password: "x".repeat(73) }, "password", "Use 72 characters or fewer"],
    ["bad email", { email: "not-an-email" }, "email", "Enter a valid email address"],
    ["missing name", { fullName: " " }, "fullName", "Enter your name"],
  ])("rejects %s", (_label, override, field, message) => {
    const result = signUpSchema.safeParse({
      fullName: "Asha",
      email: "asha@example.com",
      password: "correct-horse",
      ...override,
    });
    expect(result.success).toBe(false);
    const issue = result.error?.issues.find((i) => i.path[0] === field);
    expect(issue?.message).toBe(message);
  });

  it("gives a friendly message when a field is missing from FormData (null)", () => {
    const result = signUpSchema.safeParse({ fullName: null, email: null, password: null });
    const messages = result.error?.issues.map((i) => i.message);
    expect(messages).toEqual([
      "Enter your name",
      "Enter a valid email address",
      "Enter a password",
    ]);
  });
});

describe("signInSchema", () => {
  it("does not reveal the password policy", () => {
    expect(signInSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });
});

describe("safeNextPath", () => {
  it.each(["/account", "/account/orders?status=open", "/designer/abc#layer-2"])(
    "allows in-app path %s",
    (path) => expect(safeNextPath(path)).toBe(path),
  );

  it.each([
    undefined,
    null,
    42,
    "",
    "account",
    "//evil.com",
    "/\\evil.com",
    "https://evil.com",
    "/ok\\..\\evil",
    "/line\nbreak",
    `/${"a".repeat(600)}`,
  ])("falls back for unsafe value %j", (value) => {
    expect(safeNextPath(value)).toBe("/account");
  });
});
