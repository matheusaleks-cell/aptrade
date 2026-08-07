import { describe, it, expect, vi } from "vitest";
import { createWithUniqueCode } from "../unique-code";

function p2002() {
  const err: any = new Error("Unique constraint failed");
  err.code = "P2002";
  return err;
}

describe("createWithUniqueCode", () => {
  it("retorna na primeira tentativa quando não há colisão", async () => {
    const create = vi.fn(async (code: string) => ({ id: "1", code }));
    const result = await createWithUniqueCode(() => "CODE-1", create);
    expect(result).toEqual({ id: "1", code: "CODE-1" });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("gera um novo código e tenta de novo ao colidir (P2002)", async () => {
    let call = 0;
    const generateCode = vi.fn(() => `CODE-${++call}`);
    const create = vi.fn(async (code: string) => {
      if (code === "CODE-1") throw p2002();
      return { id: "2", code };
    });

    const result = await createWithUniqueCode(generateCode, create);
    expect(result).toEqual({ id: "2", code: "CODE-2" });
    expect(create).toHaveBeenCalledTimes(2);
    expect(generateCode).toHaveBeenCalledTimes(2);
  });

  it("propaga o erro original após esgotar as tentativas", async () => {
    const create = vi.fn(async () => { throw p2002(); });
    await expect(createWithUniqueCode(() => "CODE-X", create, 3)).rejects.toMatchObject({ code: "P2002" });
    expect(create).toHaveBeenCalledTimes(3);
  });

  it("propaga imediatamente erros que não são de colisão (P2002)", async () => {
    const otherError = new Error("db offline");
    const create = vi.fn(async () => { throw otherError; });
    await expect(createWithUniqueCode(() => "CODE-Y", create, 3)).rejects.toBe(otherError);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
