import { describe, expect, it } from "vitest";
import { confirmado } from "./confirmacion";

describe("confirmación antes de enviar", () => {
  it("sin el campo de la vista previa no hay envío", () => {
    const f = new FormData();
    f.set("para", "a@b.co");
    expect(confirmado(f)).toBe(false);
    f.set("confirmado", "no");
    expect(confirmado(f)).toBe(false);
    f.set("confirmado", "si");
    expect(confirmado(f)).toBe(true);
  });
});
