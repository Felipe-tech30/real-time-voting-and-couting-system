// urna.js — entrar na fila, acompanhar a posição e votar na urna

// Dados do eleitor guardados no navegador (localStorage). Se a pessoa
// atualizar a página, continua sabendo quem ela é.
let meuId = Number(localStorage.getItem("eleitor_id")) || null;
let meuToken = localStorage.getItem("eleitor_token");

let digitos = [];            // número sendo digitado na urna
let candidatos = [];         // lista vinda do /estado, para mostrar o nome
let enviandoVoto = false;    // evita enviar o voto duas vezes
let mostrandoFim = false;    // mantém a tela "FIM" por alguns segundos

const MAX_DIGITOS = 5;       // números de candidato vão de 1 a 99999

// Cronômetro da cabine: o servidor diz quantos segundos faltam e o
// navegador conta para baixo a cada segundo entre uma atualização e outra
let fimDoTempo = null;       // momento (em ms) em que o tempo acaba
let tempoTotal = 120;
let estavaNaCabine = false;  // para perceber quando o tempo acabou

// ── Entrar na fila ───────────────────────────────────────────────────────────
const formEleitor = document.getElementById("form-eleitor");

formEleitor.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const resposta = await enviar("/entrar-fila", {
        nome: document.getElementById("nome").value,
        idade: document.getElementById("idade").value,
    });

    if (resposta.ok) {
        meuId = resposta.id;
        meuToken = resposta.token;
        localStorage.setItem("eleitor_id", resposta.id);
        localStorage.setItem("eleitor_token", resposta.token);
        localStorage.setItem("eleitor_nome", resposta.nome);
        localStorage.setItem("eleicao", resposta.eleicao);
        formEleitor.reset();
        mostrarMensagem("Você entrou na fila!");
        atualizar();
    } else {
        mostrarMensagem(resposta.erro, true);
    }
});

function esquecerEleitor() {
    meuId = null;
    meuToken = null;
    for (const chave of ["eleitor_id", "eleitor_token", "eleitor_nome"]) {
        localStorage.removeItem(chave);
    }
}

// ── Troca de telas ───────────────────────────────────────────────────────────
function mostrarTela(id) {
    for (const tela of ["tela-entrada", "tela-fila", "tela-urna", "tela-fim"]) {
        document.getElementById(tela).classList.toggle("escondido", tela !== id);
    }
    // Na cabine, esconde a lista da fila para a tela ficar limpa
    document.getElementById("area-fila").classList.toggle("escondido", id === "tela-urna");
}

// ── Urna: teclado e visor ────────────────────────────────────────────────────
function atualizarVisor() {
    const numero = digitos.join("");
    document.getElementById("visor-numero").textContent = numero || "_";

    const nome = document.getElementById("visor-nome");
    if (numero === "") {
        nome.textContent = "Digite o número do candidato";
        nome.className = "visor-nome";
        return;
    }
    const candidato = candidatos.find((c) => c.numero === Number(numero));
    if (candidato) {
        nome.textContent = candidato.nome;
        nome.className = "visor-nome valido";
    } else {
        nome.textContent = "NÚMERO ERRADO — VOTO NULO";
        nome.className = "visor-nome nulo";
    }
}

function digitar(digito) {
    if (digitos.length >= MAX_DIGITOS) return;
    if (digitos.length === 0 && digito === "0") return;   // 0 sozinho é branco
    digitos.push(digito);        // empilha o dígito
    atualizarVisor();
}

function corrigir() {
    digitos.pop();               // desempilha o último dígito (uma pilha!)
    atualizarVisor();
}

async function confirmarVoto(numero) {
    if (enviandoVoto) return;
    enviandoVoto = true;

    const resposta = await enviar("/votar", { id: meuId, token: meuToken, numero });
    enviandoVoto = false;

    if (resposta.ok) {
        esquecerEleitor();
        estavaNaCabine = false;
        digitos = [];
        mostrarMensagem("");
        mostrandoFim = true;
        mostrarTela("tela-fim");
        // Depois de 5 s, volta para a tela inicial (útil quando várias
        // pessoas votam pelo mesmo computador)
        setTimeout(() => { mostrandoFim = false; atualizar(); }, 5000);
    } else {
        mostrarMensagem(resposta.erro, true);
    }
}

document.getElementById("teclado").addEventListener("click", (evento) => {
    const digito = evento.target.dataset.digito;
    if (digito !== undefined) digitar(digito);
});
document.getElementById("btn-corrige").addEventListener("click", corrigir);
document.getElementById("btn-branco").addEventListener("click", () => {
    digitos = [];
    atualizarVisor();
    document.getElementById("visor-numero").textContent = "";
    document.getElementById("visor-nome").textContent = "VOTO EM BRANCO";
    confirmarVoto(0);
});
document.getElementById("btn-confirma").addEventListener("click", () => {
    if (digitos.length === 0) {
        mostrarMensagem("Digite um número ou aperte BRANCO.", true);
        return;
    }
    confirmarVoto(Number(digitos.join("")));
});

// Também aceita o teclado do computador: números, Backspace e Enter
document.addEventListener("keydown", (evento) => {
    if (document.getElementById("tela-urna").classList.contains("escondido")) return;
    if (/^[0-9]$/.test(evento.key)) digitar(evento.key);
    else if (evento.key === "Backspace") corrigir();
    else if (evento.key === "Enter") document.getElementById("btn-confirma").click();
});

// ── Atualização a cada 2 segundos ────────────────────────────────────────────
async function atualizar() {
    if (mostrandoFim) return;

    const estado = await buscarEstado();
    if (!estado || mostrandoFim) return;   // (o voto pode ter sido enviado durante a espera)
    candidatos = estado.placar;

    // Se o servidor foi reiniciado, o id salvo é de outra eleição: descarta
    if (meuId && localStorage.getItem("eleicao") !== estado.eleicao) {
        esquecerEleitor();
        estavaNaCabine = false;
    }

    // Lista da fila, destacando o próprio eleitor
    const lista = document.getElementById("lista-fila");
    lista.replaceChildren();
    if (estado.fila.length === 0) {
        lista.appendChild(criarItem("Fila vazia.", "vazio"));
    }
    estado.fila.forEach((e) => {
        let texto = `${e.nome} (${e.idade} anos)`;
        if (e.idade >= 80) texto += " ★ prioridade";
        lista.appendChild(criarItem(texto, e.id === meuId ? "eu" : ""));
    });
    document.getElementById("info-cabine").textContent = estado.cabine
        ? `Na cabine agora: ${estado.cabine.nome}`
        : "Cabine livre.";

    // Em qual tela este eleitor deve estar?
    const naCabine = meuId && estado.cabine && estado.cabine.id === meuId;
    const posicao = meuId ? estado.fila.findIndex((e) => e.id === meuId) : -1;

    if (naCabine) {
        fimDoTempo = Date.now() + estado.cabine_restante * 1000;
        tempoTotal = estado.tempo_cabine;
        estavaNaCabine = true;
        atualizarCronometro();
        if (document.getElementById("tela-urna").classList.contains("escondido")) {
            digitos = [];        // acabou de entrar na cabine: urna limpa
            atualizarVisor();
            mostrarMensagem("");
        }
        mostrarTela("tela-urna");
    } else if (posicao >= 0) {
        mostrarTela("tela-fila");
        document.getElementById("meu-nome").textContent = localStorage.getItem("eleitor_nome");
        document.getElementById("minha-senha").textContent = meuId;
        document.getElementById("minha-posicao").textContent =
            posicao === 0 ? "Você é o próximo!" : `Sua posição na fila: ${posicao + 1}º`;
        document.getElementById("aviso-fase").textContent =
            estado.fase === "inscricoes" ? "A votação ainda não foi aberta pelo mesário." : "";
    } else {
        // Não está na fila nem na cabine
        if (meuId) esquecerEleitor();
        if (estavaNaCabine) {
            // Estava na cabine e saiu sem votar: o tempo acabou
            // (ou o mesário tirou da cabine)
            estavaNaCabine = false;
            mostrarMensagem("Seu tempo na cabine acabou e o voto não foi registrado. " +
                "Se quiser votar, entre na fila de novo.", true);
        }
        mostrarTela("tela-entrada");
        formEleitor.querySelector("button").disabled = estado.fase === "apuracao";
    }
}

function atualizarCronometro() {
    if (fimDoTempo === null) return;
    const restante = Math.max(0, Math.round((fimDoTempo - Date.now()) / 1000));
    document.getElementById("tempo-restante").textContent = formatarTempo(restante);
    document.getElementById("barra-tempo").style.width = `${(restante / tempoTotal) * 100}%`;
    // Perto do fim (últimos 30 s) o cronômetro fica vermelho
    document.getElementById("cronometro").classList.toggle("acabando", restante <= Math.min(30, tempoTotal / 4));
}

atualizar();
setInterval(atualizar, 2000);
setInterval(atualizarCronometro, 1000);
