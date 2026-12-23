import { useSyncExternalStore } from "react";

export type Tema = "light" | "dark";

/** A mesma chave é lida pelo script do index.html, que aplica o tema antes do primeiro
 *  paint. Se mudar aqui, mude lá. */
const CHAVE = "petdash.tema";

// Cor da barra do navegador no celular: o `fundo` de cada tema.
const COR_DA_BARRA: Record<Tema, string> = { light: "#faf6f1", dark: "#151210" };

const ouvintes = new Set<() => void>();

function assinar(avisar: () => void) {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
}

function temaAtual(): Tema {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** O tema mora no `data-theme` do <html>, não em estado do React: a Sidebar é montada duas
 *  vezes (fixa e gaveta do celular) e as duas precisam ler o mesmo valor. */
export function useTema(): Tema {
  return useSyncExternalStore(assinar, temaAtual);
}

export function definirTema(tema: Tema) {
  document.documentElement.dataset.theme = tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COR_DA_BARRA[tema]);
  try {
    localStorage.setItem(CHAVE, tema);
  } catch {
    // Navegação privada sem armazenamento: o tema vale só até recarregar.
  }
  ouvintes.forEach((avisar) => avisar());
}
