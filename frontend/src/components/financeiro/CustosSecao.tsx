import { useState } from "react";
import {
  useAtualizarCusto,
  useCriarCusto,
  useCustos,
  useExcluirCusto,
} from "../../hooks/useCustos";
import { mensagemDeErro } from "../../lib/api";
import { avisar } from "../../lib/aviso";
import { inicioDaCompetencia, mesDaCompetencia, mesPorExtenso } from "../../lib/competencia";
import { normalizarDecimal } from "../../lib/dinheiro";
import { formatarPreco } from "../../lib/formato";
import type { Custo, TipoCusto } from "../../lib/types";
import { ErroAoCarregar } from "../ErroAoCarregar";
import { EstadoVazio } from "../EstadoVazio";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Confirmacao } from "../ui/Confirmacao";
import { Modal } from "../ui/Modal";
import { Paginacao } from "../ui/Paginacao";
import { Select } from "../ui/Select";
import { CustoForm } from "./CustoForm";

const FILTROS: { valor: TipoCusto | ""; rotulo: string }[] = [
  { valor: "", rotulo: "Todos" },
  { valor: "fixo", rotulo: "Fixo" },
  { valor: "variavel", rotulo: "Variável" },
];

export function CustosSecao({ mes }: { mes: string }) {
  const [tipo, setTipo] = useState<TipoCusto | "">("");
  const [pagina, setPagina] = useState(1);
  const [criando, setCriando] = useState(false);
  const [emEdicao, setEmEdicao] = useState<Custo | null>(null);
  const [aExcluir, setAExcluir] = useState<Custo | null>(null);

  const { data, isPending, isError, refetch } = useCustos(inicioDaCompetencia(mes), tipo, pagina);
  const criar = useCriarCusto();
  const excluir = useExcluirCusto();

  function fecharCriacao() {
    setCriando(false);
    criar.reset(); // senão o erro da tentativa anterior reaparece no próximo modal
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-xl text-tinta">Custos</h2>
        <div className="flex items-end gap-3">
          <Select
            label="Tipo"
            value={tipo}
            onChange={(e) => {
              setTipo(e.target.value as TipoCusto | "");
              setPagina(1);
            }}
          >
            {FILTROS.map((f) => (
              <option key={f.valor} value={f.valor}>
                {f.rotulo}
              </option>
            ))}
          </Select>
          <Button onClick={() => setCriando(true)}>Novo custo</Button>
        </div>
      </div>

      <div className="mt-4">
        {isError ? (
          <ErroAoCarregar aoTentarDeNovo={() => refetch()} />
        ) : isPending ? (
          <p className="text-sm text-neutro">Carregando...</p>
        ) : data.count === 0 ? (
          <EstadoVazio
            titulo={tipo ? "Nenhum custo deste tipo no mês" : "Nenhum custo neste mês"}
            descricao={
              tipo
                ? "Troque o filtro ou lance um novo custo."
                : "Lance o aluguel, a energia e os insumos deste mês."
            }
            acao={<Button onClick={() => setCriando(true)}>Novo custo</Button>}
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-neutro-light/60 bg-papel">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] tracking-[0.12em] text-neutro uppercase">
                    <th className="px-6 py-3 font-semibold">Descrição</th>
                    <th className="hidden px-2 py-3 font-semibold md:table-cell">Tipo</th>
                    <th className="hidden px-2 py-3 font-semibold md:table-cell">Categoria</th>
                    <th className="px-2 py-3 font-semibold text-right">Valor</th>
                    <th className="px-6 py-3 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((custo) => (
                    <tr
                      key={custo.id}
                      className="border-t border-neutro-light/60 transition-colors hover:bg-papel/50"
                    >
                      {/* Abaixo de `md`, Tipo e Categoria se dobram aqui: com cinco
                          colunas, Editar e Excluir ficavam fora da tela no celular. */}
                      <td className="px-6 py-4">
                        <span className="font-medium text-tinta">{custo.descricao}</span>
                        <span className="block text-xs text-neutro md:hidden">
                          {custo.tipo === "fixo" ? "Fixo" : "Variável"}
                          {custo.categoria && ` · ${custo.categoria}`}
                        </span>
                      </td>
                      <td className="hidden px-2 py-4 md:table-cell">
                        <Badge variant="neutro">
                          {custo.tipo === "fixo" ? "Fixo" : "Variável"}
                        </Badge>
                      </td>
                      <td className="hidden px-2 py-4 text-neutro md:table-cell">
                        {custo.categoria || "—"}
                      </td>
                      <td className="px-2 py-4 text-right font-mono font-semibold whitespace-nowrap text-tinta">
                        {formatarPreco(custo.valor)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col items-end gap-2 md:flex-row md:justify-end">
                          <Button variant="ghost" onClick={() => setEmEdicao(custo)}>
                            Editar
                          </Button>
                          <Button
                            variant="dangerGhost"
                            disabled={excluir.isPending}
                            onClick={() => setAExcluir(custo)}
                          >
                            Excluir
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacao pagina={pagina} count={data.count} aoMudar={setPagina} />
          </>
        )}
      </div>

      <Modal aberto={criando} titulo="Novo custo" aoFechar={fecharCriacao}>
        <CustoForm
          mesPadrao={mes}
          enviando={criar.isPending}
          erro={criar.isError ? mensagemDeErro(criar.error) : undefined}
          aoCancelar={fecharCriacao}
          aoSalvar={(dados) =>
            criar.mutate(dados, {
              onSuccess: () => {
                avisar(`Custo lançado: ${resumoDoCusto(dados)}.`);
                fecharCriacao();
              },
            })
          }
        />
      </Modal>

      {emEdicao && (
        <ModalEdicao custo={emEdicao} mes={mes} aoFechar={() => setEmEdicao(null)} />
      )}

      {/* Hard-delete: Custo não tem soft-delete, a linha some e o fechamento do
          mês muda. */}
      {aExcluir && (
        <Confirmacao
          aberto
          titulo="Excluir custo"
          // O valor e o mês vão na pergunta: "altera o fechamento do mês" não dizia quanto.
          mensagem={`Excluir "${aExcluir.descricao}"? Tira ${formatarPreco(aExcluir.valor)} dos custos de ${mesPorExtenso(mesDaCompetencia(aExcluir.competencia))}. A exclusão é permanente.`}
          rotuloConfirmar="Excluir"
          enviando={excluir.isPending}
          erro={excluir.isError ? mensagemDeErro(excluir.error) : undefined}
          aoConfirmar={() =>
            excluir.mutate(aExcluir.id, {
              onSuccess: () => {
                avisar(`Custo excluído: ${resumoDoCusto(aExcluir)}.`);
                setAExcluir(null);
              },
            })
          }
          aoCancelar={() => setAExcluir(null)}
        />
      )}
    </section>
  );
}

/** "Gasolina, R$ 80,00 em julho de 2026". Só repete os campos do próprio custo. */
function resumoDoCusto(custo: Pick<Custo, "descricao" | "valor" | "competencia">): string {
  return `${custo.descricao}, ${formatarPreco(normalizarDecimal(custo.valor))} em ${mesPorExtenso(
    mesDaCompetencia(custo.competencia),
  )}`;
}

function ModalEdicao({
  custo,
  mes,
  aoFechar,
}: {
  custo: Custo;
  mes: string;
  aoFechar: () => void;
}) {
  const atualizar = useAtualizarCusto(custo.id);
  return (
    <Modal aberto titulo="Editar custo" aoFechar={aoFechar}>
      <CustoForm
        inicial={custo}
        mesPadrao={mes}
        enviando={atualizar.isPending}
        erro={atualizar.isError ? mensagemDeErro(atualizar.error) : undefined}
        aoCancelar={aoFechar}
        aoSalvar={(dados) =>
          atualizar.mutate(dados, {
            onSuccess: () => {
              avisar(`Custo atualizado: ${resumoDoCusto(dados)}.`);
              aoFechar();
            },
          })
        }
      />
    </Modal>
  );
}
