import { useNavigate } from "react-router-dom";
import { ContaDoMes } from "../components/dashboard/ContaDoMes";
import { GraficoMensal } from "../components/dashboard/GraficoMensal";
import { TransacoesRecentes } from "../components/dashboard/TransacoesRecentes";
import { Bloco } from "../components/ui/Bloco";
import { Button } from "../components/ui/Button";
import { SeletorMes } from "../components/ui/SeletorMes";
import { useMesDaUrl } from "../hooks/useMesDaUrl";
import { useDashboard, useSerieMensal, useTransacoes } from "../hooks/useDashboard";
import {
  inicioDaCompetencia,
  mesCorrente,
  mesCurto,
  mesesAnteriores,
  ultimoDiaDoMes,
} from "../lib/competencia";
import { formatarPercentual } from "../lib/formato";
import type { PontoSerie } from "../lib/types";

const MESES_NO_GRAFICO = 6;

interface Crescimento {
  rotulo: string;
  mesAnterior: string;
}

/** Faturamento do último mês da série contra o penúltimo.
 *
 *  Sai de graça da série que o gráfico já carregou — nenhuma query nova. Devolve
 *  `null` quando não há base de comparação: com o mês anterior zerado, a divisão
 *  produziria Infinity, e "+∞%" numa tela financeira é pior do que não mostrar nada. */
function taxaDeCrescimento(serie: PontoSerie[]): Crescimento | null {
  if (serie.length < 2) return null;

  const atual = Number(serie[serie.length - 1].faturamento);
  const anterior = serie[serie.length - 2];
  const base = Number(anterior.faturamento);
  if (base === 0) return null;

  const variacao = (atual - base) / base;
  const sinal = variacao > 0 ? "+" : "";
  return {
    rotulo: `${sinal}${formatarPercentual(variacao)}`,
    mesAnterior: mesCurto(anterior.competencia),
  };
}

export function Dashboard() {
  const navigate = useNavigate();
  const [mes, setMes] = useMesDaUrl();
  const inicio = inicioDaCompetencia(mes);
  const fim = ultimoDiaDoMes(mes);

  const resumo = useDashboard(inicio, fim);
  const transacoes = useTransacoes(inicio, fim);
  // A série termina no mês selecionado, e não em "hoje": um gráfico preso no mês
  // corrente enquanto a conta olha junho faria as duas metades da tela falarem de
  // períodos diferentes.
  const primeiroMes = mesesAnteriores(mes, MESES_NO_GRAFICO)[0];
  const serie = useSerieMensal(inicioDaCompetencia(primeiroMes), fim);

  // No mês em andamento, comparar o parcial com o mês anterior inteiro mostrava queda
  // quase todo dia ("-60%" no dia 10), um número falso sobre o que ela mais teme. A
  // comparação honesta (mesmo intervalo de dias) pediria outra query; até lá, não
  // compara mês aberto.
  const mesEmAndamento = mes === mesCorrente();
  const crescimento =
    serie.data && !mesEmAndamento ? taxaDeCrescimento(serie.data) : null;

  // Vai junto da tabela dos meses, que é de onde o número sai. Sem base de comparação
  // a frase explica a falta: um traço sozinho parecia erro.
  const notaDeCrescimento = crescimento ? (
    <>
      Faturamento{" "}
      <span className="font-mono font-semibold text-tinta">{crescimento.rotulo}</span> comparado a{" "}
      {crescimento.mesAnterior}
    </>
  ) : mesEmAndamento ? (
    "Mês em andamento. Compare quando ele fechar."
  ) : (
    "Sem mês anterior para comparar"
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl text-tinta">Painel financeiro</h1>
        <div className="flex flex-wrap items-end gap-3">
          <SeletorMes valor={mes} aoMudar={setMes} />
          {/* A única ação marsala da tela, no mesmo lugar em que ela fica nas outras
              páginas. Fora da conta de propósito: não some se a consulta falhar. */}
          <Button onClick={() => navigate("/atendimentos/novo")}>Novo atendimento</Button>
        </div>
      </div>

      {/* Três blocos, e cada um falha sozinho: a conta, os meses e as movimentações.
          Erro mostra a mensagem com "Tentar de novo", nunca "R$ 0,00": zero é um número,
          e um número errado numa tela de dinheiro é pior do que a ausência dele. */}
      <div className="mt-6">
        <Bloco consulta={resumo} rotuloErro="Não foi possível carregar a conta do mês.">
          {(dados) => <ContaDoMes resumo={dados} mes={mes} />}
        </Bloco>
      </div>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
        <Bloco consulta={serie} rotuloErro="Não foi possível carregar os meses anteriores.">
          {(pontos) => (
            <GraficoMensal serie={pontos} mesSelecionado={mes} nota={notaDeCrescimento} />
          )}
        </Bloco>
        <Bloco consulta={transacoes} rotuloErro="Não foi possível carregar as movimentações.">
          {(lista) => <TransacoesRecentes transacoes={lista} />}
        </Bloco>
      </div>
    </div>
  );
}
