import { describe, expect, it } from "vitest";
// O `?raw` só devolve o arquivo porque o vite.config.ts libera este CSS em `test.css`.
import css from "./index.css?raw";

// Mede o contraste WCAG dos pares texto/fundo que os componentes usam, nos dois temas,
// lendo os valores do próprio index.css. Trocar um token para um valor que reprova
// quebra a suíte. Limite: os pares são declarados aqui, não descobertos no DOM. Par novo
// num componente precisa de uma linha nova nesta lista.

type Paleta = Record<string, string>;

function tokensDoBloco(abertura: string): Paleta {
  const inicio = css.indexOf(abertura);
  if (inicio < 0) throw new Error(`bloco não encontrado no index.css: ${abertura}`);
  const bloco = css.slice(inicio, css.indexOf("}", inicio));
  return Object.fromEntries(
    [...bloco.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]),
  );
}

const claro = tokensDoBloco("@theme {");
const escuro = { ...claro, ...tokensDoBloco(':root[data-theme="dark"] {') };

type Rgb = [number, number, number];

function rgb(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

/** Aceita "tinta", "erro/10@papel" (erro a 10% sobre o papel) e encadeado
 *  ("realce/10@marsala/5@papel"). É a mesma conta que o navegador faz com `bg-erro/10`. */
function resolver(expressao: string, tema: Paleta): Rgb {
  const corte = expressao.indexOf("@");
  const [cor, base] =
    corte < 0 ? [expressao, null] : [expressao.slice(0, corte), expressao.slice(corte + 1)];
  const [nome, alfa] = cor.split("/");
  if (!(nome in tema)) throw new Error(`token desconhecido: ${nome}`);
  const frente = rgb(tema[nome]);
  if (!alfa) return frente;
  if (!base) throw new Error(`cor com opacidade precisa de base: ${expressao}`);
  const fundo = resolver(base, tema);
  const a = Number(alfa) / 100;
  return frente.map((v, i) => a * v + (1 - a) * fundo[i]) as Rgb;
}

function luminancia(cor: Rgb): number {
  const [r, g, b] = cor.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: Rgb, b: Rgb): number {
  const [maior, menor] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (maior + 0.05) / (menor + 0.05);
}

const TEXTO = 4.5; // AA para texto normal
const GRAFICO = 3; // AA para borda de campo e marca de gráfico

type Par = [nome: string, frente: string, fundo: string, minimo: number];

// As mesmas classes nos dois temas: só o valor do token muda.
const COMUNS: Par[] = [
  ["texto sobre o papel", "tinta", "papel", TEXTO],
  ["texto sobre o fundo da página", "tinta", "fundo", TEXTO],
  ["texto digitado no campo", "tinta", "campo", TEXTO],
  ["texto secundário sobre o papel", "tinta-suave", "papel", TEXTO],
  ["texto apagado sobre o papel", "neutro", "papel", TEXTO],
  ["texto apagado sobre o fundo", "neutro", "fundo", TEXTO],
  ["placeholder no campo", "neutro", "campo", TEXTO],
  ["link sobre o papel", "realce", "papel", TEXTO],
  ["link sobre o fundo", "realce", "fundo", TEXTO],
  ["posição do ranking (bg-marsala/10)", "realce", "marsala/10@papel", TEXTO],
  ["opção destacada da busca de pet", "realce", "marsala/10@campo", TEXTO],
  ["valor positivo sobre o papel", "sucesso", "papel", TEXTO],
  ["selo de sucesso", "sucesso", "sucesso/5@papel", TEXTO],
  ["erro de campo sobre o papel", "erro", "papel", TEXTO],
  ["erro de campo sobre o fundo", "erro", "fundo", TEXTO],
  ["aviso de erro (bg-erro/10)", "erro", "erro/10@papel", TEXTO],
  ["selo neutro", "tinta-suave", "neutro-light/40@papel", TEXTO],
  ["agenda: atendimento liberado", "tinta", "sucesso/10@papel", TEXTO],
  ["agenda: aviso dourado", "tinta", "ouro/10@fundo", TEXTO],
  ["botão primário", "creme", "marsala", TEXTO],
  ["botão primário em hover", "creme", "marsala-light", TEXTO],
  ["hero: rótulo dourado", "ouro-light", "marsala", TEXTO],
  ["hero: texto secundário", "creme/80@marsala", "marsala", TEXTO],
  ["hero: botão dourado", "escuro", "ouro", TEXTO],
  ["menu: item ativo", "ouro", "escuro-suave", TEXTO],
  ["menu: item", "creme/75@escuro", "escuro", TEXTO],
  ["menu: sair e tema", "creme/60@escuro", "escuro", TEXTO],
  ["menu: título do grupo", "creme/50@escuro", "escuro", TEXTO],
  ["borda do campo", "neutro/75@campo", "campo", GRAFICO],
  ["gráfico: fatia marsala-light", "marsala-light", "papel", GRAFICO],
  ["gráfico: fatia ouro-muted", "ouro-muted", "papel", GRAFICO],
  ["gráfico: fatia neutro", "neutro", "papel", GRAFICO],
];

// Onde o componente troca de classe com `dark:`, cada tema tem o seu par.
const SO_CLARO: Par[] = [
  ["botão de excluir", "creme", "erro", TEXTO],
  ["selo VIP", "marsala-dark", "ouro/15@papel", TEXTO],
  ["selo pendente", "tinta-suave", "ouro-light/40@papel", TEXTO],
  ["agenda: atendimento pendente", "tinta", "ouro-light/50@papel", TEXTO],
  ["gráfico: barra de faturamento", "marsala", "papel", GRAFICO],
];

const SO_ESCURO: Par[] = [
  ["botão de excluir", "escuro", "erro", TEXTO],
  ["selo VIP", "ouro", "ouro/15@papel", TEXTO],
  ["selo pendente", "ouro-light", "ouro/20@papel", TEXTO],
  ["agenda: atendimento pendente", "tinta", "ouro/20@papel", TEXTO],
  ["gráfico: barra de faturamento", "realce", "papel", GRAFICO],
  ["gráfico: barra de custos", "ouro", "papel", GRAFICO],
];

function medir([, frente, fundo]: Par, tema: Paleta): number {
  return contraste(resolver(frente, tema), resolver(fundo, tema));
}

describe.each([
  ["claro", claro, SO_CLARO],
  ["escuro", escuro, SO_ESCURO],
] as const)("contraste no tema %s", (_nome, tema, proprios) => {
  it.each([...COMUNS, ...proprios])("%s", (...par) => {
    expect(medir(par, tema)).toBeGreaterThanOrEqual(par[3]);
  });
});

describe("tema escuro", () => {
  it("troca só os tokens por papel e deixa os literais como estão", () => {
    const trocados = Object.keys(tokensDoBloco(':root[data-theme="dark"] {'));
    for (const literal of ["creme", "escuro", "escuro-suave", "ouro", "marsala-dark"]) {
      expect(trocados).not.toContain(literal);
    }
  });
});

describe("pendência conhecida do tema claro", () => {
  // O dourado sobre o creme dá cerca de 2,2:1, abaixo dos 3:1 de marca de gráfico. Já era
  // assim antes do tema escuro. `fails` avisa quando alguém corrigir: aí esta linha sai.
  it.fails("gráfico: barra de custos (ouro) sobre o papel", () => {
    expect(medir(["", "ouro", "papel", GRAFICO], claro)).toBeGreaterThanOrEqual(GRAFICO);
  });
});
