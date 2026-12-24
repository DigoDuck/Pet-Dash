import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { Aviso } from "../components/layout/Aviso";
import { renderizarComProvedores } from "../test/utils";
import { server } from "../test/msw/server";
import { AtendimentoForm } from "./AtendimentoForm";

const BASE = "http://localhost:8000/api";

function servicosOk() {
  return http.get(`${BASE}/servicos/`, () =>
    HttpResponse.json({
      count: 1, next: null, previous: null,
      results: [{
        id: 1, nome: "Banho", preco_padrao: "60.00", preco_m: null, preco_g: null,
        is_pacote: false, creditos: null, ativo: true,
      }],
    }),
  );
}

/** Catálogo com as três faixas da Patricia: 65 até 10kg, 120 de 10 a 15kg, 150 acima. */
function servicosComFaixas() {
  return http.get(`${BASE}/servicos/`, () =>
    HttpResponse.json({
      count: 1, next: null, previous: null,
      results: [{
        id: 1, nome: "Banho", preco_padrao: "65.00", preco_m: "120.00", preco_g: "150.00",
        is_pacote: false, creditos: null, ativo: true,
      }],
    }),
  );
}

function petsOk(porte = "", flags: Partial<Record<"agressivo" | "otite" | "problema_pele", boolean>> = {}) {
  return http.get(`${BASE}/pets/`, () =>
    HttpResponse.json({
      count: 1, next: null, previous: null,
      results: [{
        id: 7, tutor: 1, tutor_nome: "Ana Clara", nome: "Luna", raca: "", porte,
        ativo: true, created_at: "", vip: false, qtd_visitas: 0, total_gasto: "0.00",
        agressivo: false, otite: false, problema_pele: false, ...flags,
      }],
    }),
  );
}

async function escolherLuna() {
  await userEvent.type(screen.getByLabelText("Pet"), "Luna");
  await waitFor(() => expect(screen.getByText("Luna · Ana Clara")).toBeInTheDocument());
  await userEvent.click(screen.getByText("Luna · Ana Clara"));
}

describe("AtendimentoForm", () => {
  it("escolher serviço pré-preenche o valor com o preço de referência", async () => {
    server.use(servicosOk(), petsOk());

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });

    // Esperar a option carregar via MSW antes de selecionar (senão "value not found").
    await screen.findByRole("option", { name: "Banho" });
    await userEvent.selectOptions(screen.getByLabelText("Serviço"), "1");

    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("60.00"));
  });

  // A Patricia cobra por faixa de peso. Sugerir sempre o preço do pequeno faria ela
  // cobrar R$ 65 de um Golden que custa R$ 150 — todo dia, sem nenhum erro na tela.
  it("sugere o preço da faixa de peso do pet", async () => {
    server.use(servicosComFaixas(), petsOk("G"));

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await escolherLuna();
    await screen.findByRole("option", { name: "Banho" });

    await userEvent.selectOptions(screen.getByLabelText("Serviço"), "1");

    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00"));
  });

  it("faixa sem preço próprio cai no preço do pequeno", async () => {
    // Hidratação custa 30 e a Patricia não deu preço de grande: sugerir 30 (baixo, ela
    // corrige) é melhor do que deixar o campo vazio ou inventar um número.
    server.use(
      http.get(`${BASE}/servicos/`, () =>
        HttpResponse.json({
          count: 1, next: null, previous: null,
          results: [{
            id: 1, nome: "Hidratação", preco_padrao: "30.00", preco_m: null, preco_g: null,
            is_pacote: false, creditos: null, ativo: true,
          }],
        }),
      ),
      petsOk("G"),
    );

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await escolherLuna();
    await screen.findByRole("option", { name: "Hidratação" });

    await userEvent.selectOptions(screen.getByLabelText("Serviço"), "1");

    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("30.00"));
  });

  it("manejo especial acrescenta 40% à sugestão", async () => {
    server.use(servicosComFaixas(), petsOk("P"));

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await escolherLuna();
    await screen.findByRole("option", { name: "Banho" });
    await userEvent.selectOptions(screen.getByLabelText("Serviço"), "1");
    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("65.00"));

    await userEvent.click(screen.getByLabelText(/Manejo especial/));

    // 65 × 1,4 = 91. É sugestão: ela edita por cima se cobrar outro valor.
    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("91.00"));
  });

  /** Catálogo como o de produção: um serviço de atendimento e o Pacote Fidelidade. */
  function servicosComPacote() {
    return http.get(`${BASE}/servicos/`, () =>
      HttpResponse.json({
        count: 2, next: null, previous: null,
        results: [
          {
            id: 1, nome: "Banho", preco_padrao: "65.00", preco_m: null, preco_g: null,
            is_pacote: false, creditos: null, ativo: true,
          },
          {
            id: 5, nome: "Pacote Fidelidade", preco_padrao: "220.00", preco_m: null, preco_g: null,
            is_pacote: true, creditos: 4, ativo: true,
          },
        ],
      }),
    );
  }

  // Invariante 1: o Pacote Fidelidade se vende na tela de Pacotes. Como serviço de um
  // atendimento avulso, os R$ 220 entravam no faturamento além da venda do pacote.
  // Esta é só a metade da tela: quem garante a regra é o serializer.
  it("não oferece o Pacote Fidelidade como serviço do atendimento", async () => {
    server.use(servicosComPacote(), petsOk());

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });

    await screen.findByRole("option", { name: "Banho" });
    expect(screen.queryByRole("option", { name: "Pacote Fidelidade" })).not.toBeInTheDocument();
  });

  // --- Modo edição -------------------------------------------------------------
  //
  // Nenhum destes caminhos tinha teste. O form de edição reusava a lógica de criação:
  // recalculava o vínculo do pacote pelo pacote-ativo DE HOJE e re-sugeria o preço no
  // mount. Os dois corrompiam dado histórico numa ação rotineira (abrir e salvar).

  function atendimentoExistente(over: Record<string, unknown> = {}) {
    return {
      id: 42, pet: 7, pet_nome: "Luna", tutor_nome: "Ana Clara",
      servico: 1, servico_nome: "Banho", pacote: null,
      data: "2026-06-25", horario: "10:00:00", valor: "150.00",
      transporte: false, transporte_valor: "0.00", manejo_especial: false,
      status: "Liberado", pagamentos: [{ id: 1, metodo: "Pix", valor: "150.00" }],
      ...over,
    };
  }

  function renderizarEdicao() {
    return renderizarComProvedores(<AtendimentoForm />, {
      rota: "/atendimentos/42/editar",
      caminho: "/atendimentos/:id/editar",
    });
  }

  // Antes a edição abria um formulário em branco e editável enquanto o registro não
  // chegava. Com a internet lenta do balcão, ela digitava por cima do que ia chegar.
  it("na edição, o formulário só aparece depois que o registro chega", async () => {
    server.use(
      servicosOk(),
      petsOk(),
      http.get(`${BASE}/atendimentos/42/`, async () => {
        await delay("infinite");
        return HttpResponse.json(atendimentoExistente());
      }),
    );

    renderizarEdicao();

    expect(screen.getByText("Carregando...")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument();
  });

  it("atendimento que não existe diz isso e oferece a volta, sem formulário em branco", async () => {
    server.use(
      servicosOk(),
      petsOk(),
      http.get(`${BASE}/atendimentos/42/`, () =>
        HttpResponse.json({ detail: "Não encontrado." }, { status: 404 }),
      ),
    );

    renderizarEdicao();

    expect(await screen.findByText("Atendimento não encontrado")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Voltar para Atendimentos" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument();
  });

  it("falha ao carregar o atendimento oferece tentar de novo", async () => {
    server.use(
      servicosOk(),
      petsOk(),
      http.get(`${BASE}/atendimentos/42/`, () => new HttpResponse(null, { status: 500 })),
    );

    renderizarEdicao();

    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument();
  });

  // O filtro do Pacote Fidelidade não pode esconder o serviço de um registro antigo que
  // já aponta para ele: sem a opção, o campo cairia em "Selecione..." e a edição
  // (corrigir o horário, por exemplo) não salvaria mais.
  it("registro antigo com serviço de pacote mantém a opção na edição", async () => {
    server.use(
      servicosComPacote(),
      petsOk(),
      http.get(`${BASE}/atendimentos/42/`, () =>
        HttpResponse.json(atendimentoExistente({ servico: 5, servico_nome: "Pacote Fidelidade" })),
      ),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
    );

    renderizarEdicao();

    expect(await screen.findByRole("option", { name: "Pacote Fidelidade" })).toBeInTheDocument();
    expect(screen.getByLabelText("Serviço")).toHaveValue("5");
  });

  // Invariante 7: `Atendimento.valor` é o snapshot do que foi cobrado no dia. Abrir a
  // edição não pode reescrevê-lo com o preço do catálogo — a Patricia vem corrigir o
  // horário e sai gravando R$ 65 num banho de Golden que custou R$ 150.
  it("abrir a edição preserva o valor cobrado, não sugere o preço do catálogo", async () => {
    server.use(
      servicosComFaixas(),
      petsOk("G"),
      http.get(`${BASE}/atendimentos/42/`, () => HttpResponse.json(atendimentoExistente())),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
    );

    renderizarEdicao();

    // Espera o registro hidratar o form...
    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00"));
    // ...e o catálogo carregar, que é o gatilho da sugestão. Se algum efeito ainda
    // sugerir preço na edição, é aqui que o valor histórico vira R$ 65,00.
    await screen.findByRole("option", { name: "Banho" });
    await new Promise((r) => setTimeout(r, 50));

    expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00");
  });

  // Invariante 1: o consumo de pacote é excluído do faturamento pelo `pacote_id`.
  // Desvincular no PATCH transforma o banho em avulso e fatura de novo um dinheiro que
  // já entrou na venda do pacote.
  it("editar um consumo de pacote sem saldo preserva o vínculo com o pacote", async () => {
    let enviado: Record<string, unknown> | null = null;
    server.use(
      servicosComFaixas(),
      petsOk("P"),
      http.get(`${BASE}/atendimentos/42/`, () =>
        HttpResponse.json(atendimentoExistente({ pacote: 3, pagamentos: [] })),
      ),
      // O pacote está esgotado: é o 4º banho dele. É o caso mais comum de edição —
      // liberar o último banho do mês.
      http.get(`${BASE}/pets/7/pacote-ativo/`, () =>
        HttpResponse.json({
          id: 3, pet: 7, servico: 1, competencia: "2026-06-01", qtd_total: 4,
          valor_pago: "290.00", data_compra: "2026-06-01", validade: "2026-06-30", saldo: 0,
        }),
      ),
      http.patch(`${BASE}/atendimentos/42/`, async ({ request }) => {
        enviado = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 42 });
      }),
    );

    renderizarEdicao();
    await screen.findByDisplayValue("2026-06-25");

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(enviado).not.toBeNull());
    expect(enviado!.pacote).toBe(3);
  });

  // Editar um avulso de um pet que HOJE tem pacote com saldo vinculava o atendimento
  // antigo ao pacote novo e, de quebra, apagava os pagamentos (o update do serializer
  // recria as linhas a partir do payload).
  it("editar um avulso não o vincula ao pacote atual nem apaga os pagamentos", async () => {
    let enviado: Record<string, unknown> | null = null;
    server.use(
      servicosComFaixas(),
      petsOk("P"),
      http.get(`${BASE}/atendimentos/42/`, () => HttpResponse.json(atendimentoExistente())),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () =>
        HttpResponse.json({
          id: 9, pet: 7, servico: 1, competencia: "2026-07-01", qtd_total: 4,
          valor_pago: "290.00", data_compra: "2026-07-01", validade: "2026-07-31", saldo: 3,
        }),
      ),
      http.patch(`${BASE}/atendimentos/42/`, async ({ request }) => {
        enviado = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 42 });
      }),
    );

    renderizarEdicao();
    await screen.findByDisplayValue("2026-06-25");

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(enviado).not.toBeNull());
    expect(enviado!.pacote).toBeNull();
    expect(enviado!.pagamentos).toHaveLength(1);
  });

  // Teclado brasileiro: "140,00" chegava cru ao DecimalField e voltava 400, e a soma dos
  // pagamentos virava "R$ NaN" na tela.
  it("valores com vírgula conferem na tela e saem com ponto", async () => {
    let enviado: Record<string, unknown> | null = null;
    server.use(
      servicosOk(),
      petsOk("P"),
      http.get(`${BASE}/atendimentos/42/`, () => HttpResponse.json(atendimentoExistente())),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
      http.patch(`${BASE}/atendimentos/42/`, async ({ request }) => {
        enviado = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 42 });
      }),
    );

    renderizarEdicao();
    await screen.findByDisplayValue("2026-06-25");

    await userEvent.clear(screen.getByLabelText("Valor do serviço"));
    await userEvent.type(screen.getByLabelText("Valor do serviço"), "140,00");
    await userEvent.clear(screen.getByLabelText("Valor"));
    await userEvent.type(screen.getByLabelText("Valor"), "140,00");

    expect(screen.getByText("Soma confere")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(enviado).not.toBeNull());
    expect(enviado!.valor).toBe("140.00");
    expect(enviado!.pagamentos).toEqual([{ metodo: "Pix", valor: "140.00" }]);
  });

  it("pet com pacote vincula e esconde os pagamentos", async () => {
    server.use(
      servicosOk(),
      petsOk(),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () =>
        HttpResponse.json({
          id: 3, pet: 7, servico: 1, competencia: "2026-07-01", qtd_total: 4,
          valor_pago: "220.00", data_compra: "2026-07-01", validade: "2026-07-31", saldo: 3,
        }),
      ),
    );

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await escolherLuna();

    expect(await screen.findByText(/Sai do pacote de julho/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Adicionar pagamento" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Alertas deste pet/i)).not.toBeInTheDocument();
    // O valor do consumo é referência; a tela diz que não é cobrado de novo.
    expect(screen.getByText(/Preço de referência\. Não é cobrado agora/)).toBeInTheDocument();
  });

  it("'cobrar como avulso' desvincula e revela os pagamentos", async () => {
    server.use(
      servicosOk(),
      petsOk(),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () =>
        HttpResponse.json({
          id: 3, pet: 7, servico: 1, competencia: "2026-07-01", qtd_total: 4,
          valor_pago: "220.00", data_compra: "2026-07-01", validade: "2026-07-31", saldo: 3,
        }),
      ),
    );

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await escolherLuna();
    await screen.findByText(/Sai do pacote de julho/);

    await userEvent.click(screen.getByRole("button", { name: "Cobrar como avulso" }));

    expect(screen.getByRole("button", { name: "Adicionar pagamento" })).toBeInTheDocument();
    expect(screen.queryByText(/Sai do pacote de julho/)).not.toBeInTheDocument();

    // O caminho de volta: antes, só trocando o pet de novo.
    await userEvent.click(screen.getByRole("button", { name: "Usar o pacote" }));
    expect(screen.getByText(/Sai do pacote de julho/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Adicionar pagamento" })).not.toBeInTheDocument();
  });

  it("não deixa salvar enquanto a busca do pacote não volta", async () => {
    server.use(
      servicosOk(),
      petsOk(),
      http.get(`${BASE}/pets/7/pacote-ativo/`, async () => {
        await delay("infinite");
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await escolherLuna();

    // O rótulo diz por que o botão está parado.
    expect(screen.getByRole("button", { name: "Verificando pacote..." })).toBeDisabled();
  });

  it("salvar sem escolher o serviço avisa no próprio campo", async () => {
    server.use(servicosOk(), petsOk());

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Escolha o serviço")).toBeInTheDocument();
    // O horário é obrigatório no model; o aviso fica no campo, não num erro sem nome.
    expect(screen.getByText("Informe o horário")).toBeInTheDocument();
  });

  // A queixa da Patricia: sem pacote, o banho virava avulso sem nenhum aviso.
  it("pet sem pacote valendo na data avisa que o banho é avulso", async () => {
    server.use(
      servicosOk(),
      petsOk(),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
    );

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await escolherLuna();

    expect(await screen.findByText("Cobrado como avulso")).toBeInTheDocument();
    expect(screen.getByText(/não tem pacote valendo em/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /registre a venda em Pacotes/ })).toHaveAttribute(
      "href",
      "/pacotes",
    );
  });

  // Validade estendida: o pacote de setembro vale em outubro. Buscar pelo mês perdia isso.
  it("busca o pacote pela data do banho, não só pelo mês", async () => {
    let url: URL | null = null;
    server.use(
      servicosOk(),
      petsOk(),
      http.get(`${BASE}/pets/7/pacote-ativo/`, ({ request }) => {
        url = new URL(request.url);
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await userEvent.type(screen.getByLabelText("Data"), "2026-10-05");
    await escolherLuna();

    await waitFor(() => expect(url?.searchParams.get("data")).toBe("2026-10-05"));
    expect(url!.searchParams.get("competencia")).toBe("2026-10-01");
  });

  it("pet com pacote saldo 0 cai em avulso com aviso", async () => {
    server.use(
      servicosOk(),
      petsOk(),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () =>
        HttpResponse.json({
          id: 3, pet: 7, servico: 1, competencia: "2026-07-01", qtd_total: 4,
          valor_pago: "220.00", data_compra: "2026-07-01", validade: "2026-07-31", saldo: 0,
        }),
      ),
    );

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await escolherLuna();

    expect(await screen.findByText(/já usou os 4 créditos/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Adicionar pagamento" })).toBeInTheDocument();
  });

  // O flag do pet é o motivo de o PR existir: ela não pode depender de lembrar que o
  // Thor morde. Pré-marcar sem trazer os 40% junto seria pior que não pré-marcar —
  // o checkbox diria "+40%" e o valor sugerido estaria sem eles.
  it("pet cadastrado como agressivo pré-marca o manejo e já sugere com os 40%", async () => {
    server.use(
      servicosComFaixas(),
      petsOk("P", { agressivo: true }),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
    );

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await screen.findByRole("option", { name: "Banho" });
    await userEvent.selectOptions(screen.getByLabelText("Serviço"), "1");
    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("65.00"));

    await escolherLuna();

    expect(await screen.findByText(/cadastrado como agressivo/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Manejo especial/)).toBeChecked();
    // 65 × 1,4 = 91. Se `sugerirValor` receber o `manejoEspecial` velho do watch, fica 65.
    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("91.00"));
  });

  it("otite e problema de pele avisam sem tocar no manejo nem no valor", async () => {
    server.use(
      servicosComFaixas(),
      petsOk("P", { otite: true, problema_pele: true }),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
    );

    renderizarComProvedores(<AtendimentoForm />, { rota: "/atendimentos/novo", caminho: "/atendimentos/novo" });
    await screen.findByRole("option", { name: "Banho" });
    await userEvent.selectOptions(screen.getByLabelText("Serviço"), "1");
    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("65.00"));

    await escolherLuna();

    expect(await screen.findByText(/otite/i)).toBeInTheDocument();
    expect(screen.getByText(/problema de pele/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Manejo especial/)).not.toBeChecked();
    expect(screen.getByLabelText("Valor do serviço")).toHaveValue("65.00");
  });

  // Invariante 7 de novo, pelo caminho novo. Ela abre um atendimento antigo de pet
  // agressivo em que cobrou sem acréscimo; pré-marcar aqui marcaria o checkbox e
  // reescreveria o valor histórico numa ação que era só "corrigir o horário".
  it("abrir a edição de pet agressivo não marca o manejo nem mexe no valor", async () => {
    server.use(
      servicosComFaixas(),
      petsOk("G", { agressivo: true }),
      http.get(`${BASE}/atendimentos/42/`, () => HttpResponse.json(atendimentoExistente())),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
    );

    renderizarEdicao();

    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00"));
    await screen.findByRole("option", { name: "Banho" });
    await new Promise((r) => setTimeout(r, 50));

    expect(screen.getByLabelText(/Manejo especial/)).not.toBeChecked();
    expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00");
    expect(screen.queryByText(/cadastrado como agressivo/i)).not.toBeInTheDocument();
  });

  // Achado 1 (revisão PR 20 Task 3): o Combobox de Pet não é desabilitado na edição, e
  // `escolherPet` reescrevia manejo_especial e valor mesmo lá. Ela abre um atendimento
  // antigo só para corrigir o vínculo do pet — reencostar no campo não pode remarcar o
  // checkbox nem trazer o preço do catálogo por cima do que já foi cobrado.
  it("reselecionar o pet na edição não marca o manejo nem reescreve o valor histórico", async () => {
    server.use(
      servicosComFaixas(),
      petsOk("G", { agressivo: true }),
      http.get(`${BASE}/atendimentos/42/`, () => HttpResponse.json(atendimentoExistente())),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
    );

    renderizarEdicao();

    // Espera o registro hidratar o form e o catálogo carregar antes de reencostar no Pet.
    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00"));
    await screen.findByRole("option", { name: "Banho" });

    await escolherLuna();

    expect(screen.getByLabelText(/Manejo especial/)).not.toBeChecked();
    expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00");
  });

  // Achado 2 (revisão PR 20 Task 3): o onChange do Select de Serviço e do Checkbox de
  // manejo ainda chamavam `sugerirValor` sem checar `editando`. Na edição o porte vem
  // "" (a hidratação não traz o porte do pet) — trocar o serviço ou marcar o manejo
  // sugeria pela faixa errada e apagava o valor histórico (invariante 7).
  it("trocar o serviço na edição não reescreve o valor histórico", async () => {
    server.use(
      servicosComFaixas(),
      petsOk("G"),
      http.get(`${BASE}/atendimentos/42/`, () => HttpResponse.json(atendimentoExistente())),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
    );

    renderizarEdicao();
    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00"));
    await screen.findByRole("option", { name: "Banho" });

    await userEvent.selectOptions(screen.getByLabelText("Serviço"), "1");

    // Sem o gate: porte "" na edição → sugeriria 65,00 (faixa pequeno) por cima do snapshot.
    expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00");
  });

  it("marcar o manejo na edição não reescreve o valor histórico", async () => {
    server.use(
      servicosComFaixas(),
      petsOk("G"),
      http.get(`${BASE}/atendimentos/42/`, () => HttpResponse.json(atendimentoExistente())),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
    );

    renderizarEdicao();
    await waitFor(() => expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00"));
    // Espera o catálogo carregar antes de clicar: sem isto, se `listaServicos` ainda
    // estivesse vazia, `sugerirValor` cairia no early return e o teste passaria mesmo sem
    // o gate — travaria o comportamento errado.
    await screen.findByRole("option", { name: "Banho" });

    await userEvent.click(screen.getByLabelText(/Manejo especial/));

    // O checkbox alterna normalmente, mas o valor histórico fica.
    expect(screen.getByLabelText(/Manejo especial/)).toBeChecked();
    expect(screen.getByLabelText("Valor do serviço")).toHaveValue("150.00");
  });

  // Salvar levava para a lista sem dizer nada: ela procurava a linha para saber se entrou.
  it("salvar confirma qual atendimento foi salvo", async () => {
    server.use(
      servicosOk(),
      petsOk("P"),
      http.get(`${BASE}/atendimentos/42/`, () => HttpResponse.json(atendimentoExistente())),
      http.get(`${BASE}/pets/7/pacote-ativo/`, () => new HttpResponse(null, { status: 204 })),
      http.patch(`${BASE}/atendimentos/42/`, () => HttpResponse.json({ id: 42 })),
    );

    renderizarEdicao();
    // O aviso vive no AppShell, fora da rota do formulário, que sai da tela ao salvar.
    render(<Aviso />);
    await screen.findByDisplayValue("2026-06-25");

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        /Atendimento de .+ salvo: 25\/06\/2026 às \d\d:\d\d\./,
      ),
    );
  });
});
