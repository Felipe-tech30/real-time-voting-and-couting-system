#include <stdlib.h>
#include <stdio.h>

typedef struct Urna{
    int ordem;
    int voto;
} Urna;

typedef struct ElementoVoto{
    Urna dados;
    struct ElementoVoto* prox;
} ElementoVoto;

typedef struct Pilha{
    ElementoVoto *topo;
    int tamanho;
} Pilha;

Pilha* criar_pilha();
int pilha_vazia(Pilha *pi);
int empilhar(Pilha *pi, int voto);
int desempilhar(Pilha *pi, Urna *voto_removido);
int tamanho_pilha(Pilha *pi);
void imprimir_pilha(Pilha *pi);
void liberar_pilha(Pilha *pi);
int consultar_topo(Pilha *pi, Urna *voto_topo);
int obter_voto(Pilha *pi, int posicao, Urna *saida);