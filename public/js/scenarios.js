// Cenários prontos do consultório. "topic" vai em inglês para a IA (máx. 200 letras).
// mode: 'visit' (a família vem ao consultório, padrão), 'phone' (ligação para o consultório) ou 'text' (WhatsApp).
export const SCENARIOS = [
  { id: 'checkup', label: 'Check-up de rotina', topic: 'a routine dental checkup' },
  { id: 'crianca', label: 'Criança com medo', topic: 'the youngest child is scared of the dentist and needs to be reassured' },
  { id: 'dor', label: 'Dor de dente', topic: 'someone in the family has a bad toothache and needs to be examined' },
  { id: 'primeira', label: 'Primeira consulta', topic: "the family's first visit to a new dentist: health history and getting to know the clinic" },
  { id: 'tratamento', label: 'Explicar um tratamento', topic: 'the Doctor explains a filling to the family and what they will feel' },
  { id: 'emergencia', label: 'Emergência', topic: 'a dental emergency: a child broke a tooth in a fall and the family is worried' },
  { id: 'agendar', label: 'Marcar consulta (telefone)', mode: 'phone', topic: 'a phone call: a patient phones the clinic to book an appointment. The Doctor answers like a receptionist and asks the reason, the day, the time and a contact phone number' },
  { id: 'remarcar', label: 'Remarcar ou cancelar (telefone)', mode: 'phone', topic: 'a phone call: a patient phones the clinic to reschedule or cancel an appointment and needs a new day and time' },
  { id: 'mensagem', label: 'Mensagens (WhatsApp)', mode: 'text', topic: 'a WhatsApp text chat: a patient writes short messages to the clinic to confirm, ask about or change an appointment' },
  { id: 'valores', label: 'Valores e pagamento', topic: 'the Doctor explains the price of a treatment, the payment options and what the insurance covers' },
  { id: 'cuidados', label: 'Cuidados depois do tratamento', topic: 'after a treatment, the Doctor explains what to eat, what to avoid and when to call the clinic' },
  { id: 'outro', label: 'Outro…', topic: '', free: true },
];

// Id desconhecido cai no modo visita.
export const scenarioMode = (id) => SCENARIOS.find((s) => s.id === id)?.mode || 'visit';

// Id desconhecido cai no check-up de rotina.
export const scenarioById = (id) => SCENARIOS.find((s) => s.id === id) || SCENARIOS[0];
