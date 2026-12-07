#include "fila.h"

Fila* criar_fila(){
    Fila *fi = (Fila*)malloc (sizeof(Fila));
    if (fi != NULL){
        fi->fim = NULL;
        fi-> inicio = NULL;
        fi->tamanho = 0;
    }
    return fi;
}

int fila_vazia(Fila *fi){
    return (fi == NULL || fi->inicio == NULL);
}

int enfileirar(Fila *fi, Eleitores novo_eleitor){
    if (fi == NULL) return 0;

    Elemento *novo = (Elemento*) malloc (sizeof(Elemento));
    if (novo == NULL) return 0;

    novo->dados = novo_eleitor;
    novo->prox = NULL;

    if (fi->fim == NULL){ //fila vazia
        fi->inicio = novo;
        fi->fim = novo;
    }else if (novo_eleitor.idade < IDADE_PRIORIDADE){ //eleitor não prioritário
        fi->fim->prox = novo;
        fi->fim = novo;

    }else{//eleitor prioritário
        Elemento *anterior = NULL;
        Elemento *atual = fi->inicio;
        while (atual != NULL && atual->dados.idade >= IDADE_PRIORIDADE){ 
            anterior = atual;
            atual = atual->prox;
        }
        if (anterior == NULL){
            novo->prox = fi->inicio;
            fi->inicio = novo;
        }else{
            novo->prox = anterior->prox;
            anterior->prox = novo;
        }
        if (novo->prox == NULL){
            fi->fim = novo;
        }
    }
    fi->tamanho++;
    return 1;
}

int desenfileirar (Fila *fi, Eleitores *eleitor_atendido){
    if (fi == NULL || fi->inicio == NULL) return 0;

    Elemento *removido = fi->inicio; //elemento removido é o primeiro elemento
    if (eleitor_atendido != NULL){
        *eleitor_atendido = removido->dados;
    }
    fi->inicio = removido->prox;
    if(fi->inicio == NULL){
        fi->fim = NULL;
    }
    free(removido);
    fi->tamanho--;
    return 1;
}

void imprimir_fila(Fila *fi){
    if(fi == NULL){
        printf("Nenhum candidato votou ainda!\n");
        return;
    }
    Elemento *atual = fi->inicio;
    while (atual != NULL){
        printf("[%d] Nome: %s (%d anos)", atual->dados.id, atual->dados.nome, atual->dados.idade);
        if (atual->dados.idade < IDADE_PRIORIDADE){
            printf("Eleitor sem prioridade.\n");
        }else{
            printf("Eleitor prioritário.\n");
        }
        atual = atual->prox;
    }
}

void liberar_fila (Fila *fi){
    if (fi == NULL) return;
    Elemento *atual = fi->inicio;
    while (atual != NULL){
        Elemento *aux = atual;
        atual = atual->prox;
        free(aux);
    }
    free(fi);
}

int verificar_primeiro_voto (Fila *fi, Eleitores *eleitor_atendido){
    if(fila_vazia(fi) || eleitor_atendido == NULL) return 0;
    *eleitor_atendido = fi->inicio->dados;
    return 1;
}