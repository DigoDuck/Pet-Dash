import { useSyncExternalStore } from "react";

/** A confirmação curta de uma gravação que deu certo ("Custo lançado: ...").
 *
 *  Mora fora do React pelo mesmo motivo do tema: quem avisa é um formulário que salva e
 *  navega, ou um modal que fecha. Os dois somem da tela logo em seguida, e quem mostra
 *  a mensagem é o AppShell, que fica. */
interface Aviso {
  texto: string;
  /** Muda a cada aviso: dois avisos iguais em sequência ainda reiniciam o tempo. */
  id: number;
}

let atual: Aviso | null = null;
let contador = 0;
const ouvintes = new Set<() => void>();

function emitir() {
  ouvintes.forEach((avisarOuvinte) => avisarOuvinte());
}

function assinar(ouvinte: () => void) {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

export function avisar(texto: string) {
  contador += 1;
  atual = { texto, id: contador };
  emitir();
}

export function limparAviso() {
  atual = null;
  emitir();
}

export function useAviso(): Aviso | null {
  return useSyncExternalStore(assinar, () => atual);
}
