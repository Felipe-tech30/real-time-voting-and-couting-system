#include <string.h>
#include "votacao.h"

static Fila *fila_eleitores = NULL;
static Pilha *urna = NULL;
static Lista *candidatos = NULL;

static int proximo_id = 1;
static int cabine = 0;
static int brancos = 0;
static int nulos = 0;
static int apurados = 0;

/*-----CICLO DA ELEIÇÃO-----*/
int iniciar_eleicao(){
    encerrar_eleicao(); //para encerrar a eleição anterior, se tiver uma

    fila_eleitores = criar_fila();
    urna = criar_pilha();
    candidatos = criar_lista();
    if (fila_eleitores == NULL || urna == NULL || candidatos == NULL){
        printf("Eleição inválida.\n");
        encerrar_eleicao();
        return 0;
    }
    proximo_id = 1;
    cabine = 0;
    brancos = nulos = apurados = 0;
    return 1;
}

void encerrar_eleicao(){
    liberar_fila(fila_eleitores);
    liberar_pilha(urna);
    libera_lista(candidatos);
    fila_eleitores = NULL;
    urna = NULL;
    candidatos = NULL;
}


/*-----CANDIDATOS-----*/
int cadastrar_candidatos(int numero, const char *nome){
    if (candidatos == NULL || nome == NULL) return 0;
    if (numero == VOTO_BRANCO) return 0;

    Candidato c;
    c.id = numero;
    strncpy(c.nome, nome, sizeof(c.nome) - 1);
    c.nome[sizeof(c.nome) -1] = '\0';
    c.voto = 0;
    return inserir_candidato(candidatos, c);
}


/*-----ELEITORES E CABINE-----*/

int chegar_eleitor(const char *nome, int idade){
    if (fila_eleitores == NULL || nome == NULL || idade < 0) return 0;

    Eleitores e;
    e.id = proximo_id;
    strncpy(e.nome, nome, sizeof(e.nome) - 1);
    e.nome[sizeof(e.nome) - 1] = '\0';
    e.idade = idade;

    if (!enfileirar(fila_eleitores, e)) return 0;
    return proximo_id++;
}

int chamar_proximo(Eleitores *eleitor_chamado){
    if (cabine) return 0;
    if (!desenfileirar(fila_eleitores, eleitor_chamado)) return 0;
    cabine = 1;
    return 1;
}

int votar(int numero){
    if (!cabine || urna == NULL) return 0;
    if (!empilhar(urna, numero)) return 0;
    cabine = 0;
    return 1;
}

int cabine_ocupada() {
    return cabine;
}

int liberar_cabine(){
    if (!cabine) return 0;
    cabine = 0;
    return 1;
}

/*-----APURAÇÃO-----*/

int apurar_proximo(Urna *voto_apurado){
    Urna v;
    if(!desempilhar(urna, &v)) return APURACAO_VAZIA;
    if(voto_apurado != NULL) *voto_apurado = v;
    apurados++;

    if(v.voto == VOTO_BRANCO){
        brancos++;
        return APURACAO_BRANCO;
    }
    if(registrar_voto(candidatos, v.voto)) return APURACAO_CANDIDATO;
    nulos++;
    return APURACAO_NULO;
}

int apurar_tudo(){
    int qtd = 0;
    while (apurar_proximo(NULL) != APURACAO_VAZIA) qtd++;
    return qtd;
}

/*-----CONSULTAS-----*/
int eleitores_na_fila(){
    return (fila_eleitores == NULL) ? 0 : fila_eleitores->tamanho;
}

int obter_eleitor_fila(int posicao, Eleitores *saida){
    if (fila_vazia(fila_eleitores) || saida == NULL) return 0;
    if (posicao < 0 || posicao >= fila_eleitores->tamanho) return 0;

    Elemento *atual = fila_eleitores->inicio;
    for (int i = 0; i < posicao; i++){
        atual = atual->prox;
    }
    *saida = atual->dados;
    return 1;
}

int votos_na_urna()  {return tamanho_pilha(urna);}
int votos_apurados() {return apurados;}
int total_brancos()  {return brancos;}
int total_nulos()    {return nulos;}
int total_candidatos() {return tamanho_lista(candidatos);}

int obter_placar(int posicao, Candidato *saida){
    return obter_candidato(candidatos, posicao, saida);
}

int obter_primeiro(Candidato *primeiro){
    return consultar_primeiro(candidatos, primeiro);
}