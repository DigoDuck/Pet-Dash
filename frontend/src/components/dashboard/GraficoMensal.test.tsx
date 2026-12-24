import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PontoSerie } from "../../lib/types";
import { GraficoMensal } from "./GraficoMensal";

function ponto(competencia: string, faturamento: string, custos: string): PontoSerie {
  return {
    competencia,
    faturamento,
    custos,
    lucro: String(Number(faturamento) - Number(custos)),
  };
}

function larguras() {
  return screen.getAllByTestId("barra").map((barra) => barra.style.width);
}

describe("GraficoMensal", () => {
  it("mede cada barra contra a maior da série", () => {
    render(
      <GraficoMensal
        serie={[ponto("2026-05-01", "500.00", "250.00"), ponto("2026-06-01", "1000.00", "0.00")]}
        mesSelecionado="2026-06"
      />,
    );

    expect(larguras()).toEqual(["50%", "25%", "100%", "0%"]);
  });

  // Mês sem nenhum movimento zera o máximo da série: sem o guarda, 0/0 vira NaN e o
  // React renderiza width: NaN%. A barra some sem erro no console.
  it("série toda zerada renderiza barras em 0%, sem NaN", () => {
    render(
      <GraficoMensal
        serie={[ponto("2026-05-01", "0.00", "0.00"), ponto("2026-06-01", "0.00", "0.00")]}
        mesSelecionado="2026-06"
      />,
    );

    expect(larguras()).toEqual(["0%", "0%", "0%", "0%"]);
  });

  // Antes as barras não tinham número, e o rótulo acessível arredondava para "R$ 23,2k".
  it("mostra o valor inteiro de cada mês, sem arredondar", () => {
    render(
      <GraficoMensal
        serie={[ponto("2026-06-01", "23194.00", "8145.00")]}
        mesSelecionado="2026-06"
      />,
    );

    const junho = screen.getByRole("row", { name: /Jun/ });
    expect(junho).toHaveTextContent("R$ 23.194,00");
    expect(junho).toHaveTextContent("R$ 8.145,00");
    expect(screen.getByRole("columnheader", { name: "Faturamento" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Custos" })).toBeInTheDocument();
  });

  it("destaca o mês selecionado entre as linhas", () => {
    render(
      <GraficoMensal
        serie={[ponto("2026-05-01", "100.00", "10.00"), ponto("2026-06-01", "200.00", "20.00")]}
        mesSelecionado="2026-06"
      />,
    );

    expect(screen.getByText("Jun")).toHaveClass("text-realce");
    expect(screen.getByText("Mai")).not.toHaveClass("text-realce");
  });

  it("mostra a frase de crescimento quando ela vem", () => {
    render(
      <GraficoMensal
        serie={[ponto("2026-06-01", "200.00", "20.00")]}
        mesSelecionado="2026-06"
        nota="Sem mês anterior para comparar"
      />,
    );

    expect(screen.getByText("Sem mês anterior para comparar")).toBeInTheDocument();
  });
});
