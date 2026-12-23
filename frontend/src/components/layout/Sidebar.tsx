import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  PawPrint,
  Scissors,
  Sun,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { logout } from "../../lib/api";
import { definirTema, useTema } from "../../lib/tema";

interface ItemNav {
  to: string;
  label: string;
  icon: LucideIcon;
}

// Relatórios e Configurações existem no protótipo do Lovable mas seguem fora do MVP.
// A Agenda saiu do backlog a pedido da Patricia (jul/2026).
const navPrincipal: ItemNav[] = [
  { to: "/", label: "Painel financeiro", icon: LayoutDashboard },
  { to: "/agenda", label: "Agenda", icon: CalendarDays },
  { to: "/atendimentos", label: "Atendimentos", icon: ClipboardList },
  { to: "/clientes", label: "Clientes & Pets", icon: PawPrint },
  { to: "/servicos", label: "Serviços", icon: Scissors },
];

const navGestao: ItemNav[] = [
  { to: "/pacotes", label: "Pacotes", icon: Package },
  // "Financeiro" ao lado de "Painel financeiro" a fazia adivinhar onde ficava cada
  // número. Esta página só tem custos e retiradas; o nome agora diz isso.
  { to: "/financeiro", label: "Custos e retiradas", icon: Wallet },
];

function GrupoNav({ titulo, itens }: { titulo: string; itens: ItemNav[] }) {
  return (
    <div className="mt-6 first:mt-0">
      <div className="px-6 pb-2 text-[10px] font-semibold tracking-[0.14em] text-creme/50 uppercase">
        {titulo}
      </div>
      <ul className="space-y-0.5">
        {itens.map(({ to, label, icon: Icone }) => (
          <li key={to}>
            <NavLink
              to={to}
              // Sem `end`, a rota "/" fica ativa em todas as outras (é prefixo de tudo).
              end={to === "/"}
              className={({ isActive }) =>
                // Fundo arredondado em vez da borda lateral dourada (listra lateral é
                // enfeite, não sinal). O hover clareia para creme e não para dourado:
                // dourado quer dizer só "você está aqui". `mx-3` + `px-3` mantêm os
                // ícones alinhados ao `px-6` do rótulo do grupo.
                `mx-3 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors pointer-coarse:min-h-11 ${
                  isActive
                    ? "bg-escuro-suave font-semibold text-ouro"
                    : "text-creme/75 hover:bg-escuro-suave/60 hover:text-creme"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icone className="h-4 w-4" strokeWidth={isActive ? 2.25 : 1.75} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ITEM_RODAPE =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-creme/60 transition-colors hover:bg-escuro-suave hover:text-creme pointer-coarse:min-h-11";

export function Sidebar() {
  const navigate = useNavigate();
  const escuro = useTema() === "dark";
  return (
    <aside className="flex h-full w-full flex-col border-r border-escuro-suave bg-escuro text-creme">
      <div className="flex items-center gap-3 border-b border-escuro-suave px-6 py-6">
        {/* A logo é dourada: sempre dentro de um container marsala, nunca em fundo claro. */}
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-marsala">
          <img src="/logo.png" alt="" className="h-9 w-9 object-contain" />
        </div>
        <div>
          <div className="font-display text-[22px] leading-none text-ouro">PetDash</div>
          <div className="mt-1 text-[11px] tracking-wide text-creme/60">Ângelo · Spa Animal</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4">
        <GrupoNav titulo="Principal" itens={navPrincipal} />
        <GrupoNav titulo="Gestão" itens={navGestao} />
      </nav>

      <div className="space-y-0.5 p-4">
        {/* O rótulo diz o que o clique faz, não o estado atual. */}
        <button
          type="button"
          onClick={() => definirTema(escuro ? "light" : "dark")}
          className={ITEM_RODAPE}
        >
          {escuro ? (
            <Sun className="h-4 w-4" strokeWidth={1.75} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.75} />
          )}
          {escuro ? "Modo claro" : "Modo escuro"}
        </button>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate("/login");
          }}
          className={ITEM_RODAPE}
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
          Sair
        </button>
      </div>
    </aside>
  );
}
