# app.py — Interface web do Sistema de Votação (Flask + ctypes)
import atexit
import ctypes
import os
import secrets
import sys
import threading
import time
import unicodedata

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# ── 1. Carregar a biblioteca C ────────────────────────────────────────────────
# O app.py fica em web/ e a .so em build/, por isso sobe uma pasta ("..").
PASTA_WEB = os.path.dirname(os.path.abspath(__file__))
CAMINHO_SO = os.path.normpath(os.path.join(PASTA_WEB, "..", "build", "libvotacao.so"))

if not os.path.exists(CAMINHO_SO):
    sys.exit(
        f"Biblioteca nao encontrada em {CAMINHO_SO}\n"
        "Compile antes, na pasta principal do projeto:\n"
        "  gcc -Wall -shared -fPIC -o build/libvotacao.so "
        "c/fila.c c/pilha.c c/lista.c c/votacao.c"
    )

lib = ctypes.CDLL(CAMINHO_SO)


# ── 2. Structs espelhadas do C (mesma ordem e mesmos tipos!) ──────────────────
class Eleitores(ctypes.Structure):          # fila.h
    _fields_ = [
        ("id",    ctypes.c_int),
        ("nome",  ctypes.c_char * 50),
        ("idade", ctypes.c_int),
        ("voto",  ctypes.c_int),
    ]


class Candidato(ctypes.Structure):          # lista.h
    _fields_ = [
        ("id",   ctypes.c_int),
        ("nome", ctypes.c_char * 50),
        ("voto", ctypes.c_int),
    ]


class Urna(ctypes.Structure):               # pilha.h
    _fields_ = [
        ("ordem", ctypes.c_int),
        ("voto",  ctypes.c_int),
    ]


# ── 3. Assinaturas das funções do votacao.h ──────────────────────────────────
def declarar(nome, restype, argtypes):
    funcao = getattr(lib, nome)
    funcao.restype = restype
    funcao.argtypes = argtypes


declarar("iniciar_eleicao",      ctypes.c_int, [])
declarar("encerrar_eleicao",     None,         [])
declarar("cadastrar_candidatos", ctypes.c_int, [ctypes.c_int, ctypes.c_char_p])
declarar("chegar_eleitor",       ctypes.c_int, [ctypes.c_char_p, ctypes.c_int])
declarar("chamar_proximo",       ctypes.c_int, [ctypes.POINTER(Eleitores)])
declarar("votar",                ctypes.c_int, [ctypes.c_int])
declarar("cabine_ocupada",       ctypes.c_int, [])
declarar("liberar_cabine",       ctypes.c_int, [])
declarar("apurar_proximo",       ctypes.c_int, [ctypes.POINTER(Urna)])
declarar("apurar_tudo",          ctypes.c_int, [])
declarar("eleitores_na_fila",    ctypes.c_int, [])
declarar("obter_eleitor_fila",   ctypes.c_int, [ctypes.c_int, ctypes.POINTER(Eleitores)])
declarar("votos_na_urna",        ctypes.c_int, [])
declarar("votos_apurados",       ctypes.c_int, [])
declarar("total_brancos",        ctypes.c_int, [])
declarar("total_nulos",          ctypes.c_int, [])
declarar("total_candidatos",     ctypes.c_int, [])
declarar("obter_placar",         ctypes.c_int, [ctypes.c_int, ctypes.POINTER(Candidato)])


# ── 4. Estado da eleição ──────────────────────────────────────────────────────
# O C guarda fila, urna e placar. O Python guarda só o que é regra da web.
trava = threading.Lock()     # garante uma chamada ao C por vez
fase = "inscricoes"          # inscricoes -> votacao -> apuracao

# Codigo aleatorio desta execucao do servidor. Se o servidor reiniciar, os ids
# dos eleitores recomecam em 1; com este codigo o navegador percebe que o id
# que ele tinha salvo e de uma eleicao antiga e o descarta.
codigo_eleicao = secrets.token_hex(4)

# Quem esta na cabine agora (dicionario com id, nome e idade) ou None.
eleitor_na_cabine = None
cabine_desde = None          # hora em que entrou na cabine

# Tempo maximo na cabine, em segundos. Passou disso, o eleitor perde a vez e
# o proximo da fila e chamado. Para mudar: export TEMPO_CABINE=60
TEMPO_CABINE = int(os.environ.get("TEMPO_CABINE") or 120)

# Cada eleitor recebe um "token" secreto ao entrar na fila. So o navegador
# dele conhece esse token, e ele e exigido para votar. Assim ninguem consegue
# votar no lugar de outra pessoa so sabendo o id (que aparece na fila).
tokens = {}                  # id do eleitor -> token

# Ultimos votos apurados (o mais recente primeiro), para o placar mostrar
# cada voto saindo da pilha.
ultimos_apurados = []
MAX_ULTIMOS = 10

# Senha do mesario. Defina com: export SENHA_ADMIN=minhasenha
# Se nao definir, uma senha aleatoria e gerada e mostrada no terminal.
SENHA_ADMIN = os.environ.get("SENHA_ADMIN") or secrets.token_hex(3)

if not lib.iniciar_eleicao():
    sys.exit("Erro ao iniciar a eleicao (falta de memoria).")

atexit.register(lib.encerrar_eleicao)   # libera a memoria do C ao fechar


# ── 5. Funções auxiliares (leem do C e devolvem dados Python) ────────────────
def texto(campo_c):
    """Converte um char[] do C (bytes) em texto Python."""
    return campo_c.decode("utf-8", errors="replace")


def ler_fila():
    fila = []
    e = Eleitores()
    for i in range(lib.eleitores_na_fila()):
        if lib.obter_eleitor_fila(i, ctypes.byref(e)):
            fila.append({"id": e.id, "nome": texto(e.nome), "idade": e.idade})
    return fila


def ler_placar():
    placar = []
    c = Candidato()
    for i in range(lib.total_candidatos()):
        if lib.obter_placar(i, ctypes.byref(c)):
            placar.append({"numero": c.id, "nome": texto(c.nome), "votos": c.voto})
    return placar



def atualizar_cabine():
    """Se a cabine estiver livre e houver gente na fila, chama o proximo.

    Precisa ser chamada com a trava ja adquirida.
    """
    global eleitor_na_cabine, cabine_desde
    if fase != "votacao":
        return
    if eleitor_na_cabine is not None:
        if time.time() - cabine_desde < TEMPO_CABINE:
            return                                    # ainda esta votando
        tirar_da_cabine()                             # tempo esgotado
    e = Eleitores()
    if lib.chamar_proximo(ctypes.byref(e)):          # desenfileira (C)
        eleitor_na_cabine = {"id": e.id, "nome": texto(e.nome), "idade": e.idade}
        cabine_desde = time.time()


def tirar_da_cabine():
    """Tira o eleitor da cabine sem voto. Precisa da trava."""
    global eleitor_na_cabine, cabine_desde
    lib.liberar_cabine()                              # cabine = 0 (C)
    tokens.pop(eleitor_na_cabine["id"], None)         # o token dele nao vale mais
    eleitor_na_cabine = None
    cabine_desde = None


def segundos_restantes():
    if eleitor_na_cabine is None:
        return None
    return max(0, round(TEMPO_CABINE - (time.time() - cabine_desde)))


def nome_comparavel(nome):
    """'José  Ávila' -> 'jose avila' (sem acento, minusculo, espacos simples)."""
    sem_acento = unicodedata.normalize("NFKD", nome)
    sem_acento = "".join(ch for ch in sem_acento if not unicodedata.combining(ch))
    return " ".join(sem_acento.casefold().split())


TIPOS_APURACAO = {1: "candidato", 2: "branco", 3: "nulo"}


def apurar_um_voto():
    """Desempilha UM voto da urna (C) e registra no placar.

    Devolve um dicionario descrevendo o voto, ou None se a urna estava vazia.
    Precisa ser chamada com a trava ja adquirida.
    """
    v = Urna()
    resultado = lib.apurar_proximo(ctypes.byref(v))   # pop na pilha (C)
    if resultado == 0:                                # APURACAO_VAZIA
        return None

    voto = {"ordem": v.ordem, "numero": v.voto, "tipo": TIPOS_APURACAO[resultado]}
    if voto["tipo"] == "candidato":
        for c in ler_placar():
            if c["numero"] == v.voto:
                voto["nome"] = c["nome"]
                break

    ultimos_apurados.insert(0, voto)
    del ultimos_apurados[MAX_ULTIMOS:]
    return voto


# ── 5b. Validação dos dados que chegam do navegador ──────────────────────────
TAMANHO_NOME = 49            # char nome[50] no C: 49 letras + o '\0'


def nome_para_c(nome):
    """Limpa o nome e converte para bytes cabendo no char[50] do C."""
    nome = " ".join(str(nome or "").split())          # tira espacos sobrando
    dados = nome.encode("utf-8")[:TAMANHO_NOME]
    # se o corte caiu no meio de uma letra acentuada, descarta o pedaco
    return dados.decode("utf-8", errors="ignore").encode("utf-8")


def numero_inteiro(valor):
    """Converte para int; devolve None se nao for um numero inteiro."""
    try:
        return int(str(valor).strip())
    except (TypeError, ValueError):
        return None


def erro(mensagem, status=400):
    return jsonify(ok=False, erro=mensagem), status

# ── 6. Rotas ──────────────────────────────────────────────────────────────────
@app.get("/")
def pagina_inicial():
    return render_template("index.html")


@app.get("/estado")
def estado():
    with trava:
        atualizar_cabine()
        dados = {
            "fase": fase,
            "cabine": eleitor_na_cabine,
            "cabine_restante": segundos_restantes(),
            "tempo_cabine": TEMPO_CABINE,
            "eleicao": codigo_eleicao,
            "fila": ler_fila(),
            "cabine_ocupada": bool(lib.cabine_ocupada()),
            "votos_na_urna": lib.votos_na_urna(),
            "votos_apurados": lib.votos_apurados(),
            "brancos": lib.total_brancos(),
            "nulos": lib.total_nulos(),
            "placar": ler_placar(),
            "ultimos_apurados": ultimos_apurados,
        }
    return jsonify(dados)


@app.get("/candidatar")
def pagina_candidatar():
    return render_template("candidatar.html")


@app.get("/urna")
def pagina_urna():
    return render_template("urna.html")


@app.post("/candidatar")
def candidatar():
    if fase != "inscricoes":
        return erro("As inscricoes de candidatos estao encerradas.", 403)

    dados = request.get_json(silent=True) or {}
    nome = nome_para_c(dados.get("nome"))
    numero = numero_inteiro(dados.get("numero"))

    if not nome:
        return erro("Digite o nome do candidato.")
    if numero is None or not (1 <= numero <= 99999):
        return erro("O numero deve ser um inteiro de 1 a 99999 (0 e reservado para branco).")

    with trava:
        comparavel = nome_comparavel(texto(nome))
        for c in ler_placar():
            if nome_comparavel(c["nome"]) == comparavel:
                return erro(f"Ja existe um candidato com esse nome: {c['numero']} - {c['nome']}.", 409)
        ok = lib.cadastrar_candidatos(numero, nome)
    if not ok:
        return erro(f"O numero {numero} ja pertence a outro candidato.", 409)
    return jsonify(ok=True, numero=numero, nome=texto(nome), eleicao=codigo_eleicao)


@app.post("/entrar-fila")
def entrar_fila():
    if fase == "apuracao":
        return erro("A votacao ja foi encerrada.", 403)

    dados = request.get_json(silent=True) or {}
    nome = nome_para_c(dados.get("nome"))
    idade = numero_inteiro(dados.get("idade"))

    if not nome:
        return erro("Digite o seu nome.")
    if idade is None or not (16 <= idade <= 130):
        return erro("Idade invalida (o voto e permitido a partir dos 16 anos).")

    with trava:
        id_eleitor = lib.chegar_eleitor(nome, idade)
        if not id_eleitor:
            return erro("Nao foi possivel entrar na fila.", 500)
        token = secrets.token_urlsafe(16)
        tokens[id_eleitor] = token
        atualizar_cabine()           # se a cabine estava livre, ja chama
    return jsonify(ok=True, id=id_eleitor, token=token, nome=texto(nome),
                   idade=idade, eleicao=codigo_eleicao)


@app.post("/votar")
def votar():
    global eleitor_na_cabine, cabine_desde
    dados = request.get_json(silent=True) or {}
    id_eleitor = numero_inteiro(dados.get("id"))
    token = str(dados.get("token") or "")
    numero = numero_inteiro(dados.get("numero"))

    if numero is None or not (0 <= numero <= 99999):
        return erro("Numero invalido.")

    with trava:
        if fase != "votacao":
            return erro("A votacao nao esta aberta.", 403)
        if eleitor_na_cabine is None or eleitor_na_cabine["id"] != id_eleitor:
            return erro("Nao e a sua vez de votar.", 403)
        # compare_digest compara sem vazar informacao pelo tempo de resposta
        if not secrets.compare_digest(tokens.get(id_eleitor, ""), token):
            return erro("Eleitor nao autorizado.", 403)

        if not lib.votar(numero):                    # empilha o voto (C)
            return erro("Erro ao registrar o voto.", 500)

        tokens.pop(id_eleitor, None)                 # o token nao vale mais
        eleitor_na_cabine = None
        cabine_desde = None
        atualizar_cabine()                           # chama o proximo da fila
    return jsonify(ok=True)


@app.get("/placar")
def pagina_placar():
    return render_template("placar.html")


# ── Mesário ──────────────────────────────────────────────────────────────────
PROXIMA_FASE = {"inscricoes": "votacao", "votacao": "apuracao"}


@app.get("/admin")
def pagina_admin():
    return render_template("admin.html")


@app.post("/admin/fase")
def mudar_fase():
    global fase
    dados = request.get_json(silent=True) or {}
    if not secrets.compare_digest(str(dados.get("senha") or ""), SENHA_ADMIN):
        return erro("Senha incorreta.", 403)

    nova = dados.get("fase")
    with trava:
        if PROXIMA_FASE.get(fase) != nova:
            return erro(f"Nao e possivel ir de '{fase}' para '{nova}'.")
        if nova == "votacao" and lib.total_candidatos() == 0:
            return erro("Cadastre pelo menos um candidato antes de abrir a votacao.")
        if nova == "apuracao" and eleitor_na_cabine is not None:
            return erro("Ainda tem um eleitor na cabine. Espere ele votar "
                        "ou use o botao 'Tirar eleitor da cabine'.")
        fase = nova
        atualizar_cabine()           # ao abrir a votacao, ja chama o primeiro
    return jsonify(ok=True, fase=fase)


def senha_correta():
    dados = request.get_json(silent=True) or {}
    return secrets.compare_digest(str(dados.get("senha") or ""), SENHA_ADMIN)


@app.post("/admin/liberar-cabine")
def liberar_cabine():
    """O mesario tira da cabine quem esta demorando (sem esperar o tempo)."""
    if not senha_correta():
        return erro("Senha incorreta.", 403)
    with trava:
        if eleitor_na_cabine is None:
            return erro("A cabine ja esta livre.")
        nome = eleitor_na_cabine["nome"]
        tirar_da_cabine()
        atualizar_cabine()                            # chama o proximo da fila
    return jsonify(ok=True, nome=nome)


@app.post("/admin/reiniciar")
def reiniciar():
    """Apaga tudo (candidatos, fila, urna) e volta para as inscricoes."""
    global fase, codigo_eleicao, eleitor_na_cabine, cabine_desde
    if not senha_correta():
        return erro("Senha incorreta.", 403)
    with trava:
        if not lib.iniciar_eleicao():       # o C libera tudo e cria de novo
            return erro("Erro ao reiniciar a eleicao (falta de memoria).", 500)
        fase = "inscricoes"
        codigo_eleicao = secrets.token_hex(4)   # navegadores esquecem o id antigo
        eleitor_na_cabine = None
        cabine_desde = None
        tokens.clear()
        ultimos_apurados.clear()
    return jsonify(ok=True, fase=fase)


def checar_apuracao():
    """Confere senha e fase. Devolve uma resposta de erro ou None se estiver ok."""
    dados = request.get_json(silent=True) or {}
    if not secrets.compare_digest(str(dados.get("senha") or ""), SENHA_ADMIN):
        return erro("Senha incorreta.", 403)
    if fase != "apuracao":
        return erro("Encerre a votacao antes de apurar.", 403)
    return None


@app.post("/admin/apurar")
def apurar():
    problema = checar_apuracao()
    if problema:
        return problema
    with trava:
        voto = apurar_um_voto()
        restantes = lib.votos_na_urna()
    if voto is None:
        return jsonify(ok=True, voto=None, restantes=0)
    return jsonify(ok=True, voto=voto, restantes=restantes)


@app.post("/admin/apurar-tudo")
def apurar_tudo():
    problema = checar_apuracao()
    if problema:
        return problema
    quantidade = 0
    with trava:
        while apurar_um_voto() is not None:
            quantidade += 1
    return jsonify(ok=True, apurados=quantidade)


if __name__ == "__main__":
    # host="0.0.0.0": aceita acesso pelo link do Codespace.
    # debug=False: com debug=True o Flask mostra um console Python no navegador
    # quando da erro, e isso e perigoso com a porta publica.
    print(f"\n>>> Senha do mesario: {SENHA_ADMIN}   (pagina /admin)\n")
    app.run(host="0.0.0.0", port=5000, debug=False)
