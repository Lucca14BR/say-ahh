// As 15 lições de inglês (3 níveis × 5). Escritas à mão: a resposta do diálogo é escolhida pela autora,
// e as 3 respostas têm tamanho parecido, para a certa não se destacar.
// area: 'consultorio' (inglês para o consultório) ou 'diaadia' (inglês do dia a dia).
export const LESSONS = [
  // ---------- Iniciante ----------
  {
    id: 'b-welcome', level: 'beginner', area: 'consultorio', icon: 'smile', title: 'Receber o paciente',
    intro: 'Cumprimente quem chega e peça para sentar.',
    vocab: [['Welcome', 'Bem-vindo'], ['appointment', 'consulta marcada'], ['name', 'nome'], ['Please sit down', 'Sente-se, por favor'], ['Nice to meet you', 'Prazer em conhecê-lo']],
    phrases: [
      { en: 'Hello! Welcome to my clinic.', pt: 'Olá! Bem-vindo ao meu consultório.' },
      { en: 'What is your name?', pt: 'Qual é o seu nome?' },
      { en: "Please sit down. I'll be right with you.", pt: 'Sente-se, por favor. Já atendo você.' },
    ],
    dialogue: { they: 'Hello, I have an appointment at ten.', options: ['Welcome! Please sit down.', 'See you tomorrow, goodbye!', 'The price is fifty dollars.'], answer: 0 },
  },
  {
    id: 'b-teeth', level: 'beginner', area: 'consultorio', icon: 'stethoscope', title: 'Dentes e boca',
    intro: 'As palavras do dia a dia da boca e dos dentes.',
    vocab: [['tooth', 'dente'], ['mouth', 'boca'], ['tongue', 'língua'], ['gums', 'gengiva'], ['smile', 'sorriso']],
    phrases: [
      { en: 'Please open your mouth.', pt: 'Abra a boca, por favor.' },
      { en: 'Do you brush your teeth every day?', pt: 'Você escova os dentes todos os dias?' },
      { en: 'Your gums look healthy.', pt: 'Sua gengiva parece saudável.' },
    ],
    dialogue: { they: 'Should I open my mouth now?', options: ['Yes, please open wide.', 'No, I am not hungry.', 'Thank you for the coffee.'], answer: 0 },
  },
  {
    id: 'b-pain', level: 'beginner', area: 'consultorio', icon: 'heart-pulse', title: 'Dor e conforto',
    intro: 'Pergunte onde dói e acalme o paciente.',
    vocab: [['pain', 'dor'], ['hurt', 'doer'], ['toothache', 'dor de dente'], ['sensitive', 'sensível'], ['Does it hurt?', 'Dói?']],
    phrases: [
      { en: 'Where does it hurt?', pt: 'Onde dói?' },
      { en: 'Do you have a toothache?', pt: 'Você está com dor de dente?' },
      { en: 'Tell me if it hurts.', pt: 'Me diga se doer.' },
    ],
    dialogue: { they: 'My tooth hurts a lot.', options: ["I'm sorry. Where does it hurt?", 'Great! Let us celebrate.', 'Have a nice trip.'], answer: 0 },
  },
  {
    id: 'b-intro', level: 'beginner', area: 'diaadia', icon: 'message-circle', title: 'Apresentações',
    intro: 'Diga seu nome, de onde você é e pergunte como a pessoa está.',
    vocab: [['Hello', 'Olá'], ['My name is…', 'Meu nome é…'], ['I am from Brazil', 'Sou do Brasil'], ['How are you?', 'Como vai você?'], ['Goodbye', 'Tchau']],
    phrases: [
      { en: 'Hi! My name is Patrícia.', pt: 'Oi! Meu nome é Patrícia.' },
      { en: 'I am from Brazil.', pt: 'Sou do Brasil.' },
      { en: 'How are you today?', pt: 'Como você está hoje?' },
    ],
    dialogue: { they: 'Hi! How are you today?', options: ["I'm fine, thank you.", 'It costs ten dollars.', 'The doctor is late.'], answer: 0 },
  },
  {
    id: 'b-food', level: 'beginner', area: 'diaadia', icon: 'utensils', title: 'Comida e bebida',
    intro: 'Peça e ofereça algo para comer ou beber.',
    vocab: [['water', 'água'], ['coffee', 'café'], ['bread', 'pão'], ['apple', 'maçã'], ['hungry', 'com fome']],
    phrases: [
      { en: 'I would like a glass of water.', pt: 'Eu gostaria de um copo de água.' },
      { en: 'Do you want some coffee?', pt: 'Você quer um pouco de café?' },
      { en: 'I am hungry.', pt: 'Estou com fome.' },
    ],
    dialogue: { they: 'Would you like some coffee?', options: ['Yes, please. With milk.', 'No, the tooth is broken.', 'Goodbye, see you later.'], answer: 0 },
  },

  // ---------- Intermediário ----------
  {
    id: 'i-explain', level: 'intermediate', area: 'consultorio', icon: 'clipboard-list', title: 'Explicar o tratamento',
    intro: 'Diga ao paciente o que você vai fazer e o que ele vai sentir.',
    vocab: [['cavity', 'cárie'], ['filling', 'obturação'], ['X-ray', 'radiografia'], ['anesthesia', 'anestesia'], ['cleaning', 'limpeza']],
    phrases: [
      { en: 'You have a small cavity.', pt: 'Você tem uma pequena cárie.' },
      { en: "First, I'm going to take an X-ray.", pt: 'Primeiro, vou tirar uma radiografia.' },
      { en: "I'll give you anesthesia, so you won't feel anything.", pt: 'Vou aplicar anestesia, então você não vai sentir nada.' },
    ],
    dialogue: { they: 'Is the filling going to hurt?', options: ["You'll only feel some pressure.", 'The X-ray machine is new.', 'Please pay at the desk.'], answer: 0 },
  },
  {
    id: 'i-after', level: 'intermediate', area: 'consultorio', icon: 'shield-check', title: 'Orientações depois do tratamento',
    intro: 'Explique os cuidados para as horas seguintes.',
    vocab: [['swelling', 'inchaço'], ['numb', 'dormente'], ['avoid', 'evitar'], ['rinse', 'enxaguar'], ['painkiller', 'analgésico']],
    phrases: [
      { en: "Don't eat anything for two hours.", pt: 'Não coma nada por duas horas.' },
      { en: 'Your mouth will feel numb for a while.', pt: 'Sua boca vai ficar dormente por um tempo.' },
      { en: 'Take a painkiller if you feel any discomfort.', pt: 'Tome um analgésico se sentir algum desconforto.' },
    ],
    dialogue: { they: 'When can I eat again?', options: ['In two hours, but avoid hot food.', 'You can park in front of the clinic.', 'The next patient is already waiting here.'], answer: 0 },
  },
  {
    id: 'i-kids', level: 'intermediate', area: 'consultorio', icon: 'baby', title: 'Criança com medo',
    intro: 'Frases para acalmar e animar uma criança na cadeira.',
    vocab: [['scared', 'com medo'], ['brave', 'corajoso'], ['sticker', 'adesivo'], ['relax', 'relaxar'], ['almost done', 'quase acabando']],
    phrases: [
      { en: "Don't be scared. It won't hurt.", pt: 'Não tenha medo. Não vai doer.' },
      { en: 'You are being very brave!', pt: 'Você está sendo muito corajoso!' },
      { en: 'Do you want to pick a sticker?', pt: 'Quer escolher um adesivo?' },
    ],
    dialogue: { they: "I'm scared of the dentist.", options: ["That's okay. I'll show you everything first.", "Nice weather today, isn't it?", 'Your appointment is on Friday.'], answer: 0 },
  },
  {
    id: 'i-travel', level: 'intermediate', area: 'diaadia', icon: 'plane', title: 'Viagem',
    intro: 'O que dizer no aeroporto e no embarque.',
    vocab: [['passport', 'passaporte'], ['luggage', 'bagagem'], ['boarding pass', 'cartão de embarque'], ['delay', 'atraso'], ['gate', 'portão de embarque']],
    phrases: [
      { en: 'Where is gate twelve?', pt: 'Onde fica o portão doze?' },
      { en: 'My flight is delayed.', pt: 'Meu voo está atrasado.' },
      { en: 'Can I check this bag, please?', pt: 'Posso despachar esta mala, por favor?' },
    ],
    dialogue: { they: 'Passport and boarding pass, please.', options: ['Here you go.', 'It is a sunny day.', 'I like your shoes.'], answer: 0 },
  },
  {
    id: 'i-opinion', level: 'intermediate', area: 'diaadia', icon: 'messages-square', title: 'Dar opinião',
    intro: 'Concorde, discorde e diga o que você pensa com educação.',
    vocab: [['I think', 'Eu acho'], ['in my opinion', 'na minha opinião'], ['I agree', 'Concordo'], ['I disagree', 'Discordo'], ['maybe', 'talvez']],
    phrases: [
      { en: 'In my opinion, it is a good idea.', pt: 'Na minha opinião, é uma boa ideia.' },
      { en: 'I agree with you.', pt: 'Concordo com você.' },
      { en: "I'm not sure. Maybe we can try.", pt: 'Não tenho certeza. Talvez possamos tentar.' },
    ],
    dialogue: { they: 'I think we should start earlier.', options: ['I agree. That sounds like a good plan.', 'My brother lives in another city.', 'The coffee machine is broken again.'], answer: 0 },
  },

  // ---------- Avançado ----------
  {
    id: 'a-plan', level: 'advanced', area: 'consultorio', icon: 'clipboard-list', title: 'Plano de tratamento',
    intro: 'Apresente as opções e combine os próximos passos.',
    vocab: [['treatment plan', 'plano de tratamento'], ['crown', 'coroa'], ['root canal', 'tratamento de canal'], ['follow-up', 'consulta de retorno'], ['estimate', 'orçamento']],
    phrases: [
      { en: 'We have two options: a crown or a root canal.', pt: 'Temos duas opções: uma coroa ou um tratamento de canal.' },
      { en: "I'll give you an estimate before we start.", pt: 'Vou lhe passar um orçamento antes de começarmos.' },
      { en: "Let's schedule a follow-up in two weeks.", pt: 'Vamos marcar um retorno em duas semanas.' },
    ],
    dialogue: { they: 'What are my options for this tooth?', options: ['There are two. Let me explain the pros and cons.', 'The clinic opens at eight every morning.', 'Please keep your receipt for later.'], answer: 0 },
  },
  {
    id: 'a-anxious', level: 'advanced', area: 'consultorio', icon: 'heart-pulse', title: 'Acalmar um paciente ansioso',
    intro: 'Tranquilize quem está nervoso e dê controle a ele.',
    vocab: [['anxious', 'ansioso'], ['reassure', 'tranquilizar'], ['discomfort', 'desconforto'], ['sedation', 'sedação'], ['at your pace', 'no seu ritmo']],
    phrases: [
      { en: "I understand you feel anxious, and that's completely normal.", pt: 'Entendo que você esteja ansioso, e isso é totalmente normal.' },
      { en: 'Raise your hand if you need a break.', pt: 'Levante a mão se precisar de uma pausa.' },
      { en: "We'll go at your pace.", pt: 'Vamos no seu ritmo.' },
    ],
    dialogue: { they: "I'm really nervous about this.", options: ["That's completely understandable. We'll take it step by step.", 'The parking lot is around the corner.', 'Your insurance card has expired, unfortunately.'], answer: 0 },
  },
  {
    id: 'a-billing', level: 'advanced', area: 'consultorio', icon: 'receipt', title: 'Pagamento e convênio',
    intro: 'Fale de valores, cobertura e formas de pagar.',
    vocab: [['insurance', 'convênio'], ['coverage', 'cobertura'], ['invoice', 'fatura'], ['installments', 'parcelas'], ['receipt', 'recibo']],
    phrases: [
      { en: 'Does your insurance cover this procedure?', pt: 'Seu convênio cobre este procedimento?' },
      { en: 'You can pay in three installments.', pt: 'Você pode pagar em três parcelas.' },
      { en: "I'll email you the invoice today.", pt: 'Vou enviar a fatura por e-mail hoje.' },
    ],
    dialogue: { they: 'How much will the treatment cost?', options: ['The total is nine hundred dollars.', 'The treatment room is on the left.', 'Please turn off your phone, thank you.'], answer: 0 },
  },
  {
    id: 'a-solve', level: 'advanced', area: 'diaadia', icon: 'lightbulb', title: 'Resolver um problema',
    intro: 'Reclame com educação e peça desculpas quando for preciso.',
    vocab: [['complaint', 'reclamação'], ['refund', 'reembolso'], ['misunderstanding', 'mal-entendido'], ['apologize', 'pedir desculpas'], ['as soon as possible', 'o mais rápido possível']],
    phrases: [
      { en: "I'd like to speak to the manager, please.", pt: 'Gostaria de falar com o gerente, por favor.' },
      { en: 'I apologize for the misunderstanding.', pt: 'Peço desculpas pelo mal-entendido.' },
      { en: 'Could you fix this as soon as possible?', pt: 'Você poderia resolver isso o mais rápido possível?' },
    ],
    dialogue: { they: "I'm sorry, there was a mistake with your order.", options: ['No problem. Could you fix it today, please?', 'I love the weather in this city.', 'My sister plays the piano very well.'], answer: 0 },
  },
  {
    id: 'a-idioms', level: 'advanced', area: 'diaadia', icon: 'sparkles', title: 'Expressões do dia a dia',
    intro: 'Expressões que os americanos usam o tempo todo.',
    vocab: [['break the ice', 'quebrar o gelo'], ['a piece of cake', 'muito fácil (moleza)'], ['under the weather', 'indisposto'], ['call it a day', 'encerrar por hoje'], ['once in a blue moon', 'muito raramente']],
    phrases: [
      { en: "Let's break the ice with a quick chat.", pt: 'Vamos quebrar o gelo com uma conversa rápida.' },
      { en: 'The cleaning was a piece of cake.', pt: 'A limpeza foi moleza.' },
      { en: 'I feel a bit under the weather today.', pt: 'Estou um pouco indisposto hoje.' },
    ],
    dialogue: { they: 'You look tired. Was it a long day?', options: ["Yes, let's call it a day.", 'No, the bread is on the table.', 'I think the bus leaves at noon.'], answer: 0 },
  },
];

// Lições de um nível, na ordem escrita. Nível desconhecido cai no intermediário.
export function lessonsFor(level) {
  const lvl = ['beginner', 'intermediate', 'advanced'].includes(level) ? level : 'intermediate';
  return LESSONS.filter((l) => l.level === lvl);
}
