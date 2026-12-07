#ifndef VOTACAO_H
#define VOTACAO_H

#include "fila.h"
#include "lista.h"
#include "pilha.h"

#define APURACAO_VAZIA   0 //sem votos na urna
#define APURACAO_CANDIDATO 1 //voto valido para um candidato
#define APURACAO_BRANCO 2 //numero 0/branco
#define APURACAO_NULO 3 //numero que nao existe

#define VOTO_BRANCO 0

/*-----CICLO DA ELEIÇÃO-----*/
int iniciar_eleicao();
void encerrar_eleicao();

/*-----CANDIDATOS-----*/
int cadastrar_candidatos(int numero, const char *nome);

/*-----ELEITORES E CABINE-----*/
int chegar_eleitor(const char *nome, int idade);
int chamar_proximo(Eleitores *eleitor_chamado);
int votar(int voto);
int cabine_ocupada();
int liberar_cabine();

/*-----APURAÇÃO-----*/
int apurar_proximo(Urna *voto_apurado);
int apurar_tudo();

/*-----CONSULTAS-----*/
int eleitores_na_fila();
int obter_eleitor_fila(int posicao, Eleitores *saida);
int votos_na_urna();
int votos_apurados();
int total_brancos();
int total_nulos();
int total_candidatos();
int obter_placar(int posicao, Candidato *saida);
int obter_primeiro(Candidato *primeiro);

#endif