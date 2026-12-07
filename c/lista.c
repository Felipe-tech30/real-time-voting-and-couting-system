#include "lista.h"

Lista* criar_lista(){
    Lista *li = (Lista*) malloc(sizeof(Lista));
    if (li != NULL){
        li->inicio = NULL;
        li->tamanho = 0;
    }
    return li;
}

int lista_vazia(Lista *li){
    return (li == NULL || li->inicio == NULL);
}

static void inserir_ordenado(Lista *li, ElementoLista *no){ //o inserir_ordenado é utilizado tanto no cadastro do candidato quanto na hora do voto, e em caso de empate deixa quem chegou primeiro á frente.
    ElementoLista *ant = NULL;
    ElementoLista *atual = li->inicio;
    while (atual != NULL && atual->dados.voto >= no->dados.voto){
        ant = atual;
        atual = atual->prox;
    }
    no->prox = atual;
    if (ant == NULL){
        li->inicio = no;
    }else{
        ant->prox = no;
    }
}

int inserir_candidato(Lista *li, Candidato novo_candidato){
    if (li == NULL) return 0;

    ElementoLista *aux = li->inicio;
    while (aux != NULL){
        if (aux->dados.id == novo_candidato.id) return 0;
        aux = aux->prox;
    }

    ElementoLista *novo = (ElementoLista*) malloc (sizeof(ElementoLista));
    if (novo == NULL) return 0;
    novo->dados = novo_candidato;
    inserir_ordenado(li, novo);
    li->tamanho++;
    return 1;
}

int remover_candidato(Lista *li, int id){
    if (li == NULL) return 0;

    ElementoLista *ant = NULL;
    ElementoLista *atual = li->inicio;
    while(atual != NULL && atual->dados.id != id){
        ant = atual;
        atual = atual->prox;
    }
    if (atual == NULL) return 0;
    if (ant == NULL){
        li->inicio = atual->prox;
    }else{
        ant->prox = atual->prox;
    }
    free(atual);
    li->tamanho--;
    return 1;
}

int buscar_candidato(Lista *li, int id, Candidato *encontrado){
    if (li == NULL) return 0;
    ElementoLista *atual = li->inicio;
    while (atual != NULL){
        if (atual->dados.id == id){
            if (encontrado != NULL){
                *encontrado = atual->dados;
            }
            return 1;
        }
        atual = atual->prox;
    }
    return 0;
}

int registrar_voto(Lista *li, int id){
    if (li == NULL) return 0;

    ElementoLista *ant = NULL;
    ElementoLista *atual = li->inicio;
    while (atual != NULL && atual->dados.id != id){
        ant = atual;
        atual = atual->prox;
    }
    if (atual == NULL) return 0;
    if (ant == NULL){
        li->inicio = atual->prox;
    }else{
        ant->prox = atual->prox;
    }
    //-------------------
    atual->dados.voto++;
    inserir_ordenado(li, atual); //essa é a parte que importa. tudo acima foi só para percorrer a lista de acordo com o elemento da lista e o número de ID do candidato
    return 1;
    //-----------------
}

int consultar_primeiro(Lista *li, Candidato *primeiro){
    if (lista_vazia(li) || primeiro == NULL) return 0;
    *primeiro = li->inicio->dados;
    return 1;
}

int tamanho_lista (Lista *li){
    if (li == NULL) return 0;
    return li->tamanho;
}

int obter_candidato(Lista *li, int posicao, Candidato *saida){
    if (li == NULL || saida == NULL || posicao < 0 || posicao >= li->tamanho) return 0;
    
    ElementoLista *atual = li->inicio;
    for (int i = 0; i < posicao; i++){
        atual = atual->prox;
    }
    *saida = atual->dados;
    return 1;
}

void imprimir_lista(Lista *li){
    if (li == NULL){
        printf("Nenhum candidato encontrado.\n");
        return;
    }
    int pos = 1;
    ElementoLista *atual = li->inicio;
    while (atual != NULL){
        printf("%dº [%d] %-20s %d voto(s)\n", pos, atual->dados.id, atual->dados.nome, atual->dados.voto);
        atual = atual->prox;
        pos++;
    }
}

void libera_lista(Lista *li){
    if (li == NULL) return;
    ElementoLista *atual = li->inicio;
    while (atual != NULL){
        ElementoLista *aux = atual;
        atual = atual->prox;
        free(aux);
    }
    free(li);
}