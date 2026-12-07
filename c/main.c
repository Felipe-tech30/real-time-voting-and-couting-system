#include <stdio.h>
#include "votacao.h"

static int ler_int(const char *mensagem, int *valor){
    printf("%s", mensagem);
    if (scanf("%d", valor) != 1){
        int c;
        while ((c = getchar()) != '\n' && c != EOF);
        return 0;
    }
    return 1;
}

static void ler_texto(const char *mensagem, char *destino){
    printf("%s", mensagem);
    scanf(" %49[^\n]", destino);
}

static void mostrar_fila(){
     int total = eleitores_na_fila();
    printf("\n--- FILA DE ELEITORES (%d) ---\n", total);
    if (total == 0) {
        printf("Fila vazia\n");
        return;
    }
    Eleitores e;
    for (int i = 0; i < total; i++) {
        obter_eleitor_fila(i, &e);
        printf("%dº  [%d] %s (%d anos)%s\n", i + 1, e.id, e.nome, e.idade, e.idade >= IDADE_PRIORIDADE ? "  *prioridade*" : "");
    }
}

static void mostrar_placar(){
    printf("\n---PLACAR---\n");
    int total = total_candidatos();
    if (total == 0){
        printf("Nenhum candidato cadastrado.\n");
    }else{
        Candidato c;
        for (int i = 0; i < total; i++){
            obter_placar(i, &c);
            printf("%dº  [%d] %-20s %d voto(s)\n", i+1, c.id, c.nome, c.voto);
        }
    }
    printf("Brancos: %d | Nulos: %d | Apurados: %d | Na urna: %d\n", total_brancos(), total_nulos(), votos_apurados(), votos_na_urna());
}

static void cadastrar() {
    int numero;
    char nome[50];
    if (!ler_int("Numero do candidato: ", &numero)) {
        printf("Numero invalido.\n");
        return;
    }
    ler_texto("Nome do candidato: ", nome);
    if (cadastrar_candidatos(numero, nome))
        printf("Candidato %s cadastrado com o numero %d.\n", nome, numero);
    else
        printf("Nao foi possivel cadastrar (numero repetido ou 0).\n");

}

static void novo_eleitor() {
    char nome[50];
    int idade;
    ler_texto("Nome do eleitor: ", nome);
    if (!ler_int("Idade: ", &idade) || idade < 0) {
        printf("Idade invalida.\n");
        return;
    }
    int id = chegar_eleitor(nome, idade);
    if (id)
        printf("%s entrou na fila com a senha %d%s.\n", nome, id,
               idade >= IDADE_PRIORIDADE ? " (prioridade)" : "");
    else
        printf("Erro ao colocar o eleitor na fila.\n");
}

static void cabine_de_votacao() {
    Eleitores e;
    if (!chamar_proximo(&e)) {
        printf("Nao ha eleitores na fila.\n");
        return;
    }
    printf("\n>>> %s (%d anos) entrou na cabine.\n", e.nome, e.idade);
    mostrar_placar();

    int numero;
    while (!ler_int("Digite o numero do candidato (0 = branco): ", &numero))
        printf("Digite apenas numeros.\n");

    votar(numero);
    printf("Voto registrado na urna. Cabine liberada.\n");
}

static void apurar_um() {
    Urna v;
    int r = apurar_proximo(&v);
    switch (r) {
        case APURACAO_VAZIA:
            printf("Urna vazia, nada para apurar.\n");
            return;
        case APURACAO_CANDIDATO:
            printf("Voto #%d: candidato %d\n", v.ordem, v.voto);
            break;
        case APURACAO_BRANCO:
            printf("Voto #%d: BRANCO\n", v.ordem);
            break;
        case APURACAO_NULO:
            printf("Voto #%d: NULO (numero %d nao existe)\n", v.ordem, v.voto);
            break;
    }
    Candidato primeiro;
    if (obter_primeiro(&primeiro) && primeiro.voto > 0)
        printf("Lider atual: %s com %d voto(s)\n", primeiro.nome, primeiro.voto);
}

int main() {
    if (!iniciar_eleicao()) {
        printf("Erro ao iniciar a eleicao.\n");
        return 1;
    }

    int opcao;
    do {
        printf("\n===== SISTEMA DE VOTACAO =====\n");
        printf("1 - Cadastrar candidato\n");
        printf("2 - Eleitor chega na fila\n");
        printf("3 - Ver fila de eleitores\n");
        printf("4 - Chamar proximo eleitor para votar\n");
        printf("5 - Apurar proximo voto\n");
        printf("6 - Apurar todos os votos\n");
        printf("7 - Ver placar\n");
        printf("0 - Sair\n");
        if (!ler_int("Opcao: ", &opcao)) opcao = -1;

        switch (opcao) {
            case 1: cadastrar(); break;
            case 2: novo_eleitor(); break;
            case 3: mostrar_fila(); break;
            case 4: cabine_de_votacao(); break;
            case 5: apurar_um(); break;
            case 6: printf("%d voto(s) apurado(s).\n", apurar_tudo()); mostrar_placar(); break;
            case 7: mostrar_placar(); break;
            case 0: printf("Encerrando...\n"); break;
            default: printf("Opcao invalida.\n");
        }
    } while (opcao != 0);

    encerrar_eleicao();
    return 0;
}