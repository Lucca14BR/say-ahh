# Say Ahh: nova interface, lições e histórico (desenho)

Data: 2026-12-13 · Aprovado pelo dono do projeto na conversa ("Sim! Quero… prossiga").

## Por quê
A Dra. Patrícia gostou do app e ele vai servir também para ela **aprender**, não só conversar.
O dono do projeto fez antes o Lernly (app de alemão) e pediu: **copiar totalmente a interface do Lernly**
e adicionar **lições em inglês no mesmo estilo, com missões**. Também pediu os quatro recursos
sugeridos: Resumo, Cenários, Frases e Níveis, com o histórico guardado.

## O que o Lernly tem (visto rodando, computador e celular)
- Computador: barra lateral azul com nomes, topo com busca/sino/avatar, Início em duas colunas
  (cartão de boas-vindas com balão do mascote, "Prática de hoje", trilha, coluna direita com sequência,
  XP, conquistas, mensagem do dia, estatísticas).
- Celular: abas embaixo (Início, Lições, Chat, Perfil), uma coluna, sem o cartão grande.
- Onboarding em 3 passos (nome, nível, objetivo/jeito de praticar), sequência de dias, XP (+25 por lição),
  nível = XP/100, conquistas, mascote com poses (capivara de óculos), lição com trilha numerada e bloqueios.
- Missão = cartões de palavras → "Fale a frase" → "Ouça e selecione" → "Complete o diálogo" → resultado.

## Metas
1. Interface do Lernly no Say Ahh, responsiva (computador com barra lateral, celular com abas).
2. 15 lições de inglês (3 níveis × 5) com missões, XP, sequência e conquistas.
3. Resumo ao parar uma conversa, salvo no navegador junto com a **conversa inteira** (Histórico).
4. Cenários prontos da consulta, botão de Frases úteis, Níveis que mudam vocabulário e velocidade da voz.

## Fora do escopo / contra-metas
- Nada de conta, login real ou banco de dados: tudo no navegador (localStorage), como decidido (opção A).
- Não copiar os defeitos do Lernly (ver "Correções em relação ao Lernly").
- Não mexer na lógica da consulta (rodadas, cobranças, narração, fotos): só reencaixar na nova tela.
- Nenhuma chave em arquivo versionado; `.env` fora do Git.

## Abordagens consideradas
- **A. Reescrever a tela em módulos e reencaixar o motor de conversa (escolhida).** Casca nova (HTML+CSS do Lernly),
  lógica nova em módulos puros testáveis (`public/js/*.js`), motor da conversa mantido em `public/index.html`.
  Troca: mexe em muitos arquivos, mas cada regra nova tem teste.
- B. Manter o celular com moldura e só enfiar lições dentro: descartada, o pedido é copiar a interface toda.
- C. Copiar o `index.html` do Lernly (2.700 linhas, um arquivo) e trocar textos: descartada, traria os defeitos
  (listen com resposta óbvia, diálogo sem sentido, voz robótica) e nenhum teste.

## Decisões
- **Armazenamento:** localStorage (`sayahh-profile`, `sayahh-progress`, `sayahh-history`, `sayahh-settings`).
  Histórico guarda no máx. 40 conversas completas (fala, narração, correções do tutor, dados das fotos).
- **Níveis:** Iniciante, Intermediário, Avançado. O nível vale para lições, conversas (prompt em inglês no servidor,
  só o id viaja) e velocidade da voz (×0,88 / ×1 / ×1,06; o tom só muda para quem já tinha `rate` ≠ 1).
- **Lições:** escritas à mão (trilha "Consultório" e "Dia a dia" misturadas por nível). Cada uma tem 5 palavras,
  3 frases, 1 diálogo com 3 respostas. Desbloqueio em sequência dentro do nível, como no Lernly.
  Botão "Criar lição sobre…" (IA) valida o resultado com o mesmo esquema; se a IA errar, mostra aviso e não salva.
- **Missão:** 5 cartões, 2 "Qual o significado?", 1 "Ouça e selecione" (3 frases de tamanho parecido), 1 "Fale a frase"
  (microfone do Deepgram que o app já tem; aceita ≥ 75% das palavras), 1 "Complete o diálogo" (resposta escrita pela
  autora da lição, não sorteada). XP +25 ao concluir; nota = acertos / exercícios avaliados.
- **Resumo:** aparece ao Parar (ou Voltar) se houve ao menos 1 mensagem da usuária. Mostra "Para revisar"
  (correções do tutor, com botão de ouvir) e "Novas expressões" (3–4, pedidas ao Gemini; se falhar, só as correções).
  Salvo automaticamente no Histórico; botão Copiar.
- **Cenários:** botões (Check-up, Criança com medo, Dor de dente, Primeira consulta, Explicar tratamento, Emergência)
  + "Outro…" que abre o campo livre que já existia.
- **Frases:** botão "Preciso de ajuda" no campo de mensagem abre as frases por categoria; tocar insere no campo;
  o alto-falante toca com a voz do tutor.
- **Mascote:** as imagens da capivara do próprio Lernly (do dono do projeto), em `public/mascots/`. Trocar é só
  substituir os PNGs.
- **Ícones:** os mesmos do Lernly (Lucide), guardados como arquivo local `public/icons.svg` (sem depender de CDN).
- **Git:** o app atual é o commit-base na `main`; este trabalho fica na branch `feature/interface-e-licoes`.
  Nada é enviado ao GitHub sem a confirmação do dono.

## Correções em relação ao Lernly
- "Ouça e selecione": as 3 opções são frases de tamanho parecido (a resposta certa não se destaca).
- "Complete o diálogo": diálogo escrito à mão em cada lição, não "1ª palavra × 2ª palavra".
- Voz: Deepgram (a do Say Ahh), não a voz do navegador.
- Tela de missão no computador: centralizada e opaca (no Lernly fica transparente e esticada).
- Textos da IA/lições entram na tela com `textContent` (sem HTML).

## Fica para quem constrói
Escolha de ícones exatos, espaçamentos finos e textos curtos de interface, seguindo o Lernly.
