import { Link } from "react-router-dom";
import { formatarData } from "../../lib/competencia";
import { formatarPreco } from "../../lib/formato";
import type { Atendimento, StatusAtendimento } from "../../lib/types";
import { Badge } from "../ui/Badge";
import { StatusAcao } from "./StatusAcao";

const VARIANTE_STATUS: Record<StatusAtendimento, "sucesso" | "pendente" | "erro"> = {
  Liberado: "sucesso",
  Pendente: "pendente",
  Cancelado: "erro",
};

/** Três formatos, uma marcação só.
 *
 *  Abaixo de `md` cada linha vira um bloco empilhado: pet e valor em cima, ações
 *  embaixo. Só esconder colunas não bastou: as três que sobravam (Pet, Valor, Ações)
 *  pediam 526px numa caixa de 327px, e Liberar/Cancelar ficavam fora da tela, sem pista
 *  de rolagem. O empilhamento é CSS (`max-md:`) sobre a mesma tabela, e não um segundo
 *  componente de card: coluna nova continua sendo lembrada em um lugar só.
 *
 *  De `md` até `xl` ficam Data, Pet, Valor e Ações. Com as sete colunas a tabela pede
 *  874px, e a área útil só chega a isso em `xl` (1280px menos a sidebar).
 *
 *  O que sai da linha não some da tela: serviço, origem e situação se dobram dentro da
 *  célula do pet. Só a repetição visual é cortada, nunca a informação. */
export function AtendimentoTabela({ atendimentos }: { atendimentos: Atendimento[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-neutro-light/60 bg-creme">
      <table className="w-full text-sm max-md:block">
        <thead className="max-md:hidden">
          <tr className="text-left text-[10px] tracking-[0.12em] text-neutro uppercase">
            <th className="px-6 py-3 font-semibold">Data</th>
            <th className="px-2 py-3 font-semibold">Pet / Tutor</th>
            <th className="hidden px-2 py-3 font-semibold xl:table-cell">Serviço</th>
            <th className="hidden px-2 py-3 font-semibold xl:table-cell">Origem</th>
            <th className="hidden px-2 py-3 font-semibold xl:table-cell">Situação</th>
            <th className="px-2 py-3 text-right font-semibold">Valor</th>
            <th className="px-6 py-3 text-right font-semibold">Ações</th>
          </tr>
        </thead>
        <tbody className="max-md:block">
          {atendimentos.map((a) => {
            const origem = a.pacote !== null ? "Pacote" : "Avulso";
            return (
              <tr
                key={a.id}
                className="border-t border-neutro-light/60 transition-colors hover:bg-creme/50 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-3 max-md:gap-y-2 max-md:p-4 max-md:first:border-t-0"
              >
                <td className="hidden px-6 py-4 whitespace-nowrap md:table-cell">
                  <div className="font-mono font-semibold text-escuro">{formatarData(a.data)}</div>
                  <div className="font-mono text-xs text-neutro">{a.horario.slice(0, 5)}</div>
                </td>
                {/* Nada aqui usa `truncate`: texto que não quebra entra inteiro na largura
                    mínima da célula, e é isso que fazia a tabela crescer além da caixa e
                    levar Valor e Ações para fora. Quebrando a linha, a coluna encolhe
                    até a maior palavra e cede espaço. E "Banho e To…" não dizia a ela
                    qual banho era. */}
                <td className="px-2 py-4 max-md:block max-md:min-w-0 max-md:p-0">
                  <div className="flex items-center gap-3">
                    <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutro-light/40 font-semibold text-escuro xl:flex">
                      {a.pet_nome.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-medium text-escuro">
                        <span>{a.pet_nome}</span>
                        {a.pet_vip && (
                          <Badge variant="vip" className="shrink-0 px-1.5 py-px text-[9px] tracking-wider uppercase">
                            VIP
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-neutro">
                        {a.tutor_nome}
                        <span className="xl:hidden"> · {a.servico_nome}</span>
                      </div>
                      {/* O que as colunas escondidas carregavam. Data e situação decidem se
                          ela precisa agir na linha; a origem diz se aquele valor entra ou
                          não no caixa do mês (invariantes 1 e 2). Nenhum dos três pode
                          depender de rolar a tabela para o lado. */}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 xl:hidden">
                        <span className="font-mono text-xs whitespace-nowrap text-neutro md:hidden">
                          {formatarData(a.data)} · {a.horario.slice(0, 5)}
                        </span>
                        <Badge variant={VARIANTE_STATUS[a.status]}>{a.status}</Badge>
                        <Badge variant="neutro">{origem}</Badge>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="hidden px-2 py-4 text-escuro xl:table-cell">{a.servico_nome}</td>
                <td className="hidden px-2 py-4 xl:table-cell">
                  <Badge variant="neutro">{origem}</Badge>
                </td>
                <td className="hidden px-2 py-4 xl:table-cell">
                  <Badge variant={VARIANTE_STATUS[a.status]}>{a.status}</Badge>
                </td>
                <td className="px-2 py-4 text-right font-mono font-semibold whitespace-nowrap text-escuro max-md:block max-md:p-0">
                  {formatarPreco(a.valor)}
                  {/* Consumo de pacote mostra o preço de referência (invariante 2); sem o
                      aviso, parecia dinheiro entrando igual ao avulso da linha de cima. */}
                  {a.pacote !== null && (
                    <span className="block font-sans text-xs font-normal whitespace-normal text-neutro">
                      já pago no pacote
                    </span>
                  )}
                </td>
                <td className="px-6 py-4 max-md:col-span-2 max-md:block max-md:p-0">
                  {/* Sempre em linha: empilhados, os três alvos davam 150px de altura por
                      atendimento. `items-start` porque o aviso de falha do Liberar desce
                      por baixo dos botões e não pode arrastar o Editar junto. */}
                  <div className="flex items-start justify-end gap-2">
                    <Link
                      to={`/atendimentos/${a.id}/editar`}
                      className="inline-flex min-h-9 items-center text-sm font-medium whitespace-nowrap text-marsala hover:underline pointer-coarse:min-h-11"
                    >
                      Editar
                    </Link>
                    <StatusAcao atendimento={a} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
