import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="font-display text-3xl text-tinta">Página não encontrada</h1>
      <p className="text-sm text-tinta-suave">Esse endereço não existe mais.</p>
      <Link to="/" className="text-sm text-realce underline">
        Voltar ao Painel
      </Link>
    </div>
  );
}
