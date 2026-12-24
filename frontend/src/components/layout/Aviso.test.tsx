import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { avisar } from "../../lib/aviso";
import { Aviso } from "./Aviso";

afterEach(() => vi.useRealTimers());

describe("Aviso", () => {
  // A região precisa existir antes do texto: leitor de tela anuncia o que entra numa
  // região de status que já estava na página.
  it("a região de status existe vazia e recebe o texto da gravação", () => {
    render(<Aviso />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    act(() => avisar("Custo lançado: Gasolina, R$ 80,00 em julho de 2026."));

    expect(screen.getByRole("status")).toHaveTextContent(
      "Custo lançado: Gasolina, R$ 80,00 em julho de 2026.",
    );
  });

  it("some sozinho depois de alguns segundos", () => {
    vi.useFakeTimers();
    render(<Aviso />);
    act(() => avisar("Tutor cadastrado: Bruno."));

    act(() => vi.advanceTimersByTime(5999));
    expect(screen.getByRole("status")).toHaveTextContent("Tutor cadastrado: Bruno.");

    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("um aviso novo substitui o anterior e reinicia o tempo", () => {
    vi.useFakeTimers();
    render(<Aviso />);
    act(() => avisar("Primeiro."));
    act(() => vi.advanceTimersByTime(4000));

    act(() => avisar("Segundo."));
    act(() => vi.advanceTimersByTime(4000));

    expect(screen.getByRole("status")).toHaveTextContent("Segundo.");
  });
});
