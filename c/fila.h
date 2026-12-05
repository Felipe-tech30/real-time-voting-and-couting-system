#include <stdlib.h>
#include <stdio.h>
#define IDADE_PRIORIDADE 80 //a prioridade é de 80 anos

typedef struct Eleitores{
    int id;
    char nome [50];
    int idade;
    int voto;
} Eleitores;

typedef struct Elemento{
    Eleitores dados;
    struct Eleitores *prox;
} Elemento;

typedef struct Fila{
    Elemento *inicio;
    Elemento *fim;
    int tamanho;
} Fila;

Fila* criar_fila();
int enfileirar (Fila *fi, Eleitores novo_eleitor);
int desenfileirar (Fila *fi, Eleitores *eleitor_atendido);
void liberar_fila (Fila *fi);
int verificar_primeiro_voto (Fila *fi, Eleitores *eleitor_atendido);
void imprimir_fila (Fila *fi);


