import { formatarPreco } from "../../lib/formato";
import type { CategoriaCusto } from "../../lib/types";

interface CustosPorCategoriaProps {
  categorias: CategoriaCusto[];
}

/** Para onde foi o dinheiro no mês. O backend já fundiu as variações de digitação
 *  ("Aluguel" / "aluguel") e cortou a cauda em "Outros"; aqui é só desenho.
 *
 *  Uma linha por categoria, com a barra embaixo do valor. A barra empilhada de antes
 *  pedia seis cores distintas e uma legenda para casar cor com nome; assim cada barra
 *  já está ao lado do nome dela e uma cor só basta.
 *
 *  Sem `Card` e sem total: vive dentro da conta do mês, ao lado da linha "Custos". */
export function CustosPorCategoria({ categorias }: CustosPorCategoriaProps) {
  const total = categorias.reduce((soma, linha) => soma + Number(linha.valor), 0);

  return (
    <div>
      <h3 className="text-sm font-semibold text-tinta">Para onde foram os custos</h3>

      <ul className="mt-4 space-y-3.5">
        {categorias.map((linha) => {
          // `|| 1`: categorias todas zeradas dariam 0/0 e `width: NaN%`.
          const fatia = Number(linha.valor) / (total || 1);
          return (
            <li key={linha.categoria}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 text-tinta">{linha.categoria}</span>
                <span className="shrink-0 font-mono whitespace-nowrap text-tinta">
                  {formatarPreco(linha.valor)}{" "}
                  <span className="text-xs text-neutro">({Math.round(fatia * 100)}%)</span>
                </span>
              </div>
              <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-neutro-light/40">
                <div
                  className="h-full rounded-full bg-neutro"
                  style={{ width: `${fatia * 100}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
