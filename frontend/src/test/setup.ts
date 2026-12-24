import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { limparAviso } from "../lib/aviso";
import { server } from "./msw/server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));

afterEach(() => {
  cleanup();
  server.resetHandlers();
  localStorage.clear();
  // O aviso mora num módulo, fora do React: sem isto ele vaza de um teste para o outro.
  limparAviso();
});

afterAll(() => server.close());
