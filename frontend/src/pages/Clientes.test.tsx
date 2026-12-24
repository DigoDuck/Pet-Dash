import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { Aviso } from "../components/layout/Aviso";
import { renderizarComProvedores } from "../test/utils";
import { server } from "../test/msw/server";
import { Clientes } from "./Clientes";

const BASE = "http://localhost:8000/api";

function tutor(id: number, nome: string) {
  return { id, nome, telefone: "71988880001", email: "", ativo: true, created_at: "2026-07-01" };
}

function paginado(results: unknown[], count = results.length) {
  return { count, next: null, previous: null, results };
}

function pet(id: number, nome: string, over: Record<string, unknown> = {}) {
  return {
    id, tutor: 3, tutor_nome: "Camila Souza", nome, raca: "SRD", porte: "M",
    ativo: true, created_at: "2026-01-01", vip: false, qtd_visitas: 0, total_gasto: "0.00",
    agressivo: false, otite: false, problema_pele: false, ...over,
  };
}

// Nome diferente do tutor da tabela de propósito: os destaques ficam na mesma página
// que a lista, e um nome repetido tornaria as buscas por texto ambíguas.
const PET_VIP = {
  id: 7,
  tutor: 3,
  tutor_nome: "Camila Souza",
  nome: "Luna",
  raca: "SRD",
  porte: "M",
  ativo: true,
  created_at: "2026-01-01",
  vip: true,
  qtd_visitas: 4,
  total_gasto: "600.00",
};

const DESTAQUES = {
  faturamento: "8000.00",
  custos: "1500.00",
  retiradas: "2000.00",
  lucro: "6500.00",
  ticket_medio: "80.00",
  margem: "0.8125",
  qtd_atendimentos: 12,
  pets_ativos: 3,
  vip: [PET_VIP],
  top_tutores: [{ id: 3, nome: "Camila Souza", gasto_total: "600.00" }],
  custos_por_categoria: [],
};

// A página passou a consumir /dashboard/ para os Destaques do mês. Sem handler, o MSW
// está em onUnhandledRequest: "error" e derrubaria todos os testes desta suíte.
beforeEach(() => {
  server.use(http.get(`${BASE}/dashboard/`, () => HttpResponse.json(DESTAQUES)));
});

describe("Clientes", () => {
  it("mantém inativa a query da outra aba", async () => {
    const requisicoesTutores: string[] = [];
    const requisicoesPets: Array<{ pagina: string; busca: string }> = [];
    server.use(
      http.get(`${BASE}/tutores/`, ({ request }) => {
        requisicoesTutores.push(new URL(request.url).searchParams.get("search") ?? "");
        return HttpResponse.json(paginado([tutor(1, "Ana Clara")]));
      }),
      http.get(`${BASE}/pets/`, ({ request }) => {
        const url = new URL(request.url);
        requisicoesPets.push({
          pagina: url.searchParams.get("page") ?? "",
          busca: url.searchParams.get("search") ?? "",
        });
        return HttpResponse.json(paginado([pet(7, "Thor")], 51));
      }),
    );

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });
    await screen.findByText("Ana Clara");
    expect(requisicoesPets).toHaveLength(0);

    await userEvent.click(screen.getByRole("button", { name: "Pets" }));
    await screen.findByRole("link", { name: /Thor/ });
    expect(requisicoesPets).toHaveLength(1);
    const tutoresAntesDaBusca = requisicoesTutores.length;

    await userEvent.type(screen.getByLabelText("Buscar por nome do pet ou tutor"), "Thor");
    await waitFor(() => expect(requisicoesPets.at(-1)?.busca).toBe("Thor"));
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await waitFor(() => expect(requisicoesPets.at(-1)?.pagina).toBe("2"));

    expect(requisicoesTutores).toHaveLength(tutoresAntesDaBusca);
  });

  it("o switch troca a lista de tutores para pets", async () => {
    server.use(
      http.get(`${BASE}/tutores/`, () => HttpResponse.json(paginado([tutor(1, "Ana Clara")]))),
      http.get(`${BASE}/pets/`, () => HttpResponse.json(paginado([pet(7, "Thor")]))),
    );

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });
    await screen.findByText("Ana Clara");

    await userEvent.click(screen.getByRole("button", { name: "Pets" }));

    expect(await screen.findByRole("link", { name: /Thor/ })).toHaveAttribute("href", "/pets/7");
    expect(screen.queryByText("Ana Clara")).not.toBeInTheDocument();
  });

  it("a aba Pets mostra as badges de condição", async () => {
    server.use(
      http.get(`${BASE}/tutores/`, () => HttpResponse.json(paginado([tutor(1, "Ana Clara")]))),
      http.get(`${BASE}/pets/`, () =>
        HttpResponse.json(paginado([pet(7, "Thor", { agressivo: true, otite: true })])),
      ),
    );

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });
    await screen.findByText("Ana Clara");

    await userEvent.click(screen.getByRole("button", { name: "Pets" }));

    expect(await screen.findByText("Agressivo")).toBeInTheDocument();
    expect(screen.getByText("Otite")).toBeInTheDocument();
    expect(screen.queryByText("Pele")).not.toBeInTheDocument();
  });

  // A busca da aba de tutores é nome+telefone; a de pets é nome do pet + nome do tutor.
  // Carregar o termo de uma para a outra devolve "nenhum resultado" sem explicar por quê.
  it("trocar de aba limpa a busca e requisita a lista nova", async () => {
    const buscasTutores: string[] = [];
    const buscasPet: string[] = [];
    server.use(
      http.get(`${BASE}/tutores/`, ({ request }) => {
        buscasTutores.push(new URL(request.url).searchParams.get("search") ?? "");
        return HttpResponse.json(paginado([tutor(1, "Ana Clara")]));
      }),
      http.get(`${BASE}/pets/`, ({ request }) => {
        buscasPet.push(new URL(request.url).searchParams.get("search") ?? "");
        return HttpResponse.json(paginado([pet(7, "Thor")]));
      }),
    );

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });
    await screen.findByText("Ana Clara");
    await userEvent.type(screen.getByLabelText("Buscar por nome ou telefone"), "Ana");
    await waitFor(() => expect(buscasTutores).toContain("Ana"));

    await userEvent.click(screen.getByRole("button", { name: "Pets" }));

    await screen.findByRole("link", { name: /Thor/ });
    expect(screen.getByLabelText("Buscar por nome do pet ou tutor")).toHaveValue("");
    expect(buscasPet[0]).toBe("");
  });

  it("restaura a primeira página de pets ao trocar de aba", async () => {
    const requisicoesPets: Array<{ pagina: string; busca: string }> = [];
    server.use(
      http.get(`${BASE}/tutores/`, () => HttpResponse.json(paginado([tutor(1, "Ana Clara")]))),
      http.get(`${BASE}/pets/`, ({ request }) => {
        const url = new URL(request.url);
        requisicoesPets.push({
          pagina: url.searchParams.get("page") ?? "",
          busca: url.searchParams.get("search") ?? "",
        });
        return HttpResponse.json(paginado([pet(7, "Thor")], 51));
      }),
    );

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });
    await screen.findByText("Ana Clara");

    await userEvent.click(screen.getByRole("button", { name: "Pets" }));
    await screen.findByRole("link", { name: /Thor/ });
    const campoBusca = screen.getByLabelText("Buscar por nome do pet ou tutor");
    await userEvent.type(campoBusca, "Thor");
    await waitFor(() => expect(requisicoesPets.at(-1)?.busca).toBe("Thor"));
    await userEvent.clear(campoBusca);
    await waitFor(() => expect(requisicoesPets.at(-1)?.busca).toBe(""));
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await waitFor(() => expect(requisicoesPets.at(-1)?.pagina).toBe("2"));
    expect(await screen.findByText("Página 2 de 2")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Tutores" }));
    await screen.findByText("Ana Clara");
    await userEvent.click(screen.getByRole("button", { name: "Pets" }));

    expect(await screen.findByText("Página 1 de 2")).toBeInTheDocument();
  });

  it("lista os tutores vindos da API", async () => {
    server.use(http.get(`${BASE}/tutores/`, () => HttpResponse.json(paginado([tutor(1, "Ana Clara")]))));

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });

    expect(await screen.findByText("Ana Clara")).toBeInTheDocument();
  });

  it("mostra o estado vazio quando não há tutores", async () => {
    server.use(http.get(`${BASE}/tutores/`, () => HttpResponse.json(paginado([]))));

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });

    expect(await screen.findByText("Nenhum cliente ainda")).toBeInTheDocument();
  });

  it("mostra o erro e permite tentar de novo", async () => {
    server.use(http.get(`${BASE}/tutores/`, () => new HttpResponse(null, { status: 500 })));

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar");
  });

  it("envia o termo de busca para a API", async () => {
    const buscas: string[] = [];
    server.use(
      http.get(`${BASE}/tutores/`, ({ request }) => {
        buscas.push(new URL(request.url).searchParams.get("search") ?? "");
        return HttpResponse.json(paginado([tutor(1, "Ana Clara")]));
      }),
    );

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });
    await screen.findByText("Ana Clara");

    await userEvent.type(screen.getByLabelText("Buscar por nome ou telefone"), "Ana");

    await waitFor(() => expect(buscas).toContain("Ana"));
  });

  it("cria um tutor pelo modal e fecha", async () => {
    let criados = 0;
    server.use(
      http.get(`${BASE}/tutores/`, () => HttpResponse.json(paginado([]))),
      http.post(`${BASE}/tutores/`, async () => {
        criados += 1;
        return HttpResponse.json(tutor(9, "Bruno"), { status: 201 });
      }),
    );

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });
    // Lista vazia sem busca mostra "Novo tutor" no cabeçalho E no EstadoVazio.
    // Esperar o empty renderizar e clicar no primeiro (o do cabeçalho).
    await screen.findByText("Nenhum cliente ainda");
    await userEvent.click(screen.getAllByRole("button", { name: "Novo tutor" })[0]);

    await userEvent.type(screen.getByLabelText("Nome"), "Bruno");
    await userEvent.type(screen.getByLabelText("Telefone"), "71988880004");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(criados).toBe(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  // Migrados do Dashboard. Top tutores por gasto é a mitigação do ponto cego do VIP
  // por pet (invariante 6): sem ele, tutor com vários pets abaixo do limite some.
  it("mostra os destaques do mês: top tutores e pets VIP", async () => {
    server.use(http.get(`${BASE}/tutores/`, () => HttpResponse.json(paginado([tutor(3, "Ana Clara")]))));

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });

    expect(await screen.findByText("Top tutores do mês")).toBeInTheDocument();
    expect(screen.getByText("Pets VIP")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Luna" })).toHaveAttribute("href", "/pets/7");
    expect(screen.getByRole("link", { name: "Camila Souza" })).toHaveAttribute("href", "/clientes/3");
    expect(screen.getByText("4 visitas")).toBeInTheDocument();
  });

  it("erro nos destaques não derruba a tabela de clientes", async () => {
    server.use(
      http.get(`${BASE}/tutores/`, () => HttpResponse.json(paginado([tutor(1, "Ana Clara")]))),
      http.get(`${BASE}/dashboard/`, () => new HttpResponse(null, { status: 500 })),
    );

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });

    expect(await screen.findByText("Não foi possível carregar os pets VIP.")).toBeInTheDocument();
    expect(screen.getByText("Ana Clara")).toBeInTheDocument();
  });

  // Desativar por engano precisa ter volta: o inativo aparece quando ela pede.
  it("Mostrar inativos pede a lista completa e marca quem está inativo", async () => {
    const pedidos: (string | null)[] = [];
    server.use(
      http.get(`${BASE}/tutores/`, ({ request }) => {
        const inativos = new URL(request.url).searchParams.get("inativos");
        pedidos.push(inativos);
        return HttpResponse.json(
          paginado(
            inativos
              ? [tutor(1, "Ana Clara"), { ...tutor(2, "Bruno"), ativo: false }]
              : [tutor(1, "Ana Clara")],
          ),
        );
      }),
    );

    renderizarComProvedores(<Clientes />, { rota: "/clientes", caminho: "/clientes" });
    await screen.findByText("Ana Clara");
    expect(screen.queryByText("Inativo")).not.toBeInTheDocument();

    await userEvent.click(screen.getByLabelText("Mostrar inativos"));

    expect(await screen.findByText("Bruno")).toBeInTheDocument();
    expect(screen.getAllByText("Inativo")).toHaveLength(1);
    expect(pedidos).toEqual([null, "1"]);
  });

  it("criar tutor confirma com o nome de quem foi cadastrado", async () => {
    server.use(
      http.get(`${BASE}/tutores/`, () => HttpResponse.json(paginado([]))),
      http.post(`${BASE}/tutores/`, () => HttpResponse.json(tutor(9, "Bruno"), { status: 201 })),
    );

    renderizarComProvedores(
      <>
        <Clientes />
        <Aviso />
      </>,
      { rota: "/clientes", caminho: "/clientes" },
    );
    await screen.findByText("Nenhum cliente ainda");
    await userEvent.click(screen.getAllByRole("button", { name: "Novo tutor" })[0]);
    await userEvent.type(screen.getByLabelText("Nome"), "Bruno");
    await userEvent.type(screen.getByLabelText("Telefone"), "71988880004");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Tutor cadastrado: Bruno.")).toBeInTheDocument();
  });
});
