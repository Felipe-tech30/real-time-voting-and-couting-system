#include "pilha.h"
static int proxima_ordem = 1; //contador da ordem de chegada dos votos

Pilha* criar_pilha(){
    Pilha *pi = (Pilha*)malloc (sizeof(Pilha));
    if (pi != NULL){
        pi->topo = NULL;
        pi->tamanho = 0;
    }
    proxima_ordem = 1;
    return pi;
}

int pilha_vazia(Pilha *pi){
    return (pi == NULL || pi->topo == NULL);
}

int empilhar(Pilha *pi, int voto){
    if (pi == NULL) return 0;

    ElementoVoto *novo = (ElementoVoto*)malloc (sizeof(ElementoVoto));
    if (novo == NULL) return 0;

    novo->dados.ordem = proxima_ordem++;
    novo->dados.voto = voto;
    novo->prox = pi->topo;
    pi->topo = novo;
    pi->tamanho++;
    return 1;
}

int desempilhar (Pilha *pi, Urna *voto_removido){
    if (pi == NULL || pi->topo == NULL) return 0;

    ElementoVoto *removido = pi->topo;
    if (voto_removido != NULL){
        *voto_removido = removido->dados;
    }
    pi->topo = removido->prox;
    free(removido);
    pi->tamanho--;
    return 1;
}

int consultar_topo(Pilha *pi, Urna *voto_topo){
    if (pilha_vazia(pi) || voto_topo == NULL) return 0;
    *voto_topo = pi->topo->dados;
    return 1;
}

int tamanho_pilha(Pilha *pi){
    if (pi == NULL) return 0;
    return pi->tamanho;
}

int obter_voto(Pilha *pi, int posicao, Urna *saida){
    if (pi == NULL || saida == NULL || posicao < 0 || posicao >= pi->tamanho) return 0;
    
    ElementoVoto *atual = pi->topo;
    for (int i = 0; i < posicao; i++){
        atual = atual->prox;
    }
    *saida = atual->dados;
    return 1;
}

void imprimir_pilha (Pilha *pi){
    if (pi == NULL){
        printf("A urna se encontra vazia!\n");
        return;
    }
    ElementoVoto *atual = pi->topo;
    printf("TOPO\n");
    while (atual != NULL){
        printf(" voto #%d -> número %d\n", atual->dados.ordem, atual->dados.voto);
        atual = atual->prox;
    }
    printf("BASE\n");
}

void liberar_pilha(Pilha *pi){
    if (pi == NULL) return;
    ElementoVoto *atual = pi->topo;
    while (atual != NULL){
        ElementoVoto *aux = atual;
        atual = atual->prox;
        free(aux);
    }
    free(pi);
}