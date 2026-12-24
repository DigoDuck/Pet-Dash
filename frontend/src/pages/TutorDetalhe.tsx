import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ErroAoCarregar } from "../components/ErroAoCarregar";
import { EstadoVazio } from "../components/EstadoVazio";
import { PetCard } from "../components/clientes/PetCard";
import { PetForm } from "../components/clientes/PetForm";
import { TutorForm } from "../components/clientes/TutorForm";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Confirmacao } from "../components/ui/Confirmacao";
import { Modal } from "../components/ui/Modal";
import { useCriarPet, usePetsDoTutor } from "../hooks/usePets";
import { mensagemDeErro } from "../lib/api";
import { avisar } from "../lib/aviso";
import {
  useAtualizarTutor,
  useDesativarTutor,
  useReativarTutor,
  useTutor,
} from "../hooks/useTutores";

export function TutorDetalhe() {
  const { id } = useParams();
  const tutorId = Number(id);
  const navigate = useNavigate();
  const [editando, setEditando] = useState(false);
  const [novoPet, setNovoPet] = useState(false);
  const [desativando, setDesativando] = useState(false);

  const tutor = useTutor(tutorId);
  const pets = usePetsDoTutor(tutorId);
  const atualizar = useAtualizarTutor(tutorId);
  const desativar = useDesativarTutor();
  const reativar = useReativarTutor();
  const criarPet = useCriarPet();

  // Os modais ficam montados: sem o reset, o erro da tentativa anterior reaparecia.
  function fecharEdicao() {
    setEditando(false);
    atualizar.reset();
  }
  function fecharNovoPet() {
    setNovoPet(false);
    criarPet.reset();
  }

  if (tutor.isError) return <ErroAoCarregar aoTentarDeNovo={() => tutor.refetch()} />;
  if (tutor.isPending) return <p className="text-sm text-neutro">Carregando...</p>;

  // Captura após os guards: dentro dos closures o TS descartaria o narrowing de tutor.data.
  const nome = tutor.data.nome;

  function aoDesativar() {
    desativar.mutate(tutorId, {
      onSuccess: () => {
        avisar(`Cadastro de ${nome} desativado.`);
        navigate("/clientes");
      },
    });
  }

  return (
    <div>
      <nav aria-label="Caminho" className="text-sm text-neutro">
        <Link to="/clientes" className="inline-flex items-center hover:text-realce pointer-coarse:min-h-11">
          Clientes
        </Link>{" "}
        / {tutor.data.nome}
      </nav>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl text-tinta">{tutor.data.nome}</h1>
            {!tutor.data.ativo && <Badge variant="neutro">Inativo</Badge>}
          </div>
          <p className="mt-1 text-sm text-neutro">
            <span className="font-mono">{tutor.data.telefone}</span>
            {tutor.data.email && ` · ${tutor.data.email}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditando(true)}>
            Editar
          </Button>
          {/* Desativar tem volta: o inativo continua achável e ganha este botão. */}
          {tutor.data.ativo ? (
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
                reativar.mutate(tutorId, {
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

      <div className="mt-10 flex items-center justify-between gap-4">
        <h2 className="font-display text-xl text-tinta">Pets</h2>
        <Button onClick={() => setNovoPet(true)}>Novo pet</Button>
      </div>

      <div className="mt-4">
        {pets.isError ? (
          <ErroAoCarregar aoTentarDeNovo={() => pets.refetch()} />
        ) : pets.isPending ? (
          <p className="text-sm text-neutro">Carregando...</p>
        ) : pets.data.count === 0 ? (
          <EstadoVazio
            titulo="Nenhum pet cadastrado"
            descricao="Cadastre o primeiro pet deste tutor."
            acao={<Button onClick={() => setNovoPet(true)}>Novo pet</Button>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pets.data.results.map((pet) => (
              <PetCard key={pet.id} pet={pet} />
            ))}
          </div>
        )}
      </div>

      <Modal aberto={editando} titulo="Editar tutor" aoFechar={fecharEdicao}>
        <TutorForm
          inicial={{
            nome: tutor.data.nome,
            telefone: tutor.data.telefone,
            email: tutor.data.email,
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

      <Modal aberto={novoPet} titulo="Novo pet" aoFechar={fecharNovoPet}>
        <PetForm
          tutorId={tutorId}
          enviando={criarPet.isPending}
          erro={criarPet.isError ? mensagemDeErro(criarPet.error) : undefined}
          aoCancelar={fecharNovoPet}
          aoSalvar={(dados) =>
            criarPet.mutate(dados, {
              onSuccess: () => {
                avisar(`Pet cadastrado: ${dados.nome}.`);
                fecharNovoPet();
              },
            })
          }
        />
      </Modal>

      {/* Só navega no onSuccess, então uma falha deixa o diálogo aberto. Sem o `erro`
          o botão voltava de "Aguarde..." para "Desativar" e mais nada acontecia: a
          tela ficava idêntica a um clique que nunca foi registrado. */}
      <Confirmacao
        aberto={desativando}
        titulo="Desativar tutor"
        // Diz de quem é e como voltar atrás: "este tutor" e nenhuma saída era um salto no escuro.
        mensagem={`Desativar o cadastro de ${nome}? Ele sai das listas, mas o histórico fica. Para trazer de volta, marque "Mostrar inativos" em Clientes.`}
        rotuloConfirmar="Desativar"
        enviando={desativar.isPending}
        erro={desativar.isError ? mensagemDeErro(desativar.error) : undefined}
        aoConfirmar={aoDesativar}
        aoCancelar={() => setDesativando(false)}
      />
    </div>
  );
}
