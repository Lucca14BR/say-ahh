# Say Ahh: "Consulta no consultório" com narrador e fotos

Data: 2026-12-12. Estado: **rascunho para aprovação** (nada construído).

## 1. Intenção

Dra. Patrícia (dentista, fala português) usa o Say Ahh para treinar inglês de consultório. Hoje a família conversa sozinha, "em casa", e a Dra. entra quando quer. Isso não treina o que ela vai precisar dizer de verdade: instruções e perguntas a um paciente.

Novo cenário: **a família vem ao consultório e espera a Dra. falar**. Ela conduz: dá instruções ("Open your mouth, please", "Put your tongue at the roof of your mouth") e faz perguntas ("Does your toothpaste have fluoride?"). A família responde. Um **narrador** com voz própria descreve as ações ("* Lily puts her tongue at the top of her mouth *"). **Fotos** ilustram o que está sendo falado. Se ela demora, a família pergunta, de leve, se ela ainda está ali.

O que define sucesso: a Dra. consegue fazer uma consulta de ponta a ponta em inglês, e a conversa nunca anda sozinha sem ela.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Novo cenário "Consulta no consultório", escolhido antes de entrar na conversa, ao lado de "Visita em casa" (o atual).
- Família responde só quando a Dra. fala; cobra com frase curta quando ela demora.
- Narrador com voz própria, só neste cenário.
- Fotos do Pexels, com crédito, quando há um objeto ou ação concreta.
- Tema opcional escrito pela Dra. ("criança de 10 anos que não escova os dentes").

**Não-objetivos**
- "Visita em casa" não muda (sem narrador, sem fotos, sem cobrança).
- Não gerar ilustrações com IA (possível etapa futura).
- Fotos não ensinam vocabulário (a Dra. não vê a figura antes de dizer a palavra); só ilustram a cena.
- Sem mudança no tutor nem no microfone.
- Sem configuração nova além de cenário e tema.

**Anti-objetivos (falha mesmo que "funcione")**
- A família conversar sem esperar a Dra.
- Cobranças que irritam (infinitas ou muito seguidas).
- Foto errada na tela. Sem foto é melhor que foto errada.
- O narrador descrever o que a Dra. faz, diz ou pensa. Ela é uma pessoa real.
- Dado pessoal da Dra. ou dos pacientes indo para o Pexels.

## 3. Restrições

- Node 24, servidor `http` puro, sem framework; tela única `public/index.html`; Gemini só gera texto; voz e microfone são do Deepgram. Segue assim.
- Chaves só no `.env` (ignorado pelo git): `PEXELS_API_KEY` entra como opcional. Nunca imprimir valores de chaves.
- Pexels: 25.000 buscas/hora nesta conta (cabeçalho `X-Ratelimit-Limit` visto em teste real). A licença permite baixar e usar fotos; **não** trata de link direto nem de guardar cópia; pede crédito ao fotógrafo e link para o Pexels nas buscas por API; pessoas identificáveis não podem aparecer de forma ofensiva.
- Não há repositório git. Este documento fica em `docs/` e não é commit.

## 4. Abordagens consideradas

**Narrador e foto: como o Gemini os entrega**
1. **(escolhida)** Na mesma chamada que escreve a fala, o Gemini devolve também a ação do narrador e uma palavra de busca. Sem custo extra de tempo.
2. Chamadas separadas para narrador e imagem: mais lento e usa mais cota.

**Foto: como chega à tela**
- A. Link direto do Pexels: mais simples, mas a licença não esclarece esse uso.
- B. **(escolhida)** O servidor baixa a foto uma vez, guarda em cache e a tela a carrega do próprio app. Baixar é o que a licença permite expressamente.

## 5. O desenho

### 5.1 Escolha do cenário
Na lista de contatos, acima do botão de iniciar, um seletor de duas opções: **Visita em casa | Consulta no consultório**. Para a consulta aparece um campo "Tema da consulta (opcional)". Vale **só para famílias** (os contatos "Mãe + Pai + ...", etc.). Para contatos individuais (Emma, Mark, Alex, Lily sozinhos) o seletor não aparece e a conversa segue como hoje: a consulta pressupõe pais e filhos na sala, e uma criança sozinha no consultório não faz sentido. A escolha e o tema ficam guardados no navegador (`localStorage`, junto das configurações). Sem tema, o padrão em inglês é "a routine dental checkup".

### 5.2 Como a consulta anda
1. **Abertura.** Ao entrar, aparece e toca uma fala fixa do narrador: `* {nomes} sit down in the clinic and wait for the doctor. *` Ninguém da família fala ainda.
2. **Espera.** Passados **25 s** desde o fim do último áudio, sem mensagem nova, um membro da família faz uma frase curta ("Doctor? Are you still there?"). No máximo **2 cobranças seguidas**; depois silêncio até a Dra. escrever ou falar, quando o contador zera. O contador não corre enquanto: há áudio tocando, o microfone grava, há texto no campo de mensagem, ou a conversa está pausada.
3. **Rodada.** A cada mensagem da Dra. a família responde em **até 2 falas** (vozes diferentes se houver mais de um membro), e depois espera de novo. O Gemini sinaliza com `done: true` quando a fala atual é a última da rodada. Se a Dra. citar alguém pelo nome, essa pessoa responde; se não, um adulto responde pelas crianças.
4. Se a Dra. manda mensagem no meio de uma rodada, o áudio em curso termina, a fala já pedida é descartada e começa uma nova rodada.
5. O botão de pausar/continuar passa a pausar a rodada e as cobranças. Ao continuar, não repete nada: apenas reinicia a contagem de 25 s.
6. Falas de cobrança nunca trazem narração nem foto e não contam para o intervalo entre fotos.

### 5.3 O que o Gemini devolve (cenário consulta)
O mesmo pedido `/api/line` ganha `scenario` (`home` ou `clinic`), `topic` e `nudge` (boolean). Resposta no cenário consulta:
`{ speaker, line, narration, image, done }`
- `narration`: vazio ou uma frase em inglês, terceira pessoa, presente, até 12 palavras, sobre uma ação física de **um membro da família**, nunca da Dra.; usada com parcimônia (só quando há ação ou mudança de cena).
- `image`: vazio ou uma busca em inglês, de objeto ou ação concreta **sempre com contexto odontológico** ("tongue dentist", "toothbrush", "open mouth dentist checkup"). Nunca contém texto digitado pela Dra. nem nomes de pessoas.
- Regras do prompt: a família é paciente e visita, não conduz a consulta nem muda de assunto; trata a Dra. como "Doctor"; responde e obedece as instruções dela; as crianças agem como crianças; fala curta (até 20 palavras), inglês simples; sem cumprimentar de novo depois do começo; o mesmo personagem não fala duas vezes seguidas.
- `speaker` continua validado contra o elenco; `done` ausente conta como `false`.
- `/api/line` no cenário `home` fica idêntico ao de hoje.

### 5.4 O narrador
- Nova voz do Deepgram, **diferente** da de todos os personagens e do tutor. `/api/speak` aceita `speaker: 'narrator'` (como já aceita `'tutor'`). A voz exata é do builder: testar 2 ou 3 vozes Aura-2 reais e escolher uma bem distinta (candidatas a confirmar com chamada real: `aura-2-orion-en`, `aura-2-atlas-en`).
- Na tela: texto cinza, itálico, centralizado, entre asteriscos, sem balão. Toca antes da fala do personagem; as duas gerações de áudio saem em paralelo.
- O narrador entra no histórico enviado ao Gemini como entrada `narrator`. Atenção: o código atual (`transcript()` no servidor, `lastFamilyLine()` na tela, `familyLine` do tutor) assume que todo falante não-usuário é personagem; precisa tratar `narrator` sem quebrar e **ignorá-lo** como "última fala da família" no tutor.

### 5.5 As fotos
- **Quando:** só se `image` vier preenchido **e** houve ao menos 2 falas da família desde a última foto. Sem chave do Pexels, o Gemini nem é pedido a devolver `image` (`/api/config` informa `imagesReady`).
- **Servidor** (`GET /api/image?q=...`): busca no Pexels (`/v1/search`, `per_page` 5, `orientation=landscape`; cabeçalho `Authorization` com a chave crua), com cache de busca em memória por 24 h. Pega a primeira foto com descrição (`alt`), baixa `src.large` **só de `images.pexels.com`**, guarda em `cache/images/<id>.jpg` e responde com `{ url, alt, photographer, photographerUrl, pageUrl }`. A pasta `cache/` fica no `.gitignore` e tem limite de cerca de 100 arquivos (o mais antigo sai primeiro). O nome do arquivo vem só do id numérico; a rota que serve `/img/<id>.jpg` aceita só dígitos.
- **Falha é silenciosa:** sem resultado, erro, limite ou rede fora: nenhuma foto, apenas um aviso no console; nunca atrasa nem derruba a conversa. A foto é buscada em paralelo com o áudio.
- **Tela:** cartão pequeno (largura máxima ~240 px) logo abaixo do balão da fala, com a legenda "Photo by {fotógrafo} · Pexels", em que o fotógrafo liga à página da foto e "Pexels" liga a pexels.com (nova aba, `rel="noopener"`). Links só aceitos se começarem com `https://www.pexels.com/`. Texto vindo de fora entra sempre por `textContent`. Além disso, nas configurações, uma linha "Fotos fornecidas por Pexels" com link.
- **Limite conhecido:** a busca por relevância pode trazer uma foto fora do esperado (em teste, "tongue" sozinha trouxe um focinho de vaca). A defesa é o contexto odontológico exigido no prompt; não há verificação extra.

### 5.6 Privacidade
Ao Pexels vai apenas a palavra de busca escolhida pela IA. Nada digitado ou falado pela Dra., nome dela ou dos pacientes. O texto das falas continua indo só para o Gemini e o Deepgram, como hoje.

### 5.7 Configuração e custo
- `.env.example` ganha `PEXELS_API_KEY=cole_sua_chave_do_pexels_aqui`. Sem a chave, tudo funciona, só sem fotos.
- `NUDGE_SECONDS` (opcional, padrão 25) vem em `/api/config`, para poder testar com um valor curto.
- Custo: o narrador acrescenta ~1 geração de voz por fala narrada (dezenas de caracteres, frações de centavo de US$ no Deepgram); o Pexels é grátis; o Gemini continua com uma chamada por fala, mais uma por cobrança.

## 6. Decisões minhas (a confirmar na leitura)
25 s de espera e máximo de 2 cobranças; até 2 falas por rodada; foto no máximo a cada 2 falas da família; abertura fixa em vez de gerada pela IA; cenário só para famílias (contatos individuais ficam como hoje, sem seletor); narrador só na consulta; foto `large` em cache local; crédito na legenda e nas configurações.

## 7. Deixado para quem for construir
Voz exata do narrador; texto dos prompts; estilo visual do seletor, da fala do narrador e do cartão de foto; como o limite de ~100 arquivos do cache é aplicado; como cancelar uma rodada em curso sem cortar o áudio que toca; ajuste fino dos 25 s se a Dra. achar curto ou longo.

## 8. Como saber que funcionou
Com chaves reais: abrir uma família no cenário consulta e ver o narrador abrir a cena; esperar e ouvir 1 e depois 2 cobranças, e depois silêncio; dizer "Open your mouth, please" e ver a resposta, uma ação narrada com outra voz e, quando couber, uma foto de contexto odontológico com crédito; confirmar que "Visita em casa" continua igual; confirmar que sem `PEXELS_API_KEY` não aparece foto nem erro.
