import { useEffect, useState } from "react";
import { ErroAoCarregar } from "../components/ErroAoCarregar";
import { EstadoVazio } from "../components/EstadoVazio";
import { PacoteForm } from "../components/pacotes/PacoteForm";
import { SaldoBadge } from "../components/pacotes/SaldoBadge";
import { Button } from "../components/ui/Button";
import { Confirmacao } from "../components/ui/Confirmacao";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { Paginacao } from "../components/ui/Paginacao";
import { SeletorMes } from "../components/ui/SeletorMes";
import {
  useAtualizarPacote,
  useCriarPacote,
  useExcluirPacote,
  usePacotes,
} from "../hooks/usePacotes";
import { useMesDaUrl } from "../hooks/useMesDaUrl";
import { mensagemDeErro } from "../lib/api";
import { avisar } from "../lib/aviso";
import {
  formatarData,
  hojeISO,
  inicioDaCompetencia,
  mesDaCompetencia,
  ultimoDiaDoMes,
} from "../lib/competencia";
import { formatarPreco } from "../lib/formato";
import type { Pacote } from "../lib/types";

export function Pacotes() {
  const [mes, setMes] = useMesDaUrl();
  const [texto, setTexto] = useState("");
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(1);
  const [vendendo, setVendendo] = useState(false);
  const [emEdicao, setEmEdicao] = useState<Pacote | null>(null);
  const [aExcluir, setAExcluir] = useState<Pacote | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setBusca(texto);
      setPagina(1);
    }, 300);
    return () => clearTimeout(id);
  }, [texto]);

  const { data, isPending, isError, refetch } = usePacotes(
    inicioDaCompetencia(mes),
    busca,
    pagina,
  );
  const criar = useCriarPacote();
  const excluir = useExcluirPacote();

  function fecharVenda() {
    setVendendo(false);
    criar.reset(); // senão o erro da tentativa anterior reaparece no próximo modal
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl text-tinta">Pacotes</h1>
        <Button onClick={() => setVendendo(true)}>Vender pacote</Button>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-4">
        {/* Rótulo "Mês", não "Mês do pacote": o campo do modal já usa esse nome, e
            dois rótulos iguais na tela deixariam o leitor de tela ambíguo. */}
        <SeletorMes
          valor={mes}
          aoMudar={(m) => {
            setMes(m);
            setPagina(1);
          }}
        />
        <div className="max-w-sm flex-1">
          <Input
            label="Buscar por pet ou tutor"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Luna, Ana..."
          />
        </div>
      </div>

      <div className="mt-6">
        {isError ? (
          <ErroAoCarregar aoTentarDeNovo={() => refetch()} />
        ) : isPending ? (
          <p className="text-sm text-neutro">Carregando...</p>
        ) : data.count === 0 ? (
          <EstadoVazio
            titulo={busca ? "Nenhum pacote encontrado" : "Nenhum pacote neste mês"}
            descricao={
              busca
                ? "Tente outro nome de pet ou tutor."
                : "Venda o primeiro Pacote Fidelidade deste mês."
            }
            acao={
              busca ? undefined : <Button onClick={() => setVendendo(true)}>Vender pacote</Button>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-neutro-light/60 bg-papel">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[10px] tracking-[0.12em] text-neutro uppercase">
                    <th className="px-6 py-3 font-semibold">Pet</th>
                    <th className="hidden px-2 py-3 font-semibold md:table-cell">Serviço</th>
                    <th className="px-2 py-3 font-semibold">Saldo</th>
                    <th className="hidden px-2 py-3 text-right font-semibold md:table-cell">
                      Valor pago
                    </th>
                    <th className="hidden py-3 pr-2 pl-8 font-semibold md:table-cell">Validade</th>
                    <th className="px-6 py-3 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {data.results.map((p) => (
                    <tr
                      key={p.id}
                      className="border-t border-neutro-light/60 transition-colors hover:bg-papel/50"
                    >
                      <td className="px-6 py-4">
                        <span className="font-medium text-tinta">{p.pet_nome}</span>
                        <span className="block text-xs text-neutro">{p.tutor_nome}</span>
                        {/* No celular ficam Pet, Saldo e Ações, o que ela confere no
                            balcão. A validade (que decide se o banho sai do pacote)
                            desce para cá em vez de sumir. */}
                        <span className="mt-1 block text-xs text-tinta-suave md:hidden">
                          até <span className="font-mono">{formatarData(p.validade)}</span>
                          <AvisoValidade pacote={p} />
                        </span>
                      </td>
                      <td className="hidden px-2 py-4 text-tinta md:table-cell">{p.servico_nome}</td>
                      <td className="px-2 py-4">
                        <SaldoBadge saldo={p.saldo} total={p.qtd_total} />
                      </td>
                      <td className="hidden px-2 py-4 text-right font-mono font-semibold whitespace-nowrap text-tinta md:table-cell">
                        {formatarPreco(p.valor_pago)}
                      </td>
                      <td className="hidden py-4 pr-2 pl-8 md:table-cell">
                        <span className="font-mono text-tinta-suave">{formatarData(p.validade)}</span>
                        <AvisoValidade pacote={p} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col items-end gap-2 md:flex-row md:justify-end">
                          <Button variant="ghost" onClick={() => setEmEdicao(p)}>
                            Editar
                          </Button>
                          <Button
                            variant="dangerGhost"
                            disabled={excluir.isPending}
                            // reset(): sem isto o diálogo da PRÓXIMA venda abriria já
                            // com o 400 da anterior, acusando uma linha que nem tem
                            // atendimento vinculado.
                            onClick={() => {
                              excluir.reset();
                              setAExcluir(p);
                            }}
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

      <Modal aberto={vendendo} titulo="Vender pacote" aoFechar={fecharVenda}>
        <PacoteForm
          mesPadrao={mes}
          enviando={criar.isPending}
          erro={criar.isError ? mensagemDeErro(criar.error) : undefined}
          aoCancelar={fecharVenda}
          aoSalvar={(dados) =>
            criar.mutate(dados, {
              onSuccess: (pacote) => {
                // O formulário só conhece o id do pet; o nome vem da resposta.
                avisar(pacote?.pet_nome ? `Pacote vendido para ${pacote.pet_nome}.` : "Pacote vendido.");
                fecharVenda();
              },
            })
          }
        />
      </Modal>

      {emEdicao && <ModalEdicao pacote={emEdicao} aoFechar={() => setEmEdicao(null)} />}

      {/* A venda É faturamento (regime de caixa): apagar mexe no caixa do mês da
          compra. onSuccess e não onSettled — no 400 ("já tem atendimento vinculado")
          o diálogo fica de pé mostrando o motivo, que é a única forma de ela
          descobrir o que precisa fazer antes de tentar de novo. */}
      {aExcluir && (
        <Confirmacao
          aberto
          titulo="Excluir venda de pacote"
          mensagem={`Excluir a venda do pacote de ${aExcluir.pet_nome}? A exclusão é permanente e tira ${formatarPreco(aExcluir.valor_pago)} do faturamento.`}
          rotuloConfirmar="Excluir"
          enviando={excluir.isPending}
          erro={excluir.isError ? mensagemDeErro(excluir.error) : undefined}
          aoConfirmar={() =>
            excluir.mutate(aExcluir.id, {
              onSuccess: () => {
                avisar(`Venda do pacote de ${aExcluir.pet_nome} excluída.`);
                setAExcluir(null);
              },
            })
          }
          aoCancelar={() => setAExcluir(null)}
        />
      )}
    </div>
  );
}

/** A validade é o que decide se um banho sai do pacote (invariante 5), então ela
 *  precisa se explicar na lista: "estendida" é o reagendamento que atravessa o mês e
 *  "vencido" com crédito sobrando é dinheiro pago que não vai mais virar banho. */
function AvisoValidade({ pacote }: { pacote: Pacote }) {
  const fimDoMes = ultimoDiaDoMes(mesDaCompetencia(pacote.competencia));
  // Datas ISO comparam certo como string: "2026-10-08" > "2026-09-30".
  if (pacote.validade < hojeISO()) {
    return (
      <span className="block text-xs text-neutro">
        {pacote.saldo > 0 ? `venceu com ${pacote.saldo} sem usar` : "encerrado"}
      </span>
    );
  }
  if (pacote.validade > fimDoMes) {
    return <span className="block text-xs font-medium text-tinta-suave">estendida</span>;
  }
  return null;
}

function ModalEdicao({ pacote, aoFechar }: { pacote: Pacote; aoFechar: () => void }) {
  const atualizar = useAtualizarPacote(pacote.id);
  return (
    <Modal aberto titulo="Editar pacote" aoFechar={aoFechar}>
      <PacoteForm
        inicial={pacote}
        enviando={atualizar.isPending}
        erro={atualizar.isError ? mensagemDeErro(atualizar.error) : undefined}
        aoCancelar={aoFechar}
        aoSalvar={(dados) =>
          atualizar.mutate(dados, {
            onSuccess: () => {
              avisar(`Pacote de ${pacote.pet_nome} atualizado.`);
              aoFechar();
            },
          })
        }
      />
    </Modal>
  );
}
