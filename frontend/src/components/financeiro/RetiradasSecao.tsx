import { useState } from "react";
import {
  useAtualizarRetirada,
  useCriarRetirada,
  useExcluirRetirada,
  useRetiradas,
} from "../../hooks/useRetiradas";
import { mensagemDeErro } from "../../lib/api";
import { avisar } from "../../lib/aviso";
import { formatarData, inicioDaCompetencia, ultimoDiaDoMes } from "../../lib/competencia";
import { normalizarDecimal } from "../../lib/dinheiro";
import { formatarPreco } from "../../lib/formato";
import type { Retirada } from "../../lib/types";
import { ErroAoCarregar } from "../ErroAoCarregar";
import { EstadoVazio } from "../EstadoVazio";
import { Button } from "../ui/Button";
import { Confirmacao } from "../ui/Confirmacao";
import { Modal } from "../ui/Modal";
import { Paginacao } from "../ui/Paginacao";
import { RetiradaForm } from "./RetiradaForm";

export function RetiradasSecao({ mes }: { mes: string }) {
  const [pagina, setPagina] = useState(1);
  const [criando, setCriando] = useState(false);
  const [emEdicao, setEmEdicao] = useState<Retirada | null>(null);
  const [aExcluir, setAExcluir] = useState<Retirada | null>(null);

  // Retirada guarda data real, não competência: o mês vira intervalo (invariante 10
  // vale para o lançamento; o recorte é o mesmo que o dashboard usa para somar).
  const { data, isPending, isError, refetch } = useRetiradas(
    inicioDaCompetencia(mes),
    ultimoDiaDoMes(mes),
    pagina,
  );
  const criar = useCriarRetirada();
  const excluir = useExcluirRetirada();

  function fecharCriacao() {
    setCriando(false);
    criar.reset();
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-xl text-tinta">Retiradas</h2>
        <Button onClick={() => setCriando(true)}>Nova retirada</Button>
      </div>

      <div className="mt-4">
        {isError ? (
          <ErroAoCarregar aoTentarDeNovo={() => refetch()} />
        ) : isPending ? (
          <p className="text-sm text-neutro">Carregando...</p>
        ) : data.count === 0 ? (
          <EstadoVazio
            titulo="Nenhuma retirada neste mês"
            descricao="Registre o pró-labore e as retiradas de lucro deste mês."
            acao={<Button onClick={() => setCriando(true)}>Nova retirada</Button>}
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-neutro-light/60 bg-papel">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] tracking-[0.12em] text-neutro uppercase">
                    <th className="px-6 py-3 font-semibold">Descrição</th>
                    <th className="hidden px-2 py-3 font-semibold md:table-cell">Tipo</th>
                    <th className="hidden px-2 py-3 font-semibold md:table-cell">Data</th>
                    <th className="px-2 py-3 font-semibold text-right">Valor</th>
                    <th className="px-6 py-3 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((retirada) => (
                    <tr
                      key={retirada.id}
                      className="border-t border-neutro-light/60 transition-colors hover:bg-papel/50"
                    >
                      {/* Abaixo de `md`, Tipo e Data se dobram aqui (ver CustosSecao). */}
                      <td className="px-6 py-4">
                        <span className="font-medium text-tinta">{retirada.descricao}</span>
                        <span className="block text-xs text-neutro md:hidden">
                          <span className="font-mono">{formatarData(retirada.data)}</span>
                          {retirada.tipo && ` · ${retirada.tipo}`}
                        </span>
                      </td>
                      <td className="hidden px-2 py-4 text-neutro md:table-cell">
                        {retirada.tipo || "—"}
                      </td>
                      <td className="hidden px-2 py-4 font-mono text-neutro md:table-cell">
                        {formatarData(retirada.data)}
                      </td>
                      <td className="px-2 py-4 text-right font-mono font-semibold whitespace-nowrap text-tinta">
                        {formatarPreco(retirada.valor)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col items-end gap-2 md:flex-row md:justify-end">
                          <Button variant="ghost" onClick={() => setEmEdicao(retirada)}>
                            Editar
                          </Button>
                          <Button
                            variant="dangerGhost"
                            disabled={excluir.isPending}
                            onClick={() => setAExcluir(retirada)}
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

      <Modal aberto={criando} titulo="Nova retirada" aoFechar={fecharCriacao}>
        <RetiradaForm
          mesPadrao={mes}
          enviando={criar.isPending}
          erro={criar.isError ? mensagemDeErro(criar.error) : undefined}
          aoCancelar={fecharCriacao}
          aoSalvar={(dados) =>
            criar.mutate(dados, {
              onSuccess: () => {
                avisar(`Retirada lançada: ${resumoDaRetirada(dados)}.`);
                fecharCriacao();
              },
            })
          }
        />
      </Modal>

      {emEdicao && (
        <ModalEdicao retirada={emEdicao} mes={mes} aoFechar={() => setEmEdicao(null)} />
      )}

      {aExcluir && (
        <Confirmacao
          aberto
          titulo="Excluir retirada"
          // O valor e o dia vão na pergunta: "altera o fechamento do mês" não dizia quanto.
          mensagem={`Excluir a retirada "${aExcluir.descricao}", de ${formatarPreco(aExcluir.valor)} em ${formatarData(aExcluir.data)}? A exclusão é permanente.`}
          rotuloConfirmar="Excluir"
          enviando={excluir.isPending}
          erro={excluir.isError ? mensagemDeErro(excluir.error) : undefined}
          aoConfirmar={() =>
            excluir.mutate(aExcluir.id, {
              onSuccess: () => {
                avisar(`Retirada excluída: ${resumoDaRetirada(aExcluir)}.`);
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

/** "R$ 100,00 em 15/07/2026". Só repete os campos da própria retirada. */
function resumoDaRetirada(retirada: Pick<Retirada, "valor" | "data">): string {
  return `${formatarPreco(normalizarDecimal(retirada.valor))} em ${formatarData(retirada.data)}`;
}

function ModalEdicao({
  retirada,
  mes,
  aoFechar,
}: {
  retirada: Retirada;
  mes: string;
  aoFechar: () => void;
}) {
  const atualizar = useAtualizarRetirada(retirada.id);
  return (
    <Modal aberto titulo="Editar retirada" aoFechar={aoFechar}>
      <RetiradaForm
        inicial={retirada}
        mesPadrao={mes}
        enviando={atualizar.isPending}
        erro={atualizar.isError ? mensagemDeErro(atualizar.error) : undefined}
        aoCancelar={aoFechar}
        aoSalvar={(dados) =>
          atualizar.mutate(dados, {
            onSuccess: () => {
              avisar(`Retirada atualizada: ${resumoDaRetirada(dados)}.`);
              aoFechar();
            },
          })
        }
      />
    </Modal>
  );
}
