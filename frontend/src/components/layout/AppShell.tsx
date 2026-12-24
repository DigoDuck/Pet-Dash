import * as Dialog from "@radix-ui/react-dialog";
import { Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Aviso } from "./Aviso";
import { Sidebar } from "./Sidebar";

export function AppShell() {
  const [menuAberto, setMenuAberto] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setMenuAberto(false);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh bg-fundo">
      <div className="sticky top-0 hidden h-screen w-[260px] shrink-0 lg:block">
        <Sidebar />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Só existe abaixo de `lg`, onde a Sidebar vira gaveta: é a barra do botão de
            menu. Em `lg` a Sidebar já mostra a marca e a navegação, e uma faixa a mais só
            tirava altura de toda tela. O bloco "Patricia, proprietária" com avatar saiu:
            o app tem uma usuária só, e a bolinha parecia um menu que não abria. */}
        <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-neutro-light bg-fundo px-4 py-2 lg:hidden">
          <Dialog.Root open={menuAberto} onOpenChange={setMenuAberto}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                aria-label="Abrir menu"
                className="flex items-center justify-center rounded-lg p-2 text-tinta transition-colors hover:bg-neutro-light/40 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                <Menu className="h-5 w-5" />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-20 bg-escuro/50" />
              <Dialog.Content
                aria-describedby={undefined}
                className="mobile-menu-drawer fixed inset-y-0 left-0 z-30 w-[260px] max-w-[85vw]"
              >
                <Dialog.Title className="sr-only">Menu</Dialog.Title>
                <Sidebar />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <span className="font-display text-lg text-tinta">PetDash</span>
        </header>
        <main className="flex-1 px-6 py-8 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>
      <Aviso />
    </div>
  );
}
