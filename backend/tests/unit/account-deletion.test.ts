import { beforeEach, describe, expect, it, vi } from "vitest";

const { deleteUserMock, whereMock } = vi.hoisted(() => ({
  deleteUserMock: vi.fn(),
  whereMock: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { admin: { deleteUser: deleteUserMock } },
  }),
}));

vi.mock("../../src/db", () => ({
  db: {
    delete: () => ({ where: whereMock }),
  },
}));

vi.mock("../../src/lib/crypto", () => ({
  encrypt: vi.fn(),
  decrypt: vi.fn(),
}));

import { deleteAccount } from "../../src/services/auth.service";

const USER_ID = "00000000-0000-4000-8000-000000000001";

beforeEach(() => {
  vi.clearAllMocks();
  whereMock.mockResolvedValue(undefined);
});

describe("deleteAccount", () => {
  it("removes the auth account and then the business row", async () => {
    deleteUserMock.mockResolvedValue({ error: null });

    await deleteAccount(USER_ID);

    expect(deleteUserMock).toHaveBeenCalledWith(USER_ID);
    expect(whereMock).toHaveBeenCalledTimes(1);
  });

  it("still removes business data when the auth account is already gone", async () => {
    deleteUserMock.mockResolvedValue({ error: { message: "User not found" } });

    await deleteAccount(USER_ID);

    expect(whereMock).toHaveBeenCalledTimes(1);
  });

  it("keeps business data when the auth service fails for another reason", async () => {
    deleteUserMock.mockResolvedValue({ error: { message: "service unavailable" } });

    await expect(deleteAccount(USER_ID)).rejects.toThrow("service unavailable");
    expect(whereMock).not.toHaveBeenCalled();
  });
});
