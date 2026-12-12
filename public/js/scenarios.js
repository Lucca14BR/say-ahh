// Cenários prontos da consulta no consultório. "topic" vai em inglês para a IA (máx. 200 letras).
export const SCENARIOS = [
  { id: 'checkup', label: 'Check-up de rotina', topic: 'a routine dental checkup' },
  { id: 'crianca', label: 'Criança com medo', topic: 'the youngest child is scared of the dentist and needs to be reassured' },
  { id: 'dor', label: 'Dor de dente', topic: 'someone in the family has a bad toothache and needs to be examined' },
  { id: 'primeira', label: 'Primeira consulta', topic: "the family's first visit to a new dentist: health history and getting to know the clinic" },
  { id: 'tratamento', label: 'Explicar um tratamento', topic: 'the Doctor explains a filling to the family and what they will feel' },
  { id: 'emergencia', label: 'Emergência', topic: 'a dental emergency: a child broke a tooth in a fall and the family is worried' },
  { id: 'outro', label: 'Outro…', topic: '', free: true },
];

// Id desconhecido cai no check-up de rotina.
export const scenarioById = (id) => SCENARIOS.find((s) => s.id === id) || SCENARIOS[0];
