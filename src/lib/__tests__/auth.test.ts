import { test, expect, describe, vi, beforeEach } from "vitest";

// Mock server-only module before importing auth
vi.mock("server-only", () => ({
  default: {},
}));

// Mock next/headers
const mockCookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(() => Promise.resolve(mockCookieStore)),
}));

// Import auth after mocks
import {
  createSession,
  getSession,
  deleteSession,
  verifySession,
  SessionPayload,
} from "@/lib/auth";
import { NextRequest } from "next/server";

// Mock NextRequest for verifySession tests
const createMockRequest = (token?: string) => {
  return {
    cookies: {
      get: vi.fn(() => (token ? { value: token } : undefined)),
    },
  } as unknown as NextRequest;
};

describe("createSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("creates a session with JWT token and sets cookie", async () => {
    const userId = "user-123";
    const email = "test@example.com";

    await createSession(userId, email);

    // Verify cookie was set
    expect(mockCookieStore.set).toHaveBeenCalledOnce();
    const setCall = mockCookieStore.set.mock.calls[0];

    expect(setCall[0]).toBe("auth-token");
    expect(setCall[1]).toBeTypeOf("string"); // JWT token
    expect(setCall[2]).toMatchObject({
      httpOnly: true,
      secure: false, // false in test environment (NODE_ENV !== production)
      sameSite: "lax",
      path: "/",
    });
    expect(setCall[2].expires).toBeInstanceOf(Date);
    // Expires should be roughly 7 days from now (allowing for test execution time)
    const expectedExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    expect(setCall[2].expires.getTime()).toBeGreaterThan(expectedExpiry.getTime() - 5000);
    expect(setCall[2].expires.getTime()).toBeLessThan(expectedExpiry.getTime() + 5000);
  });

  test("sets secure cookie in production environment", async () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";

    await createSession("user-123", "test@example.com");

    const setCall = mockCookieStore.set.mock.calls[0];
    expect(setCall[2].secure).toBe(true);

    process.env.NODE_ENV = originalEnv;
  });
});

describe("getSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns null when no token exists", async () => {
    mockCookieStore.get.mockReturnValue(undefined);

    const session = await getSession();

    expect(session).toBeNull();
  });

  test("returns session payload for valid token", async () => {
    // First create a valid session
    const userId = "user-123";
    const email = "test@example.com";

    // Mock the cookie store to return a valid token after session creation
    await createSession(userId, email);
    const token = mockCookieStore.set.mock.calls[0][1];
    mockCookieStore.get.mockReturnValue({ value: token });

    const session = await getSession();

    expect(session).not.toBeNull();
    expect(session?.userId).toBe(userId);
    expect(session?.email).toBe(email);
    // JWT payload serializes dates as ISO strings
    expect(session?.expiresAt).toBeTypeOf("string");
    expect(new Date(session?.expiresAt as string).toISOString()).toBe(
      session?.expiresAt
    );
  });

  test("returns null for invalid token", async () => {
    mockCookieStore.get.mockReturnValue({ value: "invalid-token" });

    const session = await getSession();

    expect(session).toBeNull();
  });

  test("returns null for expired token", async () => {
    // Create a token with the default secret but expired
    const { SignJWT } = await import("jose");
    const secret = new TextEncoder().encode(
      process.env.JWT_SECRET || "development-secret-key"
    );

    const expiredToken = await new SignJWT({
      userId: "user-123",
      email: "test@example.com",
      expiresAt: new Date(Date.now() - 1000), // 1 second ago
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("-1s") // Already expired
      .setIssuedAt()
      .sign(secret);

    mockCookieStore.get.mockReturnValue({ value: expiredToken });

    const session = await getSession();

    expect(session).toBeNull();
  });

  test("returns null for tampered token", async () => {
    mockCookieStore.get.mockReturnValue({
      value:
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJ1c2VyLTEyMyJ9.tampered-signature",
    });

    const session = await getSession();

    expect(session).toBeNull();
  });

  test("handles token with wrong secret", async () => {
    const { SignJWT } = await import("jose");
    const wrongSecret = new TextEncoder().encode("wrong-secret-key");

    const tokenWithWrongSecret = await new SignJWT({
      userId: "user-123",
      email: "test@example.com",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("7d")
      .setIssuedAt()
      .sign(wrongSecret);

    mockCookieStore.get.mockReturnValue({ value: tokenWithWrongSecret });

    const session = await getSession();

    expect(session).toBeNull();
  });
});

describe("deleteSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("deletes the auth-token cookie", async () => {
    await deleteSession();

    expect(mockCookieStore.delete).toHaveBeenCalledOnce();
    expect(mockCookieStore.delete).toHaveBeenCalledWith("auth-token");
  });
});

describe("verifySession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns null when no token in request cookies", async () => {
    const request = createMockRequest(undefined);

    const session = await verifySession(request);

    expect(session).toBeNull();
  });

  test("returns session payload for valid token in request", async () => {
    const userId = "user-123";
    const email = "test@example.com";

    // Create a valid token
    const { SignJWT } = await import("jose");
    const secret = new TextEncoder().encode(
      process.env.JWT_SECRET || "development-secret-key"
    );

    const token = await new SignJWT({
      userId,
      email,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("7d")
      .setIssuedAt()
      .sign(secret);

    const request = createMockRequest(token);

    const session = await verifySession(request);

    expect(session).not.toBeNull();
    expect(session?.userId).toBe(userId);
    expect(session?.email).toBe(email);
  });

  test("returns null for invalid token in request", async () => {
    const request = createMockRequest("invalid-token");

    const session = await verifySession(request);

    expect(session).toBeNull();
  });

  test("returns null for expired token in request", async () => {
    const { SignJWT } = await import("jose");
    const secret = new TextEncoder().encode(
      process.env.JWT_SECRET || "development-secret-key"
    );

    const expiredToken = await new SignJWT({
      userId: "user-123",
      email: "test@example.com",
      expiresAt: new Date(Date.now() - 1000),
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("-1s")
      .setIssuedAt()
      .sign(secret);

    const request = createMockRequest(expiredToken);

    const session = await verifySession(request);

    expect(session).toBeNull();
  });
});

describe("session payload structure", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("session contains all required fields", async () => {
    const userId = "user-456";
    const email = "another@example.com";

    await createSession(userId, email);
    const token = mockCookieStore.set.mock.calls[0][1];
    mockCookieStore.get.mockReturnValue({ value: token });

    const session = await getSession();

    expect(session).toHaveProperty("userId");
    expect(session).toHaveProperty("email");
    expect(session).toHaveProperty("expiresAt");
    expect(session?.userId).toBe(userId);
    expect(session?.email).toBe(email);
  });

  test("session payload matches SessionPayload interface", async () => {
    const userId = "user-789";
    const email = "interface@example.com";

    await createSession(userId, email);
    const token = mockCookieStore.set.mock.calls[0][1];
    mockCookieStore.get.mockReturnValue({ value: token });

    const session = await getSession();

    // Type check - if this compiles, the interface is satisfied
    const _typeCheck: SessionPayload | null = session;

    expect(session?.userId).toBeTypeOf("string");
    expect(session?.email).toBeTypeOf("string");
    // JWT payload serializes dates as ISO strings
    expect(session?.expiresAt).toBeTypeOf("string");
  });
});
