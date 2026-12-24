import { describe, expect, it } from "vitest";
import { formatarPercentual, formatarPreco } from "./formato";

describe("formatarPreco", () => {
  it("formata o decimal em string que vem da API", () => {
    expect(formatarPreco("1200.00")).toBe("R$ 1.200,00");
    expect(formatarPreco("60.5")).toBe("R$ 60,50");
  });

  it("separa milhar como a planilha: 10.400 não se confunde com 1.040", () => {
    expect(formatarPreco("10400.00")).toBe("R$ 10.400,00");
    expect(formatarPreco("1040.00")).toBe("R$ 1.040,00");
    expect(formatarPreco(1234567.8)).toBe("R$ 1.234.567,80");
  });

  it("formata number, usado nas somas locais", () => {
    expect(formatarPreco(80)).toBe("R$ 80,00");
  });

  // Front e API fazem deploy separados: por alguns minutos a tela nova pede um campo
  // que a API antiga não manda, e Number(undefined) é NaN.
  it("campo ausente vira traço, nunca R$ NaN", () => {
    expect(formatarPreco(undefined as unknown as string)).toBe("—");
    expect(formatarPreco("abc")).toBe("—");
  });
});

describe("formatarPercentual", () => {
  it("converte a fração da API em percentual", () => {
    expect(formatarPercentual("0.6490")).toBe("64,9%");
    expect(formatarPercentual("1.0000")).toBe("100,0%");
    expect(formatarPercentual("0")).toBe("0,0%");
  });

  it("aceita margem negativa (mês no prejuízo)", () => {
    expect(formatarPercentual("-0.2500")).toBe("-25,0%");
  });
});
