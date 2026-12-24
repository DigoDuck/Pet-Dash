"""Desativar tutor ou pet precisa ter volta: sem isso um toque errado some com o cadastro.

O DELETE continua sendo soft-delete (invariante 11). O que muda é que o inativo passa a
ser achável (na lista, quando pedem; no detalhe, sempre) e ganha a ação de reativar.
"""

import pytest
from rest_framework.test import APIClient

from tests.factories import PetFactory, TutorFactory

pytestmark = pytest.mark.django_db

TUTOR_E_PET = pytest.mark.parametrize(
    "rota, fabrica", [("tutores", TutorFactory), ("pets", PetFactory)]
)


@TUTOR_E_PET
def test_lista_esconde_inativo_por_padrao(api, rota, fabrica):
    fabrica(ativo=False)
    ativo = fabrica()

    dados = api.get(f"/api/{rota}/").json()

    assert [r["id"] for r in dados["results"]] == [ativo.id]


@TUTOR_E_PET
def test_lista_traz_inativo_quando_pedem(api, rota, fabrica):
    inativo = fabrica(ativo=False)
    ativo = fabrica()

    dados = api.get(f"/api/{rota}/?inativos=1").json()

    assert {r["id"]: r["ativo"] for r in dados["results"]} == {inativo.id: False, ativo.id: True}


@TUTOR_E_PET
def test_detalhe_do_inativo_responde(api, rota, fabrica):
    # Era 404: o cadastro desativado ficava inalcançável até pela URL.
    inativo = fabrica(ativo=False)

    resp = api.get(f"/api/{rota}/{inativo.id}/")

    assert resp.status_code == 200
    assert resp.json()["ativo"] is False


@TUTOR_E_PET
def test_reativar_devolve_o_cadastro_para_a_lista(api, rota, fabrica):
    inativo = fabrica(ativo=False)

    resp = api.post(f"/api/{rota}/{inativo.id}/reativar/")

    assert resp.status_code == 200
    assert resp.json()["ativo"] is True
    inativo.refresh_from_db()
    assert inativo.ativo is True
    assert [r["id"] for r in api.get(f"/api/{rota}/").json()["results"]] == [inativo.id]


@TUTOR_E_PET
def test_patch_nao_reativa(api, rota, fabrica):
    # `ativo` segue somente leitura no PATCH: quem reativa é a ação própria, de propósito.
    inativo = fabrica(ativo=False)

    api.patch(f"/api/{rota}/{inativo.id}/", {"ativo": True}, format="json")

    inativo.refresh_from_db()
    assert inativo.ativo is False


@TUTOR_E_PET
def test_reativar_exige_auth(rota, fabrica):
    inativo = fabrica(ativo=False)

    resp = APIClient().post(f"/api/{rota}/{inativo.id}/reativar/")

    assert resp.status_code == 401
    inativo.refresh_from_db()
    assert inativo.ativo is False
