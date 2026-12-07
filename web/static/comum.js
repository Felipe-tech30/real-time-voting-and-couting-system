// comum.js — funções usadas por todas as páginas

const NOMES_FASE = {
    inscricoes: "Inscrições de candidatos",
    votacao: "Votação",
    apuracao: "Apuração",
};

// Pede o estado da eleição ao servidor (rota /estado). Devolve null se falhar.
async function buscarEstado() {
    try {
        const resposta = await fetch("/estado");
        return await resposta.json();
    } catch (e) {
        return null;
    }
}

// Envia dados em JSON para uma rota POST e devolve a resposta já convertida.
async function enviar(rota, dados) {
    try {
        const resposta = await fetch(rota, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(dados),
        });
        return await resposta.json();
    } catch (e) {
        return { ok: false, erro: "Sem conexão com o servidor." };
    }
}

// Mostra uma mensagem de sucesso ou erro no elemento #mensagem.
function mostrarMensagem(texto, erro = false) {
    const el = document.getElementById("mensagem");
    el.textContent = texto;
    el.className = "mensagem " + (erro ? "erro" : "sucesso");
}

// 125 -> "2:05"
function formatarTempo(segundos) {
    const min = Math.floor(segundos / 60);
    const seg = String(segundos % 60).padStart(2, "0");
    return `${min}:${seg}`;
}

// Cria um <li> com texto. Usa textContent (e não innerHTML) para que um
// nome como "<script>" apareça como texto e não seja executado na página.
function criarItem(texto, classe = "") {
    const li = document.createElement("li");
    li.textContent = texto;
    if (classe) li.className = classe;
    return li;
}
