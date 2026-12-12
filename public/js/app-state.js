// Estado compartilhado entre as telas. app.js preenche; as telas só leem e chamam.
export const app = {
  cfg: null,                       // vem de /api/config
  go: () => {},                    // go('lessons') troca de tela
  refresh: () => {},               // redesenha as telas que dependem de progresso/perfil
  openLesson: () => {},            // abre o detalhe de uma lição pelo id
  startChat: () => {},             // startChat('clinic' | 'home') abre a tela de conversa já nesse cenário
};
