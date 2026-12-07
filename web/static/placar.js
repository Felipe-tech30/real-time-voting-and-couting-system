// placar.js — página para o projetor: placar, urna (pilha) e fila ao vivo

const MAX_BLOCOS_PILHA = 8;      // quantos votos da pilha desenhar

function desenharPlacar(estado) {
    const placar = document.getElementById("placar");
    placar.replaceChildren();

    const validos = estado.placar.reduce((soma, c) => soma + c.votos, 0);
    if (estado.placar.length === 0) {
        placar.appendChild(criarItem("Nenhum candidato inscrito.", "vazio"));
    }

    // A lista já vem do C ordenada por votos: o primeiro é o líder
    estado.placar.forEach((c, i) => {
        const li = document.createElement("li");
        if (i === 0 && c.votos > 0) li.className = "lider";

        const linha = document.createElement("div");
        linha.className = "placar-linha";
        const nome = document.createElement("span");
        nome.textContent = `${c.numero} - ${c.nome}`;
        const votos = document.createElement("strong");
        const pct = validos ? Math.round((c.votos / validos) * 100) : 0;
        votos.textContent = `${c.votos} voto(s) · ${pct}%`;
        linha.append(nome, votos);

        const barra = document.createElement("div");
        barra.className = "barra";
        const preenchimento = document.createElement("div");
        preenchimento.style.width = `${pct}%`;
        barra.appendChild(preenchimento);

        li.append(linha, barra);
        placar.appendChild(li);
    });

    document.getElementById("totais").textContent =
        `Válidos: ${validos} · Brancos: ${estado.brancos} · Nulos: ${estado.nulos} · Apurados: ${estado.votos_apurados}`;
}

function desenharPilha(estado) {
    // Os votos entram na pilha na ordem 1, 2, 3... e a apuração tira do topo.
    // Então os que ainda estão na urna são sempre os de ordem 1 até N.
    const n = estado.votos_na_urna;
    const pilha = document.getElementById("pilha");
    pilha.replaceChildren();

    document.getElementById("info-urna").textContent =
        n === 0 ? "Urna vazia." : `${n} voto(s) na urna. O próximo a ser apurado é o do topo.`;

    for (let ordem = n; ordem > Math.max(0, n - MAX_BLOCOS_PILHA); ordem--) {
        const bloco = document.createElement("div");
        bloco.className = "bloco-voto" + (ordem === n ? " topo" : "");
        bloco.textContent = ordem === n ? `voto #${ordem}  ← topo` : `voto #${ordem}`;
        pilha.appendChild(bloco);
    }
    if (n > MAX_BLOCOS_PILHA) {
        const resto = document.createElement("div");
        resto.className = "bloco-voto resto";
        resto.textContent = `... mais ${n - MAX_BLOCOS_PILHA} voto(s) embaixo`;
        pilha.appendChild(resto);
    }
}

function descreverVoto(v) {
    if (v.tipo === "branco") return `Voto #${v.ordem}: BRANCO`;
    if (v.tipo === "nulo") return `Voto #${v.ordem}: NULO (número ${v.numero})`;
    return `Voto #${v.ordem}: ${v.numero} - ${v.nome}`;
}

function desenharUltimos(estado) {
    const lista = document.getElementById("ultimos");
    lista.replaceChildren();
    if (estado.ultimos_apurados.length === 0) {
        lista.appendChild(criarItem("Nenhum voto apurado ainda.", "vazio"));
    }
    estado.ultimos_apurados.forEach((v, i) => {
        lista.appendChild(criarItem(descreverVoto(v), i === 0 ? "recente " + v.tipo : v.tipo));
    });
}

function desenharFila(estado) {
    document.getElementById("cabine").textContent = estado.cabine
        ? `${estado.cabine.nome} está votando (${formatarTempo(estado.cabine_restante)})`
        : "Cabine livre";

    const fila = document.getElementById("fila");
    fila.replaceChildren();
    if (estado.fila.length === 0) fila.appendChild(criarItem("Fila vazia.", "vazio"));
    for (const e of estado.fila) {
        fila.appendChild(criarItem(`${e.nome}${e.idade >= 80 ? " ★" : ""}`));
    }
}

function desenharResultado(estado) {
    const caixa = document.getElementById("resultado-final");
    const terminou = estado.fase === "apuracao" && estado.votos_na_urna === 0
        && estado.votos_apurados > 0;
    caixa.classList.toggle("escondido", !terminou);
    if (!terminou) return;

    const maior = estado.placar.length ? estado.placar[0].votos : 0;
    const vencedores = estado.placar.filter((c) => c.votos === maior && maior > 0);
    if (vencedores.length === 0) {
        caixa.textContent = "Apuração concluída: nenhum voto válido.";
    } else if (vencedores.length === 1) {
        caixa.textContent = `Eleito(a): ${vencedores[0].nome}, com ${maior} voto(s)!`;
    } else {
        caixa.textContent = `Empate entre ${vencedores.map((c) => c.nome).join(" e ")}, com ${maior} voto(s) cada.`;
    }
}

async function atualizar() {
    const estado = await buscarEstado();
    if (!estado) return;
    document.getElementById("fase").textContent = NOMES_FASE[estado.fase];
    desenharPlacar(estado);
    desenharPilha(estado);
    desenharUltimos(estado);
    desenharFila(estado);
    desenharResultado(estado);
}

atualizar();
setInterval(atualizar, 1000);
