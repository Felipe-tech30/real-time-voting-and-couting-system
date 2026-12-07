// candidatar.js — página de candidatura

const form = document.getElementById("form-candidato");

// Se este navegador já inscreveu um candidato nesta eleição, guarda aqui
let minhaCandidatura = JSON.parse(localStorage.getItem("candidatura") || "null");

form.addEventListener("submit", async (evento) => {
    evento.preventDefault();               // impede a página de recarregar

    const resposta = await enviar("/candidatar", {
        numero: document.getElementById("numero").value,
        nome: document.getElementById("nome").value,
    });

    if (resposta.ok) {
        minhaCandidatura = { numero: resposta.numero, nome: resposta.nome, eleicao: resposta.eleicao };
        localStorage.setItem("candidatura", JSON.stringify(minhaCandidatura));
        form.reset();
        atualizarLista();
    } else {
        mostrarMensagem(resposta.erro, true);
    }
});

// Lista os candidatos já inscritos (vem do placar do /estado)
async function atualizarLista() {
    const estado = await buscarEstado();
    if (!estado) return;

    // Candidatura salva de uma execução anterior do servidor não vale mais
    if (minhaCandidatura && minhaCandidatura.eleicao !== estado.eleicao) {
        minhaCandidatura = null;
        localStorage.removeItem("candidatura");
    }

    const lista = document.getElementById("lista-candidatos");
    lista.replaceChildren();
    if (estado.placar.length === 0) {
        lista.appendChild(criarItem("Nenhum candidato inscrito ainda.", "vazio"));
    }
    for (const c of estado.placar) {
        const minha = minhaCandidatura && c.numero === minhaCandidatura.numero;
        lista.appendChild(criarItem(`${c.numero} - ${c.nome}${minha ? " (você)" : ""}`, minha ? "eu" : ""));
    }

    // O formulário some se este navegador já tem um candidato ou se as
    // inscrições acabaram
    const fechado = estado.fase !== "inscricoes";
    form.classList.toggle("escondido", fechado || minhaCandidatura !== null);
    if (minhaCandidatura) {
        mostrarMensagem(`Você já é candidato(a): ${minhaCandidatura.numero} - ${minhaCandidatura.nome}`);
    } else if (fechado) {
        mostrarMensagem("As inscrições estão encerradas.", true);
    }
}

atualizarLista();
setInterval(atualizarLista, 2000);
