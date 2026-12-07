// admin.js — painel do mesário: fases, cabine, apuração e reinício

const campoSenha = document.getElementById("senha");
// Guarda a senha só enquanto a aba estiver aberta (sessionStorage)
campoSenha.value = sessionStorage.getItem("senha_admin") || "";
campoSenha.addEventListener("input", () => sessionStorage.setItem("senha_admin", campoSenha.value));

async function mudarFase(fase, confirmacao) {
    if (!confirm(confirmacao)) return;
    const resposta = await enviar("/admin/fase", { senha: campoSenha.value, fase });
    if (resposta.ok) {
        mostrarMensagem(`Fase alterada para: ${NOMES_FASE[resposta.fase]}`);
        atualizar();
    } else {
        mostrarMensagem(resposta.erro, true);
    }
}

document.getElementById("btn-votacao").addEventListener("click", () =>
    mudarFase("votacao", "Encerrar as inscrições e abrir a votação? Não dá para voltar."));
document.getElementById("btn-apuracao").addEventListener("click", () =>
    mudarFase("apuracao", "Encerrar a votação? Quem ainda estiver na fila não poderá votar."));

// ── Apuração ─────────────────────────────────────────────────────────────────
let apuracaoAutomatica = null;   // id do setInterval enquanto estiver rodando

function descreverVoto(v) {
    if (v.tipo === "branco") return `Voto #${v.ordem}: BRANCO`;
    if (v.tipo === "nulo") return `Voto #${v.ordem}: NULO (número ${v.numero})`;
    return `Voto #${v.ordem}: ${v.numero} - ${v.nome}`;
}

function pararAutomatica() {
    clearInterval(apuracaoAutomatica);
    apuracaoAutomatica = null;
    document.getElementById("btn-apurar-auto").textContent =
        "Apurar automaticamente (1 voto a cada 1,5 s)";
}

async function apurarUm() {
    const resposta = await enviar("/admin/apurar", { senha: campoSenha.value });
    if (!resposta.ok) {
        pararAutomatica();
        mostrarMensagem(resposta.erro, true);
        return;
    }
    if (resposta.voto === null) {
        pararAutomatica();
        mostrarMensagem("Urna vazia: apuração concluída!");
    } else {
        document.getElementById("ultimo-voto").textContent = descreverVoto(resposta.voto);
        mostrarMensagem(`Faltam ${resposta.restantes} voto(s).`);
    }
    atualizar();
}

document.getElementById("btn-apurar-um").addEventListener("click", apurarUm);

document.getElementById("btn-apurar-auto").addEventListener("click", () => {
    if (apuracaoAutomatica) {            // clicou de novo: pausa
        pararAutomatica();
        return;
    }
    apurarUm();
    apuracaoAutomatica = setInterval(apurarUm, 1500);
    document.getElementById("btn-apurar-auto").textContent = "Pausar apuração automática";
});

document.getElementById("btn-apurar-tudo").addEventListener("click", async () => {
    if (!confirm("Apurar todos os votos de uma vez?")) return;
    pararAutomatica();
    const resposta = await enviar("/admin/apurar-tudo", { senha: campoSenha.value });
    if (resposta.ok) mostrarMensagem(`${resposta.apurados} voto(s) apurado(s). Apuração concluída!`);
    else mostrarMensagem(resposta.erro, true);
    atualizar();
});

// ── Cabine e reinício ────────────────────────────────────────────────────────
document.getElementById("btn-liberar").addEventListener("click", async () => {
    if (!confirm("Tirar o eleitor da cabine? O voto dele não será registrado.")) return;
    const resposta = await enviar("/admin/liberar-cabine", { senha: campoSenha.value });
    if (resposta.ok) mostrarMensagem(`${resposta.nome} saiu da cabine sem votar.`);
    else mostrarMensagem(resposta.erro, true);
    atualizar();
});

document.getElementById("btn-reiniciar").addEventListener("click", async () => {
    if (!confirm("Reiniciar a eleição? TODOS os candidatos, a fila e os votos serão apagados.")) return;
    pararAutomatica();
    const resposta = await enviar("/admin/reiniciar", { senha: campoSenha.value });
    if (resposta.ok) {
        document.getElementById("ultimo-voto").textContent = "";
        mostrarMensagem("Eleição reiniciada. As inscrições estão abertas de novo.");
    } else {
        mostrarMensagem(resposta.erro, true);
    }
    atualizar();
});

// ── Atualização a cada 2 segundos ────────────────────────────────────────────
async function atualizar() {
    const estado = await buscarEstado();
    if (!estado) return;

    document.getElementById("fase").textContent = NOMES_FASE[estado.fase];
    document.getElementById("btn-votacao").disabled = estado.fase !== "inscricoes";
    document.getElementById("btn-apuracao").disabled = estado.fase !== "votacao";
    document.getElementById("area-apuracao").classList.toggle("escondido", estado.fase !== "apuracao");
    document.getElementById("area-cabine").classList.toggle("escondido", estado.fase !== "votacao");
    document.getElementById("info-cabine").textContent = estado.cabine
        ? `${estado.cabine.nome} está votando (faltam ${formatarTempo(estado.cabine_restante)})`
        : "Cabine livre.";
    document.getElementById("btn-liberar").disabled = !estado.cabine;
    for (const id of ["btn-apurar-um", "btn-apurar-auto", "btn-apurar-tudo"]) {
        document.getElementById(id).disabled = estado.votos_na_urna === 0;
    }

    const situacao = document.getElementById("situacao");
    situacao.replaceChildren(
        criarItem(`Candidatos inscritos: ${estado.placar.length}`),
        criarItem(`Eleitores na fila: ${estado.fila.length}`),
        criarItem(`Na cabine: ${estado.cabine ? estado.cabine.nome : "ninguém"}`),
        criarItem(`Votos na urna: ${estado.votos_na_urna}`),
        criarItem(`Votos apurados: ${estado.votos_apurados}`),
    );
}

atualizar();
setInterval(atualizar, 2000);
