import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ErroAoCarregar } from "../components/ErroAoCarregar";
import { EstadoVazio } from "../components/EstadoVazio";
import { BadgesPet } from "../components/clientes/BadgesPet";
import { HistoricoTabela } from "../components/clientes/HistoricoTabela";
import { PetForm } from "../components/clientes/PetForm";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Confirmacao } from "../components/ui/Confirmacao";
import { Modal } from "../components/ui/Modal";
import { Paginacao } from "../components/ui/Paginacao";
import { useAtendimentosDoPet } from "../hooks/useAtendimentos";
import { useAtualizarPet, useDesativarPet, usePet, useReativarPet } from "../hooks/usePets";
import { mensagemDeErro } from "../lib/api";
import { avisar } from "../lib/aviso";
import { ROTULOS_PORTE } from "../lib/types";

export function PetDetalhe() {
  const { id } = useParams();
  const petId = Number(id);
  const navigate = useNavigate();
  const [pagina, setPagina] = useState(1);
  const [editando, setEditando] = useState(false);
  const [desativando, setDesativando] = useState(false);

  const pet = usePet(petId);
  const historico = useAtendimentosDoPet(petId, pagina);
  const atualizar = useAtualizarPet(petId);

  // O modal fica montado: sem o reset, o erro da tentativa anterior reaparecia.
  function fecharEdicao() {
    setEditando(false);
    atualizar.reset();
  }
  const desativar = useDesativarPet();
  const reativar = useReativarPet();

  if (pet.isError) return <ErroAoCarregar aoTentarDeNovo={() => pet.refetch()} />;
  if (pet.isPending) return <p className="text-sm text-neutro">Carregando...</p>;

  // Captura após os guards: dentro do closure de onSuccess o TS descartaria o
  // narrowing de pet.data (função aninhada não herda o control-flow acima).
  const tutorDoPet = pet.data.tutor;
  const nome = pet.data.nome;

  function aoDesativar() {
    desativar.mutate(petId, {
      onSuccess: () => {
        avisar(`Cadastro de ${nome} desativado.`);
        navigate(`/clientes/${tutorDoPet}`);
      },
    });
  }

  return (
    <div>
      <nav aria-label="Caminho" className="text-sm text-neutro">
        <Link to="/clientes" className="inline-flex items-center hover:text-realce pointer-coarse:min-h-11">
          Clientes
        </Link>{" "}
        /{" "}
        <Link to={`/clientes/${pet.data.tutor}`} className="inline-flex items-center hover:text-realce pointer-coarse:min-h-11">
          {pet.data.tutor_nome}
        </Link>{" "}
        / {pet.data.nome}
      </nav>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl text-tinta">{pet.data.nome}</h1>
            {!pet.data.ativo && <Badge variant="neutro">Inativo</Badge>}
            <BadgesPet pet={pet.data} />
          </div>
          <p className="mt-1 text-sm text-neutro">
            {pet.data.raca || "Sem raça definida"} · {ROTULOS_PORTE[pet.data.porte]} ·{" "}
            <span className="font-mono">{pet.data.qtd_visitas}</span> visitas nos últimos 12 meses
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditando(true)}>
            Editar
          </Button>
          {/* Desativar tem volta: o inativo continua achável e ganha este botão. */}
          {pet.data.ativo ? (
            <Button
              variant="dangerGhost"
              onClick={() => setDesativando(true)}
              disabled={desativar.isPending}
            >
              Desativar
            </Button>
          ) : (
            <Button
              variant="secondary"
              disabled={reativar.isPending}
              onClick={() =>
                reativar.mutate(petId, {
                  onSuccess: () => avisar(`Cadastro de ${nome} reativado.`),
                })
              }
            >
              {reativar.isPending ? "Aguarde..." : "Reativar"}
            </Button>
          )}
        </div>
      </div>
      {reativar.isError && (
        <p role="alert" className="mt-2 text-right text-sm text-erro">
          Não reativou. {mensagemDeErro(reativar.error)}
        </p>
      )}

      <h2 className="mt-10 font-display text-xl text-tinta">Histórico de atendimentos</h2>

      <div className="mt-4">
        {historico.isError ? (
          <ErroAoCarregar aoTentarDeNovo={() => historico.refetch()} />
        ) : historico.isPending ? (
          <p className="text-sm text-neutro">Carregando...</p>
        ) : historico.data.count === 0 ? (
          <EstadoVazio
            titulo="Nenhum atendimento ainda"
            descricao="Os atendimentos deste pet aparecem aqui."
          />
        ) : (
          <>
            <HistoricoTabela atendimentos={historico.data.results} />
            <Paginacao pagina={pagina} count={historico.data.count} aoMudar={setPagina} />
          </>
        )}
      </div>

      <Modal aberto={editando} titulo="Editar pet" aoFechar={fecharEdicao}>
        <PetForm
          tutorId={pet.data.tutor}
          inicial={{
            nome: pet.data.nome,
            raca: pet.data.raca,
            porte: pet.data.porte,
            agressivo: pet.data.agressivo,
            otite: pet.data.otite,
            problema_pele: pet.data.problema_pele,
          }}
          enviando={atualizar.isPending}
          erro={atualizar.isError ? mensagemDeErro(atualizar.error) : undefined}
          aoCancelar={fecharEdicao}
          aoSalvar={(dados) =>
            atualizar.mutate(dados, {
              onSuccess: () => {
                avisar(`Cadastro de ${dados.nome} atualizado.`);
                fecharEdicao();
              },
            })
          }
        />
      </Modal>

      {/* Só navega no onSuccess, então uma falha deixa o diálogo aberto. Sem o `erro`
          a tela ficava idêntica a um clique que nunca foi registrado. */}
      <Confirmacao
        aberto={desativando}
        titulo="Desativar pet"
        mensagem={`Desativar o cadastro de ${nome}? Ele sai das listas, mas o histórico fica. Para trazer de volta, marque "Mostrar inativos" em Clientes, na aba Pets.`}
        rotuloConfirmar="Desativar"
        enviando={desativar.isPending}
        erro={desativar.isError ? mensagemDeErro(desativar.error) : undefined}
        aoConfirmar={aoDesativar}
        aoCancelar={() => setDesativando(false)}
      />
    </div>
  );
}
