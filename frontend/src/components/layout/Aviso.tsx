import { Check } from "lucide-react";
import { useEffect } from "react";
import { limparAviso, useAviso } from "../../lib/aviso";

const DURACAO_MS = 6000;

/** Mostra a confirmação da última gravação e some sozinha.
 *
 *  Fixa no rodapé da janela: a gravação pode acontecer com a página rolada (excluir um
 *  custo no fim da lista), e uma linha no topo ficaria fora da vista. Não tem botão nem
 *  rouba o foco: só confirma. O que dá para desfazer (Liberar) oferece isso na própria
 *  linha, onde o tempo não é o único caminho.
 *
 *  A região `role="status"` fica sempre montada, vazia: leitor de tela anuncia o texto
 *  que entra numa região que já existia, e pode ignorar uma região que nasce pronta. */
export function Aviso() {
  const aviso = useAviso();

  useEffect(() => {
    if (!aviso) return;
    const relogio = setTimeout(limparAviso, DURACAO_MS);
    return () => clearTimeout(relogio);
  }, [aviso]);

  return (
    <div
      role="status"
      // `lg:left-[260px]`: no computador centraliza na coluna do conteúdo, não na janela
      // inteira, que inclui a Sidebar.
      className="pointer-events-none fixed inset-x-0 bottom-4 z-60 flex justify-center px-4 lg:left-[260px]"
    >
      {aviso && (
        <p className="flex max-w-md items-start gap-2 rounded-lg border border-neutro-light bg-papel px-4 py-3 text-sm text-tinta shadow-lg">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-sucesso" aria-hidden="true" />
          {aviso.texto}
        </p>
      )}
    </div>
  );
}
