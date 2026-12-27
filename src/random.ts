/**
 * Plockar en plats i en blandad lista. Varje spelare har ett eget frö, så att
 * orden kommer i olika ordning men aldrig upprepas förrän listan är slut.
 */
export function shuffledIndex(seed: number, round: number, size: number): number {
  const order = Array.from({ length: size }, (_, i) => i);
  // Mulberry32: liten slumpgenerator som alltid ger samma följd för samma frö
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order[round % size];
}
