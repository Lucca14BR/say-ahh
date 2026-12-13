// Frases úteis do consultório ("Preciso de ajuda"): tocar numa frase coloca no campo de mensagem.
export const PHRASE_GROUPS = [
  { id: 'receber', label: 'Receber', icon: 'smile', phrases: [
    { en: 'Hello! Welcome to my clinic.', pt: 'Olá! Bem-vindo ao meu consultório.' },
    { en: 'Please sit down.', pt: 'Sente-se, por favor.' },
    { en: 'Nice to meet you.', pt: 'Prazer em conhecê-lo.' },
    { en: 'What brings you in today?', pt: 'O que traz você aqui hoje?' },
    { en: 'Is this your first visit?', pt: 'É a sua primeira consulta?' },
    { en: 'How are you feeling today?', pt: 'Como você está se sentindo hoje?' },
  ] },
  { id: 'examinar', label: 'Examinar', icon: 'stethoscope', phrases: [
    { en: 'Please open your mouth.', pt: 'Abra a boca, por favor.' },
    { en: 'Open wide, please.', pt: 'Abra bem, por favor.' },
    { en: 'Close your mouth slowly.', pt: 'Feche a boca devagar.' },
    { en: "I'm going to take a look.", pt: 'Vou dar uma olhada.' },
    { en: 'Turn your head to the left.', pt: 'Vire a cabeça para a esquerda.' },
    { en: 'Let me check your gums.', pt: 'Deixe-me examinar a sua gengiva.' },
  ] },
  { id: 'procedimento', label: 'Procedimento', icon: 'clipboard-list', phrases: [
    { en: "I'm going to clean your teeth.", pt: 'Vou limpar os seus dentes.' },
    { en: "I'll take an X-ray first.", pt: 'Vou tirar uma radiografia primeiro.' },
    { en: 'This may feel a bit cold.', pt: 'Pode ficar um pouco gelado.' },
    { en: "You'll feel some pressure.", pt: 'Você vai sentir um pouco de pressão.' },
    { en: 'Rinse and spit, please.', pt: 'Enxágue e cuspa, por favor.' },
    { en: "We're almost done.", pt: 'Estamos quase acabando.' },
  ] },
  { id: 'dor', label: 'Dor e anestesia', icon: 'heart-pulse', phrases: [
    { en: 'Where does it hurt?', pt: 'Onde dói?' },
    { en: 'Does it hurt when you bite?', pt: 'Dói quando você morde?' },
    { en: "I'll give you a little anesthesia.", pt: 'Vou aplicar um pouco de anestesia.' },
    { en: 'Raise your hand if it hurts.', pt: 'Levante a mão se doer.' },
    { en: 'Tell me if you need a break.', pt: 'Me diga se precisar de uma pausa.' },
    { en: 'Your mouth will feel numb.', pt: 'Sua boca vai ficar dormente.' },
  ] },
  { id: 'orientacoes', label: 'Orientações', icon: 'shield-check', phrases: [
    { en: "Don't eat for two hours.", pt: 'Não coma por duas horas.' },
    { en: 'Brush your teeth twice a day.', pt: 'Escove os dentes duas vezes por dia.' },
    { en: 'Floss every night.', pt: 'Use fio dental toda noite.' },
    { en: 'Avoid hot food today.', pt: 'Evite comida quente hoje.' },
    { en: 'Take a painkiller if you need it.', pt: 'Tome um analgésico se precisar.' },
    { en: 'Call me if the pain gets worse.', pt: 'Me ligue se a dor piorar.' },
  ] },
  { id: 'criancas', label: 'Crianças', icon: 'baby', phrases: [
    { en: "Don't be scared. It won't hurt.", pt: 'Não tenha medo. Não vai doer.' },
    { en: 'You are very brave!', pt: 'Você é muito corajoso!' },
    { en: 'Do you want to pick a sticker?', pt: 'Quer escolher um adesivo?' },
    { en: "Let's count your teeth together.", pt: 'Vamos contar os seus dentes juntos.' },
    { en: 'Open your mouth like a lion.', pt: 'Abra a boca como um leão.' },
    { en: 'Good job!', pt: 'Muito bem!' },
  ] },
  { id: 'fechar', label: 'Pagamento e retorno', icon: 'receipt', phrases: [
    { en: 'Does your insurance cover this?', pt: 'Seu convênio cobre isso?' },
    { en: 'You can pay in installments.', pt: 'Você pode pagar em parcelas.' },
    { en: "Let's schedule a follow-up.", pt: 'Vamos marcar um retorno.' },
    { en: 'See you in six months.', pt: 'Até daqui a seis meses.' },
    { en: 'Do you have any questions?', pt: 'Você tem alguma dúvida?' },
    { en: 'Have a nice day!', pt: 'Tenha um ótimo dia!' },
  ] },
];

export const allPhrases = () => PHRASE_GROUPS.flatMap((g) => g.phrases);

// "Mensagem do dia" do Início: uma frase por dia (chave AAAA-MM-DD), a mesma o dia todo.
export function phraseOfTheDay(dayKey) {
  const all = allPhrases();
  const digits = String(dayKey).replace(/\D/g, '');
  const n = digits ? Number(digits) : 0;
  const days = Math.floor(Date.UTC(Math.floor(n / 10000), Math.floor((n % 10000) / 100) - 1, n % 100) / 86400000);
  return all[((Number.isFinite(days) ? days : 0) % all.length + all.length) % all.length];
}
