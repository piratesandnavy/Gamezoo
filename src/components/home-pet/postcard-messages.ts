export const POSTCARD_MESSAGES = [
  "{name} made friends with a penguin today!",
  "{name} refuses to eat anything but premium kibble now.",
  "{name} started a book club at the shelter.",
  "{name} learned to paint and won't stop making self-portraits.",
  "{name} organized a talent show. Won first AND last place.",
  "{name} tried to escape but got distracted by a butterfly.",
  "{name} has been appointed Chief Nap Officer.",
  "{name} discovered the treats cupboard. Twice.",
  "{name} wrote you a letter but ate it.",
  "{name} says hi. Then went back to napping.",
  "{name} challenged a parrot to a staring contest. Lost.",
  "{name} is learning yoga. Downward dog is their specialty.",
  "{name} got a new haircut. Looks exactly the same.",
  "{name} has been telling everyone about you. Mostly complaints.",
  "{name} won the shelter's hide-and-seek championship.",
  "{name} tried cooking. The kitchen survived. Barely.",
  "{name} misses your snacks but NOT your grooming skills.",
  "{name} started a band called 'The Neglected.' They're surprisingly good.",
  "{name} asked if you could send gems. For 'personal reasons.'",
  "{name} is thriving. Don't worry. Or do. They don't care anymore.",
];

export function getPostcardMessage(name: string, index: number): string {
  const template = POSTCARD_MESSAGES[index % POSTCARD_MESSAGES.length];
  return template.replace(/\{name\}/g, name);
}
