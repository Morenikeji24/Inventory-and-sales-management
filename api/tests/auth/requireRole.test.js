import { describe, it, expect, vi } from "vitest";
import { requireRole } from "../../src/middleware/requireRole.js";

const run = (middleware, user) => {
  const req = { user };
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  middleware(req, res, next);
  return { res, next };
};

describe("requireRole", () => {
  it("lets through a user with the allowed role", () => {
    const { next } = run(requireRole("ADMIN"), { role: "ADMIN" });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("lets through a user with any one of several allowed roles", () => {
    const { next } = run(requireRole("ADMIN", "MANAGER"), { role: "MANAGER" });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("rejects a user with a different role", () => {
    const { res, next } = run(requireRole("ADMIN"), { role: "STAFF" });
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a request with no user", () => {
    const { res, next } = run(requireRole("ADMIN"), undefined);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a user whose token has no role", () => {
    const { res, next } = run(requireRole("ADMIN"), { id: 1 });
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
