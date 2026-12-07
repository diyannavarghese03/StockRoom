import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";
import { createAppPrisma, createOptionalAppPrisma } from "../src/lib/prisma.js";

const BASE_ENV = {
  DATABASE_URL: "postgresql://stockroom:admin_secret_pw@localhost:5432/stockroom?schema=public",
  REDIS_URL: "redis://localhost:6379",
};

describe("APP_DATABASE_URL environment & client separation", () => {
  it("allows APP_DATABASE_URL to be omitted in development and test", () => {
    const devEnv = loadEnv({ ...BASE_ENV, NODE_ENV: "development" });
    expect(devEnv.APP_DATABASE_URL).toBeUndefined();
    expect(createOptionalAppPrisma(devEnv)).toBeNull();

    const testEnv = loadEnv({ ...BASE_ENV, NODE_ENV: "test" });
    expect(testEnv.APP_DATABASE_URL).toBeUndefined();
    expect(createOptionalAppPrisma(testEnv)).toBeNull();
  });

  it("requires APP_DATABASE_URL in production and never falls back to DATABASE_URL", () => {
    expect(() =>
      loadEnv({
        ...BASE_ENV,
        NODE_ENV: "production",
        JWT_SECRET: "a_very_strong_random_jwt_secret_value_32_bytes_plus",
      }),
    ).toThrow(/APP_DATABASE_URL/i);

    expect(() =>
      createOptionalAppPrisma({
        NODE_ENV: "production",
        APP_DATABASE_URL: undefined,
      }),
    ).toThrow(/APP_DATABASE_URL/i);

    expect(() => createAppPrisma("")).toThrow(/APP_DATABASE_URL/i);
  });

  it("rejects production APP_DATABASE_URL that reuses DATABASE_URL", () => {
    expect(() =>
      loadEnv({
        ...BASE_ENV,
        NODE_ENV: "production",
        JWT_SECRET: "a_very_strong_random_jwt_secret_value_32_bytes_plus",
        APP_DATABASE_URL: BASE_ENV.DATABASE_URL,
      }),
    ).toThrow(/APP_DATABASE_URL/);
  });

  it("rejects malformed APP_DATABASE_URL without leaking secret strings in error messages", () => {
    const secretLikeToken = "super_secret_leaked_token_12345";
    let caught: unknown;
    try {
      loadEnv({
        ...BASE_ENV,
        NODE_ENV: "development",
        APP_DATABASE_URL: `mysql://user:${secretLikeToken}@localhost:3306/db`,
      });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Error);
    const msg = (caught as Error).message;
    expect(msg).toContain("APP_DATABASE_URL");
    expect(msg).not.toContain(secretLikeToken);
  });

  it("accepts a distinct valid APP_DATABASE_URL in production", async () => {
    const prodEnv = loadEnv({
      ...BASE_ENV,
      NODE_ENV: "production",
      JWT_SECRET: "a_very_strong_random_jwt_secret_value_32_bytes_plus",
      APP_DATABASE_URL:
        "postgresql://stockroom_app:distinct_app_secret@localhost:5432/stockroom?schema=public",
    });

    const appPrisma = createOptionalAppPrisma(prodEnv);
    expect(appPrisma).not.toBeNull();
    await appPrisma?.$disconnect();
  });
});
