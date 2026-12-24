import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { Atendimento } from "../../lib/types";
import { server } from "../../test/msw/server";
import { renderizarComProvedores } from "../../test/utils";
import { Aviso } from "../layout/Aviso";
import { StatusAcao } from "./StatusAcao";

const BASE = "http://localhost:8000/api";

const pendente: Atendimento = {
  id: 5, pet: 7, pet_nome: "Luna", tutor_nome: "Ana Clara", pet_vip: false,
  servico: 1, servico_nome: "Banho", pacote: null, data: "2026-09-29", horario: "10:00:00",
  valor: "65.00", transporte: false, transporte_valor: "0.00", manejo_especial: false,
  status: "Pendente", pagamentos: [],
};

describe("StatusAcao", () => {
  // Com o 4G do balcão caindo, o Liberar voltava ao normal e ela achava que tinha
  // liberado. E o erro reaparecia depois, dentro do diálogo de Cancelar.
  it("Liberar que falha avisa na linha e não contamina o diálogo de Cancelar", async () => {
    server.use(
      http.patch(`${BASE}/atendimentos/5/`, () => HttpResponse.json({}, { status: 500 })),
    );

    renderizarComProvedores(<StatusAcao atendimento={pendente} />);
    await userEvent.click(screen.getByRole("button", { name: "Liberar" }));

    expect(await screen.findByText(/Não liberou/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    const dialogo = await screen.findByRole("dialog");
    await waitFor(() => expect(within(dialogo).queryByRole("alert")).not.toBeInTheDocument());
  });

  // "Cancelar este atendimento?" numa lista de vinte linhas deixava a dúvida se o toque
  // tinha sido na linha certa.
  it("o diálogo de cancelar diz de quem é o atendimento", async () => {
    renderizarComProvedores(<StatusAcao atendimento={pendente} />);

    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "Cancelar o atendimento de Luna, Banho, 29/09/2026 às 10:00?",
    );
  });

  // Liberar era um toque sem resposta e sem volta.
  it("Liberar confirma na linha e Desfazer devolve para Pendente", async () => {
    const corpos: unknown[] = [];
    server.use(
      http.patch(`${BASE}/atendimentos/5/`, async ({ request }) => {
        corpos.push(await request.json());
        return HttpResponse.json({});
      }),
    );

    const { rerender } = renderizarComProvedores(<StatusAcao atendimento={pendente} />);
    await userEvent.click(screen.getByRole("button", { name: "Liberar" }));
    await waitFor(() => expect(corpos).toEqual([{ status: "Liberado" }]));
    // A lista recarrega e a mesma linha chega como Liberado.
    rerender(<StatusAcao atendimento={{ ...pendente, status: "Liberado" }} />);

    expect(await screen.findByText("Liberado.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));

    await waitFor(() => expect(corpos).toEqual([{ status: "Liberado" }, { status: "Pendente" }]));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeInTheDocument(),
    );
  });

  it("Desfazer que falha diz que não desfez, e não que não liberou", async () => {
    let chamadas = 0;
    server.use(
      http.patch(`${BASE}/atendimentos/5/`, () => {
        chamadas += 1;
        return chamadas === 1 ? HttpResponse.json({}) : HttpResponse.json({}, { status: 500 });
      }),
    );

    const { rerender } = renderizarComProvedores(<StatusAcao atendimento={pendente} />);
    await userEvent.click(screen.getByRole("button", { name: "Liberar" }));
    await waitFor(() => expect(chamadas).toBe(1));
    rerender(<StatusAcao atendimento={{ ...pendente, status: "Liberado" }} />);
    await userEvent.click(await screen.findByRole("button", { name: "Desfazer" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não desfez.");
  });

  // Com a lista filtrada por Pendente, liberar tira a linha da tela antes da resposta.
  // Sem lugar na linha para o "Liberado. Desfazer", a confirmação vai para o aviso geral.
  it("se a linha some antes da resposta, a confirmação vai para o aviso geral", async () => {
    server.use(
      http.patch(`${BASE}/atendimentos/5/`, async () => {
        await delay(30);
        return HttpResponse.json({});
      }),
    );

    const { rerender } = renderizarComProvedores(
      <>
        <StatusAcao atendimento={pendente} />
        <Aviso />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Liberar" }));
    rerender(<Aviso />);

    expect(await screen.findByText("Atendimento de Luna liberado.")).toBeInTheDocument();
  });
});
