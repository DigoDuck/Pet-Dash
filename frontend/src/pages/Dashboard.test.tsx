import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "../test/msw/server";
import { renderizarComProvedores } from "../test/utils";
import { Dashboard } from "./Dashboard";

const BASE = "http://localhost:8000/api";

const RESUMO = {
  faturamento: "8000.00",
  transporte: "480.00",
  custos: "1500.00",
  retiradas: "2000.00",
  lucro: "6500.00",
  ticket_medio: "80.00",
  margem: "0.8125",
  qtd_atendimentos: 134,
  pets_ativos: 89,
  vip: [],
  top_tutores: [],
  custos_por_categoria: [
    { categoria: "Aluguel", valor: "1200.00" },
    { categoria: "Insumos", valor: "300.00" },
  ],
};

const SERIE = [
  { competencia: "2026-02-01", faturamento: "5000.00", custos: "1000.00", lucro: "4000.00" },
  { competencia: "2026-03-01", faturamento: "6000.00", custos: "1100.00", lucro: "4900.00" },
  { competencia: "2026-04-01", faturamento: "7000.00", custos: "1200.00", lucro: "5800.00" },
  { competencia: "2026-05-01", faturamento: "0.00", custos: "0.00", lucro: "0.00" },
  { competencia: "2026-06-01", faturamento: "7500.00", custos: "1400.00", lucro: "6100.00" },
  { competencia: "2026-07-01", faturamento: "8000.00", custos: "1500.00", lucro: "6500.00" },
];

const TRANSACOES = [
  { tipo: "pacote", descricao: "Pacote Fidelidade · Mel", valor: "220.00", data: "2026-07-12" },
  { tipo: "atendimento", descricao: "Banho e tosa · Luna", valor: "95.00", data: "2026-07-10" },
  { tipo: "retirada", descricao: "Pró-labore", valor: "2000.00", data: "2026-07-05" },
  { tipo: "custo", descricao: "Aluguel", valor: "1200.00", data: "2026-07-01" },
];

function servirTudo(serie = SERIE, resumo: object = RESUMO) {
  server.use(
    http.get(`${BASE}/dashboard/`, () => HttpResponse.json(resumo)),
    http.get(`${BASE}/dashboard/serie/`, () => HttpResponse.json(serie)),
    http.get(`${BASE}/dashboard/transacoes/`, () => HttpResponse.json(TRANSACOES)),
  );
}

function renderizar(rota = "/") {
  return renderizarComProvedores(<Dashboard />, { rota, caminho: "/" });
}

/** O bloco da conta, já carregado. "R$ 8.000,00" sozinho não serve de âncora: o mesmo
 *  valor aparece na conta e na linha de julho da tabela dos meses. */
async function conta(mes = "julho de 2026") {
  return screen.findByRole("region", { name: `Conta de ${mes}` });
}

/** A linha da conta com aquele nome: rótulo, valor e frase de apoio. */
function linha(bloco: HTMLElement, rotulo: string): HTMLElement {
  return within(bloco).getByText(rotulo).parentElement as HTMLElement;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 13)); // 13/07/2026
});

afterEach(() => vi.useRealTimers());

describe("Dashboard", () => {
  it("busca a conta, a série dos 6 meses que terminam no mês, e o feed", async () => {
    const urls: string[] = [];
    server.use(
      http.get(`${BASE}/dashboard/`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(RESUMO);
      }),
      http.get(`${BASE}/dashboard/serie/`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(SERIE);
      }),
      http.get(`${BASE}/dashboard/transacoes/`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(TRANSACOES);
      }),
    );

    renderizar();

    await conta();
    // Fevereiro é o primeiro dos 6 meses terminando em julho; conta e feed olham só julho.
    expect(urls.filter((u) => u.includes("inicio=2026-07-01&fim=2026-07-31"))).toHaveLength(2);
    expect(urls.some((u) => u.includes("inicio=2026-02-01&fim=2026-07-31"))).toBe(true);
  });

  it("a conta do mês mostra o que entrou, o que saiu e o lucro, nessa ordem", async () => {
    servirTudo();

    renderizar();

    const bloco = await conta();
    expect(linha(bloco, "Faturamento")).toHaveTextContent("R$ 8.000,00");
    expect(linha(bloco, "Faturamento")).toHaveTextContent(
      "Inclui R$ 480,00 de corridas do triciclo.",
    );
    expect(linha(bloco, "Custos")).toHaveTextContent("− R$ 1.500,00");
    expect(linha(bloco, "Lucro")).toHaveTextContent("R$ 6.500,00");
    expect(linha(bloco, "Lucro")).toHaveTextContent("Margem de 81,3%");
    expect(within(bloco).getByRole("link", { name: "Ver custos" })).toHaveAttribute(
      "href",
      // Leva o mês da tela: revisar julho aqui e abrir os custos de outro mês enganava.
      "/financeiro?mes=2026-07",
    );
  });

  // O lucro e as retiradas ficavam lado a lado sem dizer se um descontava o outro.
  it("as retiradas ficam fora da conta, com a frase que diz isso", async () => {
    servirTudo();

    renderizar();

    const retiradas = linha(await conta(), "Retiradas");
    expect(retiradas).toHaveTextContent("R$ 2.000,00");
    expect(retiradas).toHaveTextContent(
      "Retiradas não entram no lucro: ele é só faturamento menos custos.",
    );
  });

  it("mostra para onde foram os custos, com valor e parcela de cada categoria", async () => {
    servirTudo();

    renderizar();

    const bloco = await conta();
    expect(within(bloco).getByText("Para onde foram os custos")).toBeInTheDocument();
    expect(within(bloco).getByText("Aluguel").parentElement).toHaveTextContent("R$ 1.200,00 (80%)");
    expect(within(bloco).getByText("Insumos").parentElement).toHaveTextContent("R$ 300,00 (20%)");
  });

  it("mostra as visitas, o valor médio por venda e os pets ativos", async () => {
    servirTudo();

    renderizar();

    const bloco = await conta();
    expect(within(bloco).getByText("Visitas liberadas").parentElement).toHaveTextContent("134");
    expect(within(bloco).getByText("Valor médio por venda").parentElement).toHaveTextContent(
      "R$ 80,00",
    );
    expect(within(bloco).getByText("Pets ativos no cadastro").parentElement).toHaveTextContent("89");
  });

  // Sem custo lançado a margem dá 100%: verdade na conta, mentira na vida. O aluguel
  // existe, só não foi digitado.
  it("mês sem custo lançado avisa e oferece lançar, em vez de mostrar margem de 100%", async () => {
    servirTudo(SERIE, {
      ...RESUMO,
      custos: "0.00",
      lucro: "8000.00",
      margem: "1.0000",
      custos_por_categoria: [],
    });

    renderizar();

    const bloco = await conta();
    expect(linha(bloco, "Custos")).toHaveTextContent("R$ 0,00");
    expect(linha(bloco, "Custos")).not.toHaveTextContent("−");
    expect(linha(bloco, "Custos")).toHaveTextContent("Nenhum custo lançado em julho de 2026.");
    expect(within(bloco).getByRole("link", { name: "Lançar custos" })).toHaveAttribute(
      "href",
      "/financeiro?mes=2026-07",
    );
    expect(within(bloco).queryByText(/Margem/)).not.toBeInTheDocument();
    expect(within(bloco).queryByText("Para onde foram os custos")).not.toBeInTheDocument();
  });

  it("Novo atendimento é o botão principal da página", async () => {
    servirTudo();

    renderizar();

    await conta();
    expect(screen.getByRole("button", { name: "Novo atendimento" })).toHaveClass("bg-marsala");
  });

  it("o feed traz entrada com + e saída com −, e data de custo como competência", async () => {
    servirTudo();

    renderizar();

    expect(await screen.findByText("+ R$ 95,00")).toBeInTheDocument();
    expect(screen.getByText("+ R$ 220,00")).toBeInTheDocument();
    expect(screen.getByText("− R$ 2.000,00")).toBeInTheDocument();
    expect(screen.getByText("− R$ 1.200,00")).toBeInTheDocument();
    // Custo tem competência (dia 1 sintético), não data de pagamento: "01/07/2026" seria
    // afirmar um dia que ninguém registrou.
    expect(screen.getByText("Custo · Jul/2026")).toBeInTheDocument();
    expect(screen.getByText("Serviço · 10/07/2026")).toBeInTheDocument();
  });

  it("calcula o crescimento contra o mês anterior a partir da série", async () => {
    // Julho já fechado: comparar só faz sentido com o mês inteiro.
    vi.setSystemTime(new Date(2026, 7, 5));
    servirTudo();

    renderizar("/?mes=2026-07");

    // 8000 vs 7500 em junho = +6,7%. Nenhuma query nova: sai da série dos meses.
    const taxa = await screen.findByText("+6,7%");
    expect(taxa.parentElement).toHaveTextContent("Faturamento +6,7% comparado a Jun");
  });

  // No dia 10, o mês parcial contra o anterior inteiro dava "-60%": um número falso
  // sobre o que ela mais teme. Mês aberto não compara.
  it("mês em andamento não compara, e diz por quê", async () => {
    servirTudo();

    renderizar();

    expect(await screen.findByText("Mês em andamento. Compare quando ele fechar.")).toBeInTheDocument();
    expect(screen.queryByText("+6,7%")).not.toBeInTheDocument();
  });

  // Divisão por zero: com o mês anterior zerado, (8000-0)/0 é Infinity, e "+∞%" numa
  // tela de dinheiro é pior do que não mostrar nada.
  it("não mostra crescimento quando o mês anterior foi zero, e diz por quê", async () => {
    vi.setSystemTime(new Date(2026, 7, 5)); // julho fechado, senão cai no caso acima
    servirTudo([
      { competencia: "2026-06-01", faturamento: "0.00", custos: "0.00", lucro: "0.00" },
      { competencia: "2026-07-01", faturamento: "8000.00", custos: "1500.00", lucro: "6500.00" },
    ]);

    renderizar("/?mes=2026-07");

    expect(await screen.findByText("Sem mês anterior para comparar")).toBeInTheDocument();
    expect(screen.queryByText(/Infinity|NaN|∞/)).not.toBeInTheDocument();
  });

  it("trocar o mês refaz as três consultas e desloca a janela dos meses", async () => {
    const urls: string[] = [];
    const capturar = ({ request }: { request: Request }) => {
      urls.push(request.url);
      return HttpResponse.json(RESUMO);
    };
    server.use(
      http.get(`${BASE}/dashboard/`, capturar),
      http.get(`${BASE}/dashboard/serie/`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(SERIE);
      }),
      http.get(`${BASE}/dashboard/transacoes/`, ({ request }) => {
        urls.push(request.url);
        return HttpResponse.json(TRANSACOES);
      }),
    );

    renderizar();
    await conta();

    fireEvent.change(screen.getByLabelText("Mês"), { target: { value: "2026-06" } });

    await waitFor(() => {
      expect(urls.filter((u) => u.includes("inicio=2026-06-01&fim=2026-06-30"))).toHaveLength(2);
      // A janela dos meses anda junto: 6 meses terminando em junho começam em janeiro.
      expect(urls.some((u) => u.includes("inicio=2026-01-01&fim=2026-06-30"))).toBe(true);
    });
    expect(await conta("junho de 2026")).toBeInTheDocument();
  });

  // Zero é um número, e um número errado numa tela de dinheiro é pior do que a ausência
  // dele: na falha a conta não aparece zerada, aparece a mensagem com o caminho de volta.
  it("erro na conta mostra a mensagem e tenta de novo, sem conta zerada", async () => {
    let falhar = true;
    server.use(
      http.get(`${BASE}/dashboard/`, () =>
        falhar ? new HttpResponse(null, { status: 500 }) : HttpResponse.json(RESUMO),
      ),
      http.get(`${BASE}/dashboard/serie/`, () => HttpResponse.json(SERIE)),
      http.get(`${BASE}/dashboard/transacoes/`, () => HttpResponse.json(TRANSACOES)),
    );
    const user = userEvent.setup();

    renderizar();

    expect(await screen.findByText("Não foi possível carregar a conta do mês.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /Conta de/ })).not.toBeInTheDocument();
    // O botão principal não depende da consulta que falhou.
    expect(screen.getByRole("button", { name: "Novo atendimento" })).toBeInTheDocument();

    falhar = false;
    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

    expect(linha(await conta(), "Lucro")).toHaveTextContent("R$ 6.500,00");
  });

  it("erro no feed não derruba a conta nem a tabela dos meses (blocos independentes)", async () => {
    server.use(
      http.get(`${BASE}/dashboard/`, () => HttpResponse.json(RESUMO)),
      http.get(`${BASE}/dashboard/serie/`, () => HttpResponse.json(SERIE)),
      http.get(`${BASE}/dashboard/transacoes/`, () => new HttpResponse(null, { status: 500 })),
    );

    renderizar();

    expect(
      await screen.findByText("Não foi possível carregar as movimentações."),
    ).toBeInTheDocument();
    expect(await conta()).toBeInTheDocument();
    expect(screen.getByText("Fluxo de caixa")).toBeInTheDocument();
  });

  it("mês sem movimentação mostra os vazios sem quebrar", async () => {
    server.use(
      http.get(`${BASE}/dashboard/`, () =>
        HttpResponse.json({
          ...RESUMO,
          faturamento: "0.00",
          transporte: "0.00",
          custos: "0.00",
          retiradas: "0.00",
          lucro: "0.00",
          ticket_medio: "0.00",
          margem: "0.0000",
          qtd_atendimentos: 0,
          custos_por_categoria: [],
        }),
      ),
      http.get(`${BASE}/dashboard/serie/`, () => HttpResponse.json([])),
      http.get(`${BASE}/dashboard/transacoes/`, () => HttpResponse.json([])),
    );

    renderizar();

    expect(await screen.findByText("Nenhuma movimentação neste mês.")).toBeInTheDocument();
    const bloco = await conta();
    expect(linha(bloco, "Faturamento")).toHaveTextContent("R$ 0,00");
    expect(linha(bloco, "Lucro")).toHaveTextContent("R$ 0,00");
    // Sem corrida no mês, a linha do triciclo não aparece.
    expect(within(bloco).queryByText(/corridas do triciclo/)).not.toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
  });
});
