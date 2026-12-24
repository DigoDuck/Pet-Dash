import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { mesPorExtenso } from "../../lib/competencia";
import { formatarPercentual, formatarPreco } from "../../lib/formato";
import type { ResumoFinanceiro } from "../../lib/types";
import { Card } from "../ui/Card";
import { CustosPorCategoria } from "./CustosPorCategoria";

// Link de texto dentro da frase de apoio. No toque ganha os 44px de altura.
const LINK =
  "font-medium text-realce hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center";

interface LinhaProps {
  rotulo: string;
  valor: string;
  /** A linha do resultado: maior, depois do traço da soma. */
  destaque?: boolean;
  className?: string;
  /** Frase de apoio embaixo da linha. */
  children?: ReactNode;
}

/** Uma linha de caderno: nome à esquerda, pontilhado, valor em mono à direita. */
function Linha({ rotulo, valor, destaque = false, className = "", children }: LinhaProps) {
  return (
    <div className={`flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <dt
        className={`flex min-w-0 flex-1 items-baseline gap-2 text-tinta ${
          destaque ? "text-base font-semibold" : "text-sm"
        }`}
      >
        {rotulo}
        {/* O pontilhado leva o olho do nome ao valor quando o bloco está largo. */}
        <span
          aria-hidden="true"
          className="min-w-4 flex-1 -translate-y-1 border-b border-dotted border-neutro/40"
        />
      </dt>
      <dd
        className={`font-mono font-semibold whitespace-nowrap text-tinta ${
          destaque ? "text-2xl" : "text-base"
        }`}
      >
        {valor}
      </dd>
      {children && <dd className="w-full text-xs text-neutro">{children}</dd>}
    </div>
  );
}

interface ContaDoMesProps {
  resumo: ResumoFinanceiro;
  /** "2026-07" */
  mes: string;
}

/** A conta do mês escrita como conta: o que entrou, menos o que saiu, igual ao lucro.
 *
 *  Só arruma na tela números que a API já manda. Nenhuma soma é feita aqui: o lucro vem
 *  pronto do backend (faturamento menos custos), e as retiradas ficam fora da conta
 *  porque o backend não as desconta do lucro. */
export function ContaDoMes({ resumo, mes }: ContaDoMesProps) {
  const nomeDoMes = mesPorExtenso(mes);
  // Sem custo lançado, "margem de 100%" é verdade na conta e mentira na vida: o aluguel
  // existe, só não foi digitado. A linha avisa em vez de mostrar a margem.
  const semCustos = Number(resumo.custos) === 0;
  const temCorridas = Number(resumo.transporte) > 0;
  const temCategorias = resumo.custos_por_categoria.length > 0;
  const linkDosCustos = `/financeiro?mes=${mes}`;

  return (
    <Card>
      <section aria-labelledby="conta-do-mes">
        <div className={temCategorias ? "grid gap-x-10 gap-y-8 md:grid-cols-2" : "max-w-xl"}>
          <div>
            <h2 id="conta-do-mes" className="font-display text-xl text-tinta">
              Conta de {nomeDoMes}
            </h2>

            <dl className="mt-5 space-y-3">
              <Linha rotulo="Faturamento" valor={formatarPreco(resumo.faturamento)}>
                {temCorridas && (
                  <>Inclui {formatarPreco(resumo.transporte)} de corridas do triciclo.</>
                )}
              </Linha>

              <Linha
                rotulo="Custos"
                valor={semCustos ? formatarPreco(resumo.custos) : `− ${formatarPreco(resumo.custos)}`}
              >
                {semCustos && <>Nenhum custo lançado em {nomeDoMes}. </>}
                {/* Leva o mês junto: revisar junho aqui e cair nos custos de dezembro
                    enganava. */}
                <Link to={linkDosCustos} className={LINK}>
                  {semCustos ? "Lançar custos" : "Ver custos"}
                </Link>
              </Linha>

              <Linha
                rotulo="Lucro"
                valor={formatarPreco(resumo.lucro)}
                destaque
                className="border-t border-tinta/30 pt-3"
              >
                {!semCustos && <>Margem de {formatarPercentual(resumo.margem)}</>}
              </Linha>

              <Linha rotulo="Retiradas" valor={formatarPreco(resumo.retiradas)} className="pt-4">
                Retiradas não entram no lucro: ele é só faturamento menos custos.
              </Linha>
            </dl>
          </div>

          {temCategorias && (
            <div className="border-neutro-light/60 max-md:border-t max-md:pt-6 md:border-l md:pl-10">
              <CustosPorCategoria categorias={resumo.custos_por_categoria} />
            </div>
          )}
        </div>

        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 border-t border-neutro-light/60 pt-4">
          {[
            ["Visitas liberadas", String(resumo.qtd_atendimentos)],
            // "Ticket médio" pedia uma legenda para dizer o que era. O nome agora diz.
            ["Valor médio por venda", formatarPreco(resumo.ticket_medio)],
            ["Pets ativos no cadastro", String(resumo.pets_ativos)],
          ].map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt className="text-xs text-neutro">{rotulo}</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-tinta">{valor}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Card>
  );
}
