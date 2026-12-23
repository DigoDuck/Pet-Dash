import { useFieldArray, type Control, type UseFormRegister, type UseFormWatch } from "react-hook-form";
import { paraNumero } from "../../lib/dinheiro";
import { formatarPreco } from "../../lib/formato";
import type { AtendimentoEntrada } from "../../lib/types";
import { Button } from "../ui/Button";

interface PagamentosFieldProps {
  control: Control<AtendimentoEntrada>;
  register: UseFormRegister<AtendimentoEntrada>;
  watch: UseFormWatch<AtendimentoEntrada>;
  /** Serviço + transporte no avulso; só o transporte no consumo de pacote. Quem
   *  calcula é o form, que é quem sabe se o pacote está sendo usado. */
  valorDevido: number;
  /** Consumo de pacote: o banho já foi pago, o que se cobra é só a corrida. */
  soTransporte?: boolean;
}

// O valor é a chave da API ("Cartao"); o rótulo é o que ela lê.
const METODOS = [
  { valor: "Pix", rotulo: "Pix" },
  { valor: "Cartao", rotulo: "Cartão" },
  { valor: "Dinheiro", rotulo: "Dinheiro" },
] as const;

export function PagamentosField({
  control,
  register,
  watch,
  valorDevido,
  soTransporte = false,
}: PagamentosFieldProps) {
  const { fields, append, remove } = useFieldArray({ control, name: "pagamentos" });
  const pagamentos = watch("pagamentos") ?? [];

  // `paraNumero` e não `Number`: "65,00" virava NaN e a conferência mostrava "R$ NaN".
  const soma = pagamentos.reduce((s, p) => s + paraNumero(p.valor), 0);
  const diferenca = Number((valorDevido - soma).toFixed(2));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-escuro">Pagamentos</span>
        {/* `secondary`: como `ghost` era só um texto solto e não parecia clicável. */}
        <Button
          type="button"
          variant="secondary"
          onClick={() => append({ metodo: "Pix", valor: "" })}
        >
          Adicionar pagamento
        </Button>
      </div>

      {/* `flex-wrap` porque os campos ficam 2px mais largos em ponteiro grosso (16px de
          fonte contra 14px) e a linha tem select + valor + Remover. Sem quebra, os três
          se espremiam até estourar em 390px. O layout completo do formulário é da
          fase 4; aqui é só não regredir com o que esta mudança acrescenta. */}
      {fields.map((field, i) => (
        <div key={field.id} className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`pag-metodo-${i}`} className="text-sm font-medium text-escuro">
              Forma de pagamento
            </label>
            <select
              id={`pag-metodo-${i}`}
              className="rounded-lg border border-neutro/75 bg-white px-3 py-2 text-sm text-escuro pointer-coarse:min-h-11 pointer-coarse:text-base"
              {...register(`pagamentos.${i}.metodo`)}
            >
              {METODOS.map((m) => (
                <option key={m.valor} value={m.valor}>
                  {m.rotulo}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor={`pag-valor-${i}`} className="text-sm font-medium text-escuro">
              Valor
            </label>
            <input
              id={`pag-valor-${i}`}
              inputMode="decimal"
              placeholder="0,00"
              className="rounded-lg border border-neutro/75 bg-white px-3 py-2 text-sm text-escuro placeholder:text-neutro pointer-coarse:min-h-11 pointer-coarse:text-base"
              {...register(`pagamentos.${i}.valor`)}
            />
          </div>
          <Button type="button" variant="ghost" onClick={() => remove(i)}>
            Remover
          </Button>
        </div>
      ))}

      {/* O total a cobrar fica explícito: sem ele, a Patricia vê "Falta R$ 20,00"
          depois de lançar o valor do banho e não entende que o que falta é a corrida. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <span className="text-neutro">
          {soTransporte ? "Total a cobrar (só o transporte)" : "Total a cobrar"}:{" "}
          <span className="font-mono whitespace-nowrap text-escuro">
            {formatarPreco(valorDevido)}
          </span>
        </span>
        {/* Nada lançado ainda não é erro: o "Falta" vermelho no formulário em branco
            acusava antes de ela fazer qualquer coisa. */}
        {soma === 0 && diferenca > 0 ? (
          <span className="text-neutro">Adicione como foi pago</span>
        ) : diferenca === 0 ? (
          // Zero igual a zero não confere nada: sem valor a cobrar, o "Soma confere"
          // verde aparecia no formulário em branco aprovando uma conta que não existe.
          valorDevido > 0 && <span className="text-sucesso">Soma confere</span>
        ) : diferenca > 0 ? (
          <span className="whitespace-nowrap text-erro">Falta {formatarPreco(diferenca)}</span>
        ) : (
          <span className="whitespace-nowrap text-erro">Sobra {formatarPreco(-diferenca)}</span>
        )}
      </div>
    </div>
  );
}
