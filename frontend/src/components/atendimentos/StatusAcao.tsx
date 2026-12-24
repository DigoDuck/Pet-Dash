import { useEffect, useRef, useState } from "react";
import type { Atendimento } from "../../lib/types";
import { useAtualizarAtendimento } from "../../hooks/useAtendimentos";
import { mensagemDeErro } from "../../lib/api";
import { avisar } from "../../lib/aviso";
import { formatarData } from "../../lib/competencia";
import { Button } from "../ui/Button";
import { Confirmacao } from "../ui/Confirmacao";

const DESFAZER_MS = 10_000;

export function StatusAcao({ atendimento }: { atendimento: Atendimento }) {
  const atualizar = useAtualizarAtendimento(atendimento.id);
  const [confirmando, setConfirmando] = useState(false);
  // Liberar é um toque só, sem diálogo. Por alguns segundos a linha diz que deu certo e
  // oferece voltar atrás: um toque na linha errada não pode custar abrir a edição.
  const [acabouDeLiberar, setAcabouDeLiberar] = useState(false);

  useEffect(() => {
    if (!acabouDeLiberar) return;
    const relogio = setTimeout(() => setAcabouDeLiberar(false), DESFAZER_MS);
    return () => clearTimeout(relogio);
  }, [acabouDeLiberar]);

  // A linha pode sair da tela antes de a resposta chegar: com a lista filtrada por
  // Pendente, liberar tira a linha do filtro. Aí não sobra onde escrever "Liberado.
  // Desfazer", e a confirmação vai para o aviso geral, com o nome do pet.
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  function liberar() {
    atualizar
      .mutateAsync({ status: "Liberado" })
      .then(() => {
        if (montado.current) setAcabouDeLiberar(true);
        else avisar(`Atendimento de ${atendimento.pet_nome} liberado.`);
      })
      // A falha já aparece na linha, por `atualizar.isError`.
      .catch(() => {});
  }

  if (atendimento.status === "Cancelado") {
    return (
      <>
        <span aria-hidden="true" className="self-center text-xs text-neutro">
          —
        </span>
        <span className="sr-only">Sem ações</span>
      </>
    );
  }

  // O diálogo diz de quem é: "Cancelar este atendimento?" numa lista de vinte linhas
  // deixava a dúvida se o toque tinha sido na linha certa.
  const quem = `${atendimento.pet_nome}, ${atendimento.servico_nome}, ${formatarData(
    atendimento.data,
  )} às ${atendimento.horario.slice(0, 5)}`;
  // A mesma mutação serve a Liberar e a Desfazer; o aviso de falha diz qual das duas foi.
  const falhouAoDesfazer = atualizar.variables?.status === "Pendente";

  return (
    <div className="flex flex-col items-end gap-2">
      {/* Os botões ficam lado a lado em qualquer largura; o aviso de falha vem embaixo.
          `whitespace-nowrap` porque a coluna Ações é espremida ao mínimo pela célula do
          pet, e o mínimo de um botão sem isso é quebrar o rótulo. */}
      <div className="flex items-center gap-2 whitespace-nowrap">
        {atendimento.status === "Pendente" && (
          <Button
            variant="secondary"
            disabled={atualizar.isPending}
            onClick={liberar}
          >
            Liberar
          </Button>
        )}
        {/* "Cancelar" e não "Cancelar atendimento": ao lado de Liberar, dentro da linha
            daquele atendimento, o objeto já está dito e o rótulo longo era o que
            estourava a coluna Ações no celular. O diálogo continua escrevendo por
            extenso, que é onde a ambiguidade com o botão de desistir realmente existia. */}
        {/* Discreto na linha; o peso vermelho fica na confirmação. Sólido, era o elemento
            mais forte da tela mais usada, ao lado do Liberar, que é a ação frequente. */}
        <Button
          variant="dangerGhost"
          disabled={atualizar.isPending}
          onClick={() => {
            // Sem o reset, o erro de um Liberar que falhou aparecia dentro deste
            // diálogo, como se fosse do cancelamento.
            atualizar.reset();
            setConfirmando(true);
          }}
        >
          Cancelar
        </Button>
      </div>

      {/* Desfazer volta a situação para Pendente. Não mexe em pagamento, e no pacote o
          crédito continua ocupado, como já estava antes de liberar. */}
      {acabouDeLiberar && atendimento.status === "Liberado" && (
        <p role="status" className="flex items-center gap-2 text-xs text-neutro">
          Liberado.
          <button
            type="button"
            disabled={atualizar.isPending}
            onClick={() =>
              atualizar.mutate(
                { status: "Pendente" },
                { onSuccess: () => setAcabouDeLiberar(false) },
              )
            }
            className="rounded font-medium text-realce hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-realce disabled:opacity-50 pointer-coarse:min-h-11"
          >
            Desfazer
          </button>
        </p>
      )}

      {/* Liberar e Desfazer não têm diálogo, então o erro deles fica na própria linha.
          Antes o Liberar falhava calado: com o 4G do balcão caindo, o botão voltava e
          ela achava que tinha liberado. */}
      {atualizar.isError && !confirmando && (
        <p role="alert" className="text-right text-xs text-erro">
          {falhouAoDesfazer ? "Não desfez." : "Não liberou."} Confira a internet e tente de novo.
        </p>
      )}

      {/* Só o cancelamento confirma: liberar é reversível, cancelar mexe no saldo
          do pacote (invariante 4). */}
      <Confirmacao
        aberto={confirmando}
        titulo="Cancelar atendimento"
        // O componente sabe se há pacote; "se houver" jogava a dúvida para ela.
        mensagem={
          atendimento.pacote !== null
            ? `Cancelar o atendimento de ${quem}? O crédito volta para o pacote.`
            : `Cancelar o atendimento de ${quem}? Ele continua no histórico, marcado como cancelado.`
        }
        rotuloConfirmar="Cancelar atendimento"
        enviando={atualizar.isPending}
        erro={atualizar.isError ? mensagemDeErro(atualizar.error) : undefined}
        aoConfirmar={() =>
          atualizar.mutate({ status: "Cancelado" }, { onSuccess: () => setConfirmando(false) })
        }
        aoCancelar={() => setConfirmando(false)}
      />
    </div>
  );
}
