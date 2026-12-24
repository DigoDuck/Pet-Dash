import type { ReactNode } from "react";
import { mesCurto, mesDaCompetencia } from "../../lib/competencia";
import { formatarPreco } from "../../lib/formato";
import type { PontoSerie } from "../../lib/types";
import { Card } from "../ui/Card";

/** Largura da barra em porcentagem do maior valor da série.
 *
 *  O `|| 1` não é paranoia: num mês sem nenhum movimento o máximo é 0, a divisão
 *  vira NaN e o React renderiza `width: NaN%`. A barra some sem nenhum erro no
 *  console. */
function larguraPercentual(valor: number, maximo: number): number {
  return (valor / (maximo || 1)) * 100;
}

interface GraficoMensalProps {
  serie: PontoSerie[];
  /** "2026-07": o mês da conta, destacado entre as linhas. */
  mesSelecionado: string;
  /** Frase sobre o crescimento, quando há o que dizer. */
  nota?: ReactNode;
}

/** Faturamento e custos dos últimos meses: uma tabela com o valor inteiro e uma barra
 *  embaixo de cada um.
 *
 *  Eram barras em pé sem número nenhum. Seis meses de valor inteiro em mono não cabem
 *  em cima de barras num telefone de 375px (cada coluna teria 40px), e arredondar para
 *  "R$ 10,4k" contraria a regra de não arredondar dinheiro. Deitadas, cabe o valor
 *  exato em qualquer largura e as colunas ficam alinhadas para comparar de olho.
 *
 *  Sem biblioteca de gráfico: são 12 barras num app cuja usuária tem máquina fraca. */
export function GraficoMensal({ serie, mesSelecionado, nota }: GraficoMensalProps) {
  const maximo = Math.max(
    ...serie.flatMap((ponto) => [Number(ponto.faturamento), Number(ponto.custos)]),
    0,
  );

  return (
    <Card>
      <h2 className="font-display text-xl text-tinta">Fluxo de caixa</h2>
      <p className="mt-1 text-sm text-neutro">Últimos {serie.length} meses</p>
      {nota && <p className="mt-1 text-sm text-neutro">{nota}</p>}

      <table className="mt-5 w-full table-fixed text-sm">
        <caption className="sr-only">Faturamento e custos, mês a mês</caption>
        <colgroup>
          <col className="w-12" />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr className="text-[10px] tracking-[0.12em] text-neutro uppercase">
            <th scope="col" className="pb-2 text-left font-semibold">
              Mês
            </th>
            <th scope="col" className="pb-2 pl-3 text-right font-semibold">
              Faturamento
            </th>
            <th scope="col" className="pb-2 pl-3 text-right font-semibold">
              Custos
            </th>
          </tr>
        </thead>
        <tbody>
          {serie.map((ponto) => {
            const selecionado = mesDaCompetencia(ponto.competencia) === mesSelecionado;
            return (
              <tr key={ponto.competencia} className="border-t border-neutro-light/60">
                <th
                  scope="row"
                  className={`py-2.5 text-left align-top ${
                    selecionado ? "font-semibold text-realce" : "font-normal text-neutro"
                  }`}
                >
                  {mesCurto(ponto.competencia)}
                </th>
                {/* As duas barras medem contra o mesmo máximo: dá para comparar
                    faturamento com custos, e não só mês com mês. */}
                <Celula valor={ponto.faturamento} maximo={maximo} cor="bg-tinta-suave" />
                <Celula valor={ponto.custos} maximo={maximo} cor="bg-neutro" />
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

/** `min-w-[2px]`: um mês com movimento pequeno perto de um mês grande arredonda para
 *  0px e some, o que se lê como "não houve nada" em vez de "houve pouco". */
function Celula({ valor, maximo, cor }: { valor: string; maximo: number; cor: string }) {
  const percentual = larguraPercentual(Number(valor), maximo);
  return (
    <td className="py-2.5 pl-3 align-top">
      <span className="block text-right font-mono font-semibold whitespace-nowrap text-tinta">
        {formatarPreco(valor)}
      </span>
      <span aria-hidden="true" className="mt-1.5 block h-1.5 rounded-full bg-neutro-light/40">
        <span
          data-testid="barra"
          className={`block h-full rounded-full ${cor} ${percentual > 0 ? "min-w-[2px]" : ""}`}
          style={{ width: `${percentual}%` }}
        />
      </span>
    </td>
  );
}
