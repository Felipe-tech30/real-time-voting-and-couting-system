# Sistema de Votação e Apuração em Tempo Real

Projeto final de **Estruturas de Dados - 2026.2 IDP**.

- **Aluno:** Felipe Henrique Torrezan de Almeida
- **Estruturas de dados usadas:** Fila (com prioridade), Pilha e Lista encadeada ordenada
- **Linguagem:** C + Python

## Sobre a aplicação

O sistema simula uma eleição completa, do cadastro dos candidatos até o resultado:

1. **Inscrições:** os candidatos se cadastram com um número e um nome.
2. **Votação:** os eleitores entram em uma fila e são chamados, um por vez, para a cabine, onde digitam o número do candidato (ou votam em branco). Um número que não existe vira voto nulo.
3. **Apuração:** os votos são retirados da urna um a um e o placar é atualizado em tempo real, com o líder sempre em primeiro lugar.

Há duas formas de usar o sistema:

- **Versão terminal:** um menu em C (`main.c`).
- **Versão web:** as pessoas se candidatam e votam pelo próprio celular, e um placar ao vivo pode ser projetado para a turma. O site usa **o mesmo código C**, compilado como biblioteca e chamado pelo Python.

## Estruturas de dados

Todas as estruturas são encadeadas e usam alocação dinâmica (`malloc`/`free`).

| Estrutura | Arquivos | Papel na eleição |
|-----------|----------|------------------|
| **Fila com prioridade** | `fila.h` / `fila.c` | Fila de eleitores esperando a cabine. Quem tem **80 anos ou mais** entra na frente dos demais, logo depois do último idoso que já estava na fila (entre idosos, vale a ordem de chegada). |
| **Pilha** | `pilha.h` / `pilha.c` | A **urna**. Cada voto é empilhado ao ser confirmado, e a apuração desempilha do **último voto para o primeiro**. |
| **Lista encadeada ordenada** | `lista.h` / `lista.c` | Os **candidatos**, ordenados por quantidade de votos. A cada voto apurado, o candidato é reposicionado, de modo que o **líder fica sempre no início** da lista. |


O arquivo `votacao.h` / `votacao.c` junta as três estruturas e implementa as regras da eleição (cadastrar candidato, chegar eleitor, chamar próximo, votar, apurar, consultar placar etc.). Tanto o `main.c` quanto a versão web usam apenas essas funções.

## Organização das pastas

```
.
├── c/                  # código em C
│   ├── fila.h / fila.c         # fila de eleitores (com prioridade)
│   ├── pilha.h / pilha.c       # urna (pilha de votos)
│   ├── lista.h / lista.c       # candidatos (lista ordenada)
│   ├── votacao.h / votacao.c   # regras da eleição
│   └── main.c                  # versão terminal (menu)
├── web/                # versão web (Python + Flask)
│   ├── app.py                  # servidor; chama o C via ctypes
│   ├── templates/              # páginas HTML
│   └── static/                 # CSS e JavaScript
├── build/              # arquivos compilados (não vão para o GitHub)
├── requirements.txt    # dependências do Python
└── README.md
```

## Como compilar e executar

Requisitos: `gcc` e, para a versão web, `Python 3` com `pip`. No GitHub Codespaces tudo isso já vem instalado.

Todos os comandos abaixo são executados na **pasta principal do projeto**.

### Versão terminal

```bash
mkdir -p build
gcc -Wall c/main.c c/votacao.c c/fila.c c/pilha.c c/lista.c -o build/votacao
./build/votacao
```

Menu disponível:

```
1 - Cadastrar candidato
2 - Eleitor chega na fila
3 - Ver fila de eleitores
4 - Chamar proximo eleitor para votar
5 - Apurar proximo voto
6 - Apurar todos os votos
7 - Ver placar
0 - Sair
```

### Versão web

**1. Compile o código C como biblioteca compartilhada** (o `main.c` não entra, porque quem controla o programa agora é o Python):

```bash
mkdir -p build
gcc -Wall -shared -fPIC -o build/libvotacao.so c/fila.c c/pilha.c c/lista.c c/votacao.c
```

> Sempre que alterar algum arquivo `.c` ou `.h`, rode esse comando de novo.

**2. Crie o ambiente virtual e instale o Flask** (só na primeira vez):

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

**3. Inicie o servidor:**

```bash
python web/app.py
```

O terminal mostra a **senha do mesário**, necessária para controlar a eleição. Para escolher uma senha fixa ou mudar o tempo máximo na cabine (padrão: 120 segundos):

```bash
SENHA_ADMIN=minhasenha TEMPO_CABINE=60 python web/app.py
```

**4. Abra no navegador:** `https://opulent-parakeet-wv7prpw4x7wq25wwx-5000.app.github.dev/`. No Codespaces, use o link da aba **Portas** (porta 5000). Para que outras pessoas acessem pelo celular, mude a visibilidade da porta para **Pública**.

### Páginas da versão web

| Endereço | Para quem | O que faz |
|----------|-----------|-----------|
| `/` | todos | Página inicial |
| `/candidatar` | candidatos | Cadastro de candidatura (não aceita nomes repetidos) |
| `/urna` | eleitores | Entra na fila, acompanha a posição e vota na urna eletrônica quando chega a vez |
| `/placar` | projetor | Placar ao vivo, urna desenhada como pilha, últimos votos apurados, cabine e fila |
| `/admin` | mesário | Abre e encerra a votação, apura os votos, tira da cabine quem está demorando e reinicia a eleição |

## Como funciona a integração C + Python

O código C é compilado como uma biblioteca compartilhada (`libvotacao.so`). O `app.py` carrega essa biblioteca com o módulo `ctypes` do Python e chama diretamente as funções do `votacao.h`. As structs do C (`Eleitores`, `Candidato`, `Urna`) são espelhadas em Python com `ctypes.Structure`.

Assim, **toda a fila, a pilha e a lista continuam no C**: o Python apenas recebe os pedidos dos navegadores, chama a função certa e devolve o resultado para as páginas.