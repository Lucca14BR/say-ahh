# Say Ahh: plano do app

App para a Dra. Patrícia treinar conversação em inglês com americanos que vão ao consultório. Nome: **Say Ahh**.

## Personagens (bots com voz)
- Cada personagem tem nome, idade, papel, jeito de falar e voz própria.
- Iniciais: **Alex**, **Mark** e uma **mulher** (ex.: Emma).
- O usuário pode criar mais personagens.

## Modos de conversa
1. **Um-a-um:** o usuário conversa com um personagem por voz. Usa a Gemini Live API.
2. **Família:** vários personagens conversam entre si e com o usuário, de forma automática.
   - Composições: mãe + pai + filho, mãe + filho + filha, pai + filha, pai + filho, etc.
   - Cenários prontos: jantar em família, viagem, consulta no dentista (recepção, limpeza, dor de dente).
   - A tela mostra um chat no formato de mensagens (balões, com nome e foto de cada um).

## Arquitetura do modo família
- **Diretor:** modelo de texto do Gemini escolhe quem fala a seguir e escreve a fala, com base na personalidade de cada personagem e no histórico.
- **Voz por fala:** cada fala é sintetizada separadamente com a voz do personagem (Gemini TTS, áudio PCM bruto), e os trechos são unidos em sequência.
- **Usuário:** pode falar a qualquer momento, e o diretor incorpora a fala dele na conversa.

## Limitações conhecidas da API (verificadas na documentação do Gemini)
- Uma sessão Live usa **uma única voz** (`prebuiltVoiceConfig`). Por isso o modo família não usa Live para todos os personagens.
- O TTS com múltiplos falantes aceita **no máximo 2 falantes por requisição**. Por isso cada fala é sintetizada individualmente.

## Sotaques e vozes
- O sotaque é característica fixa do personagem. Fica na escolha da voz, não no texto da fala.
- Sotaques desejados: americano, britânico e neozelandês.
- Vozes prontas: a lista da Extended Voice Library (`GET /v1beta/voices`) pode filtrar por `accent`. Ainda preciso confirmar se há voz neozelandesa lá.
- Se não houver, criar a voz com Voice design (descrição de 1 a 2 frases, ex.: "mulher de 30 anos com sotaque neozelandês"). A voz criada tem ID fixo e é reutilizada em todas as falas.
- Na fala, o `style` serve só para emoção e ritmo do momento (ex.: "animada", "cansada").

## Imagens dos personagens (família fictícia)
- Modelo: `gemini-nano-banana-2.1`, com resposta em TEXTO e IMAGEM.
- Consistência: o modelo aceita até 4 imagens de referência de personagem. Para manter o mesmo rosto, gerar a primeira imagem e usá-la como referência nas seguintes.
- Pode gerar um conjunto: pai, mãe, filho, filha e os personagens do app (Alex, Mark, Emma).

## Próximos passos
1. Protótipo do modo família com 3 personagens (Alex, Mark, Emma) e a composição mãe + pai + filho.
2. Gerar imagens da família fictícia e usar como avatares no chat.
3. Verificar vozes com sotaque britânico, americano e neozelandês na Extended Voice Library, e criar com Voice design o que faltar.
4. Modo um-a-um com a Live API.
5. Revisão de nome, marca e domínio de "Say Ahh" (INPI, USPTO, domínio `.com` e `.app`, lojas de apps).
6. Chave da API Gemini: guardar em variável de ambiente, nunca no código.

## Em aberto
- Treino por texto, por voz ou ambos (o modo família é automático; falta decidir se o chat aceita digitação).

## Decisão de voz: Deepgram (dezembro/2026)
- Histórico: o Gemini TTS gratuito dá só ~10 pedidos por dia. Azure e Google Cloud pedem dados pessoais/cartão, e o Google não tem voz neozelandesa. Escolhido o **Deepgram** (Aura-2): US$ 200 de crédito, sem cartão para começar, o crédito não expira (segundo a página de preços).
- **Gemini agora só escreve texto** (as falas da família e as correções do tutor). A voz é só do Deepgram. O código do Azure e do Gemini TTS foi removido.
- Vozes: Emma `aura-2-thalia-en` (americana), Mark `aura-2-draco-en` (britânico), Alex `aura-2-hyperion-en` (australiano), Lily `aura-2-iris-en` (americana, voz jovem), tutor `aura-2-asteria-en`.
- **Sem sotaque neozelandês**: o Deepgram não tem. Alex virou australiano.
- **Voz de criança**: não existe no Deepgram. Lily usa voz feminina jovem com o tom elevado no navegador (velocidade 1,18; Alex 1,05). Ajustar de ouvido em `rate` no `server.js`.
- Custo: Aura-2 = US$ 0,03 por 1.000 caracteres (uma fala de ~80 caracteres ≈ US$ 0,0024). Não está claro o que acontece quando o crédito acaba.
- Privacidade: o servidor manda `mip_opt_out=true` (o Deepgram não usa os textos para treinar). Os termos exigem avisar que o áudio é gerado por IA e proíbem enviar dados de saúde protegidos sem contrato: orientar os pacientes a não falar de saúde. Uso comercial do crédito gratuito não está explícito nos termos: confirmar antes de usar com pacientes.

## Microfone (Deepgram)
- Antes: reconhecimento de voz do Chrome. Errou "wait" como "with", e o tutor tratou isso como erro da usuária. Só funcionava no Chrome/Edge.
- Agora: o navegador grava (MediaRecorder), para sozinho depois de ~1,4 s de silêncio (ou ao tocar de novo), o servidor manda o áudio ao Deepgram (Nova-3, inglês) e a mensagem entra com o texto transcrito. Funciona em qualquer navegador que grave áudio.
- O Deepgram devolve a confiança de cada palavra. As até 3 palavras com confiança abaixo de 0,8 aparecem como "Soou pouco claro: ..." e tocam com a voz do tutor. É um sinal medido, NÃO uma nota de pronúncia: ruído e sotaque também baixam a confiança. Em teste, o Nova-3 entendeu "think" mesmo num áudio com "tink": ele tolera bastante e só marca casos mais marcados.
- Custo: cerca de US$ 0,0043 por minuto de áudio (valor de sites de terceiros; não confirmado na página oficial).
- Não testado ao vivo: a gravação com microfone real e a parada no silêncio (o painel de testes bloqueia o microfone). Testado: transcrição de áudio, tela com palavras pouco claras, aviso quando o microfone é negado.

## Tutor ao vivo
- Depois de cada mensagem da usuária, o Gemini devolve uma correção curta de gramática/vocabulário (frase melhor + dica em português). Botão para ouvir a frase correta (voz do tutor). Liga/desliga nas configurações (padrão: ligado).
- Se a mensagem foi falada, o tutor recebe as palavras em que o Deepgram teve dúvida e não as trata como erro de gramática; se for o caso, diz "o reconhecedor entendeu X, talvez você quis dizer Y".
- **Removido: dicas de pronúncia por IA.** Em dois testes (áudio com "tink dat" e a conversa real da usuária) a IA inventou dicas em palavras corretas. Pronúncia confiável exigiria um serviço próprio de avaliação (o do Azure existe, mas exige cadastro).

## Consulta no consultório (dezembro/2026)
- Nova opção para **famílias** (contatos individuais ficam como estavam): "Visita em casa" (o modo de antes) ou "Consulta no consultório", com um tema opcional ("criança de 10 anos que não escova os dentes"). Escolha e tema ficam guardados no navegador.
- **Como anda:** ao entrar, o narrador abre a cena ("* Emma, Mark and Lily sit down in the clinic and wait for the doctor. *") e a família **espera a Dra. falar**. A cada mensagem dela, a família responde em até 2 falas. Se passam 25 s sem ela falar, alguém pergunta se ela ainda está ali; no máximo 2 vezes seguidas, depois silêncio. A cobrança não dispara enquanto ela digita, grava ou há áudio tocando. Escrever no meio de uma rodada deixa o áudio atual terminar e começa uma rodada nova. Pausar ou sair da conversa cancela tudo.
- **Narrador:** voz própria do Deepgram (`aura-2-orion-en`, a Dra. ainda precisa ouvir e aprovar). Descreve só ações de quem é da família, nunca da Dra. **É raro de propósito:** só quando a Dra. pediu uma ação física (abrir a boca, mostrar os dentes, língua no céu da boca) e a pessoa faz; o servidor ainda proíbe narração em duas falas seguidas.
- **Fotos (Pexels):** só quando a **última mensagem da Dra.** cita uma coisa concreta (objeto, parte da boca ou procedimento); nunca por algo que a família inventa, em conversa solta ou em assunto já mostrado (a tela envia as últimas buscas e o servidor descarta repetição). A IA devolve uma busca em inglês com contexto de dentista; o servidor pede 15 fotos ao Pexels e escolhe a que **melhor combina pela descrição** (precisa mostrar o assunto pedido; sem nenhuma que combine, fica sem foto). A foto é baixada uma vez para `cache/images/` (máx. 100 arquivos, fora do git) e aparece com a legenda "Photo by Fulano · Pexels" (links só para pexels.com). Sem resultado ou com erro: nenhuma foto, a conversa segue. Ao Pexels vai só a busca escolhida pela IA, nunca o que a Dra. escreveu ou falou.
- **Configuração:** `PEXELS_API_KEY` no `.env` (opcional: sem ela tudo funciona, sem fotos); `NUDGE_SECONDS` (padrão 25) só para testes. Fotos fornecidas por Pexels: link nas configurações.
- **Sons e movimento:** sons sintetizados no navegador (Web Audio, sem arquivos): clique, escolha, acerto, erro, par certo, "quase lá" e conclusão; ligam/desligam em Configurações ("Sons"). Animações: passos que deslizam, resposta que pula/treme, confete e anel de nota que enche ao concluir, mascote flutuando, chama da sequência; tudo respeita "reduzir movimento" do sistema.
- **Fotos nas palavras:** cada palavra das 24 lições tem uma busca fixa (`public/js/lesson-photos.js`); o cartão mostra a foto do Pexels com a palavra como título e o emoji no canto. Sem chave do Pexels ou sem foto adequada, fica o emoji. Lições da IA só buscam foto das palavras de objeto.
- **Chave do Gemini:** vem do Google AI Studio e fica só no `.env` (`GEMINI_API_KEY`), nunca no `.env.example`. Se o Gemini devolver 401, o app mostra que a chave está errada ou foi desativada (o Google desativa chaves que aparecem no GitHub).
- **Conversa mais viva:** (1) ficha da família no começo do chat (nome, papel, idade, trabalho, gosto; `public/js/story.js`); (2) tutor com sugestão ao vivo: `POST /api/suggest` (`lib/suggest.js`) devolve 2 a 3 frases em inglês + português + dica; aparecem na aba "Agora" de "Preciso de ajuda" e, se ligado em Configurações, numa faixa depois de cada fala da família; (3) cena ilustrada (`scene.js`, `stage.js`): consultório ou sala, quatro personagens em SVG, quem fala se destaca, mexe a boca e a fala aparece numa caixa; botão "Cena" esconde. O paciente atual (`currentPatient` em `lib/clinic.js`) é quem a Dra. chamou por último e continua respondendo.
- **Senha de acesso (opcional):** com a variável `ACCESS_PASSWORD` o servidor pede senha (HTTP Basic, usuário livre) em todas as páginas e rotas; sem ela o app fica aberto (uso local). Na hospedagem, crie `ACCESS_PASSWORD` junto das chaves. Código em `lib/auth.js`.
- **Testes:** `npm test` (60 testes, sem chamar Gemini nem serviços reais). Conferido no painel com chaves reais; **não** conferido: som (ninguém ouviu as vozes nem o narrador aqui) e o microfone dentro da consulta.
- **Limites conhecidos:** a licença do Pexels permite baixar fotos mas não trata de guardar cópia local; a foto é escolhida pela descrição do Pexels, então uma busca muito específica pode ficar sem foto (ex.: "soft bristle toothbrush"), o que é de propósito; se o Gemini devolver uma fala vazia, o servidor tenta mais uma vez antes de mostrar erro; as duas cobranças seguidas usam a mesma frase.

## Nova interface, lições e histórico (dezembro/2026)
- **Interface copiada do Lernly** (app de alemão do dono, repo `Lucca14BR/lernly`): menu lateral no computador, barra de abas no celular, início com saudação, "Seu curso", "Prática de hoje" e coluna de progresso (sequência, XP, conquistas, mensagem do dia, estatísticas). Mascote capivara e ícones Lucide locais (`public/mascots/`, `public/icons.svg`). Tudo é ES module sem build (`public/js/*.js`); CSS em `public/css/base.css` (do Lernly) + `app.css` (ajustes).
- **Primeiro acesso:** nome, nível (Iniciante/Intermediário/Avançado) e objetivo (consultório, dia a dia ou os dois). Tudo mora no navegador (localStorage); nada vai para servidor.
- **24 lições** (8 por nível, escritas à mão em `public/js/lessons-beginner|intermediate|advanced.js`). Cada uma tem **8 palavras com emoji e frase de exemplo**, 5 frases, uma dica em português e 2 diálogos. **Imagens:** no Lernly original só havia o mascote (não existiam imagens por palavra); aqui cada palavra tem um emoji, e as de objetos concretos (`pic: true`) viram o teste "Qual é a imagem?". Emoji vem do próprio aparelho: não baixa nada, não depende de internet e nunca "muda sem sentido" como foto.
- **Missão** de ~24 passos: 4 cartões + teste de imagem e de significado, mais 4 cartões + testes (imagem, significado, "qual palavra você ouviu?", combinar pares), a dica, as 5 frases, montar a frase (2), completar a frase, ouvir e escolher, falar (microfone + Deepgram, com "não consigo falar agora") e 2 diálogos. **O que erra volta uma vez no fim** (não conta na nota). **A lição só conta (XP e libera a próxima) com 60% ou mais de acerto.** +25 XP na primeira vez; repetir não dá XP. "Criar lição com IA": tema livre, o Gemini monta no mesmo formato (validado; salvo no navegador; lições antigas guardadas no formato de 5 palavras ainda abrem).
- **Níveis** mudam o prompt (frases de até 12/20/25 palavras), a velocidade da voz (×0,88/×1/×1,06) e o tutor.
- **Cenários** na consulta: check-up, criança com medo, dor de dente, primeira consulta, explicar um tratamento, emergência e "Outro…" (tema livre). **Frases úteis** ("Preciso de ajuda") com 7 grupos x 6 frases: tocar o ícone ouve, tocar a frase coloca no campo.
- **Resumo + histórico:** ao parar a conversa (ou voltar) abre o resumo (correções do tutor + até 5 expressões novas pedidas ao Gemini em `/api/summary`) e a conversa **inteira** fica salva (últimas 40) em "Histórico", em leitura, com fotos. XP de conversa (+15, a partir de 3 mensagens) só entra na primeira vez que a conversa é encerrada.
- **Testes:** `npm test` = 169 testes (na época), sem chamar serviços reais. Conferido no painel (computador 1280x800 e celular 375x812) com respostas de IA simuladas; **não** conferido com Gemini/Deepgram reais nem com som/microfone.
- **Lernly:** o repositório foi deixado público só para eu ler; pode voltar a ser privado.

- **Bandeira dos EUA** (`public/flag-us.svg`) no lugar do "EN"; ícones sempre brancos sobre fundo colorido ou cinza-escuro sobre cinza-claro (antes alguns tinham a cor do fundo); botão "Começar" dos cartões não sai mais do cartão (`box-sizing` dos pseudo-elementos). Conferido por script (nada fora da tela nem fora do pai) em 1280x800 e 390x844.

## Celular, trabalho e voz rápida (dezembro/2026)
- **App instalável (PWA):** `manifest.webmanifest`, `sw.js` (rede primeiro, abre offline com a última tela), ícones 192/512/maskable/apple-touch. Em Configurações: "Instalar no celular" (botão no Android/Chrome; no iPhone, o passo a passo "Compartilhar > Tela de Início"). Mostra também a **versão** (7 primeiros caracteres do commit; no Render vem de `RENDER_GIT_COMMIT`).
- **Cenários de trabalho da Dra.:** "Marcar consulta (telefone)", "Remarcar ou cancelar (telefone)", "Mensagens (WhatsApp)", "Valores e pagamento", "Cuidados depois do tratamento". Telefone e WhatsApp têm **um só personagem** (quem liga/escreve), sem exame físico; no WhatsApp não há cena nem voz e o paciente escreve primeiro. *Suposição:* "enviar mensagens" foi entendido como conversar por mensagem de texto com pacientes; se era outra coisa (ex.: a Dra. mandar mensagens pro app), me avise.
- **Cartões de revisão ("Revisar cartões", na Início):** cada correção do tutor e cada expressão nova vira um cartão (Leitner: 0, 1, 3, 7, 16 e 35 dias). A frente é a frase da Dra. (ou o português), o verso a versão natural + dica + "ouvir"; "Errei" volta para já, "Acertei" sobe de caixa. Conversas antigas do histórico entram uma vez só. Guardado no navegador (`sayahh-review`, máx. 200 cartões).
- **Voz em fluxo (`/api/speak-stream`):** o servidor repassa o áudio do Deepgram em pedaços e já aplica o ritmo do nível (alongamento WSOLA em `lib/stretch.js`, sem mudar o tom); o navegador toca o primeiro pedaço enquanto o resto chega (Web Audio, `public/js/pcm.js`). Medido: frase longa começa a falar em ~0,8 s contra ~4,4 s antes. Se falhar, cai na voz completa de antes (`/api/speak`). Conferido no navegador de teste; **não** ouvido por gente (a qualidade do alongamento merece um teste de ouvido, principalmente no nível Iniciante).
- **Modo fala (botão com o microfone, no canto):** esconde o campo de texto, deixa a cena maior e põe um botão grande. Ao gravar fica **verde piscando com "FALE"**; depois "Entendendo…", "Pensando…" (os personagens balançam) e "Ouça". **Automático** (caixinha): o microfone abre sozinho quando a família termina de falar, só em conversa individual e consulta, uma vez por fala nova e parando após 1 s de silêncio. Sem Gemini Live de propósito (a Dra. quer os sotaques e vozes do Deepgram).
- **Ligação de telefone (cenários "telefone"):** ao entrar, a tela de chamada toca (toque sintetizado + vibração no celular) com **Atender** e **Recusar**. Atendendo, o Modo fala e o Automático ligam sozinhos (microfone abre após 0,8 s de silêncio), com faixa **Mudo / tempo / Desligar**; desligar toca o som de fim e abre o resumo. As falas do paciente ficam em até 10 palavras (mais rápido de gerar e de falar). Sem voz configurada a chamada toca, mas só dá para conversar por texto.
- **Não feito (decisão do usuário):** limite diário de uso.
- **Testes:** `npm test` = 222 testes. Conferido no navegador de teste em 375x812 com microfone simulado; **não** conferido com microfone real, no iPhone nem instalado de verdade.

## Pendente
- Criar a conta no Deepgram e pôr `DEEPGRAM_API_KEY` no `.env`; ouvir as vozes e ajustar `rate` da Lily e do Alex.
- Ouvir a voz do narrador (Orion) e aprovar ou trocar.
- Descobrir o que acontece quando o crédito do Deepgram acaba.
- Revisão de nome, marca e domínio de "Say Ahh".
- Publicar no GitHub (nada foi publicado; `.env` está no .gitignore).
