export function nextRandom(seed: number): { seed: number; value: number } {
  const nextSeed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { seed: nextSeed, value: nextSeed / 0x1_0000_0000 };
}

export function shuffleWithSeed<T>(items: readonly T[], initialSeed: number): { items: T[]; seed: number } {
  const shuffled = [...items];
  let seed = initialSeed >>> 0;

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const random = nextRandom(seed);
    seed = random.seed;
    const swapIndex = Math.floor(random.value * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return { items: shuffled, seed };
}

export function rollD20(seed: number): { seed: number; roll: number } {
  const random = nextRandom(seed);
  return { seed: random.seed, roll: Math.floor(random.value * 20) + 1 };
}
