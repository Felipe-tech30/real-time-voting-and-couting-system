#include <stdlib.h>
#include <stdio.h>

typedef struct Candidato{
    int id;
    char nome[50];
    int voto;
} Candidato;

typedef struct ElementoLista{
    Candidato dados;
    struct ElementoLista *prox;
} ElementoLista;

typedef struct Lista{
    ElementoLista *inicio;
    int tamanho;
} Lista;

Lista* criar_lista();
int lista_vazia(Lista *li);
void libera_lista(Lista *li);
int inserir_candidato(Lista *li, Candidato novo_candidato);
int remover_candidato(Lista *li, int id);
int buscar_candidato (Lista *li, int id, Candidato *encontrado);
int registrar_voto (Lista *li, int id);
int consultar_primeiro(Lista *li, Candidato *primeiro);
int tamanho_lista (Lista *li);
int obter_candidato(Lista *li, int posicao, Candidato *saida);
void imprimir_lista (Lista *li);

