// Port of kv_router.workloads.generator structure. Produces immutable,
// policy-independent synthetic traces: seeded arrivals (uniform/poisson/bursty),
// weighted request classes, a shared system prefix, a Zipf popular-prefix
// catalogue with an optional popularity shift, and open-loop conversation
// continuations.
//
// FAITHFULNESS: Python seeds a Mersenne-Twister (random.Random). The browser
// cannot reproduce MT19937 bit-for-bit without a large port, so the showcase
// uses its own seedable PRNG (mulberry32 + a Box-Muller/Knuth exponential).
// Consequently a given seed produces DIFFERENT token draws than the Python CLI.
// The *engine, routing, cache and metrics* are exact ports and are validated
// against Python fixtures (see fixtures/ and tools/). Only trace generation is
// re-implemented, which is disclosed in the UI and README.

const US_PER_SECOND = 1_000_000;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Rng {
  constructor(seed) {
    this._next = mulberry32(seed);
  }
  random() {
    return this._next();
  }
  randint(lo, hi) {
    // inclusive both ends, like Python random.randint
    return lo + Math.floor(this.random() * (hi - lo + 1));
  }
  expovariate(lambda) {
    let u = this.random();
    if (u <= 0) u = Number.MIN_VALUE;
    return -Math.log(u) / lambda;
  }
  // weighted choice by cumulative weights
  choiceCum(items, cumWeights) {
    const total = cumWeights[cumWeights.length - 1];
    const x = this.random() * total;
    for (let i = 0; i < cumWeights.length; i++) {
      if (x < cumWeights[i]) return items[i];
    }
    return items[items.length - 1];
  }
  choice(items) {
    return items[Math.floor(this.random() * items.length)];
  }
}

function* poissonSlots(start, end, rateRps, rng) {
  if (rateRps === 0) return;
  let timeUs = start;
  for (;;) {
    timeUs += rng.expovariate(rateRps) * US_PER_SECOND;
    if (timeUs >= end) return;
    yield Math.floor(timeUs);
  }
}

function* arrivals(config, rng) {
  const duration = config.durationUs;
  const rate = config.arrivalRateRps;
  if (config.arrivalPattern === "uniform") {
    for (let index = 0; ; index++) {
      const ts = (index * US_PER_SECOND) / rate;
      if (ts >= duration) return;
      yield Math.floor(ts);
    }
  } else if (config.arrivalPattern === "poisson") {
    yield* poissonSlots(0, duration, rate, rng);
  } else {
    let index = 0;
    for (let start = 0; start < duration; start += config.burstPhaseUs, index++) {
      const end = Math.min(duration, start + config.burstPhaseUs);
      const multiplier = index % 2 === 0 ? 1 + config.burstiness : 1 - config.burstiness;
      yield* poissonSlots(start, end, rate * multiplier, rng);
    }
  }
}

function cumulative(xs) {
  const out = [];
  let acc = 0;
  for (const x of xs) {
    acc += x;
    out.push(acc);
  }
  return out;
}

// Returns { durationUs, seed, entries:[{request, className, conversationId, turn}] }
export function generateTrace(config, seed) {
  const seeds = new Rng(seed >>> 0);
  const arrivalRng = new Rng((seeds.random() * 2 ** 32) >>> 0);
  const contentRng = new Rng((seeds.random() * 2 ** 32) >>> 0);

  let tokenId = 1;
  const takeTokens = (n) => {
    const out = [];
    for (let i = 0; i < n; i++) out.push(tokenId++);
    return out;
  };

  const systemPrompt = takeTokens(config.systemPromptTokens);
  const catalog = [];
  for (let i = 0; i < config.prefixCatalogSize; i++) {
    catalog.push(takeTokens(config.popularPrefixTokens));
  }
  const ranks = [];
  for (let i = 0; i < config.prefixCatalogSize; i++) ranks.push(i);
  const prefixWeights = cumulative(ranks.map((r) => Math.pow(r + 1, -config.zipfAlpha)));
  const classWeights = cumulative(config.classes.map((c) => c.weight));

  const conversations = [];
  const entries = [];
  let index = 0;
  for (const arrivalUs of arrivals(config, arrivalRng)) {
    const requestClass = contentRng.choiceCum(config.classes, classWeights);
    const promptLength = contentRng.randint(requestClass.promptTokens[0], requestClass.promptTokens[1]);
    const outputLength = contentRng.randint(requestClass.outputTokens[0], requestClass.outputTokens[1]);

    let conversationId = index;
    let turn = 1;
    let prefix = systemPrompt;
    if (conversations.length && contentRng.random() < config.continuationProbability) {
      const compatible = [];
      for (let i = 0; i < conversations.length; i++) {
        if (conversations[i].history.length < promptLength) compatible.push(i);
      }
      if (compatible.length) {
        const pick = contentRng.choice(compatible);
        const previous = conversations.splice(pick, 1)[0];
        conversationId = previous.conversationId;
        turn = previous.turn + 1;
        prefix = previous.history;
      }
    }

    if (turn === 1 && contentRng.random() < config.reuseProbability) {
      let rank = contentRng.choiceCum(ranks, prefixWeights);
      if (config.shiftAtUs !== null && config.shiftAtUs !== undefined && arrivalUs >= config.shiftAtUs) {
        rank = (rank + Math.floor(catalog.length / 2)) % catalog.length;
      }
      prefix = prefix.concat(catalog[rank]);
    }

    const prompt = prefix.concat(takeTokens(promptLength - prefix.length));
    const request = {
      requestId: `request-${index}`,
      arrivalUs,
      promptTokens: prompt,
      outputTokenCount: outputLength,
      outputTokenHint: requestClass.outputTokenHint,
      slo: requestClass.slo ? { ...requestClass.slo, className: requestClass.name } : null,
      cacheNamespace: {},
    };
    entries.push({ request, className: requestClass.name, conversationId, turn });

    if (config.continuationProbability) {
      const history = prompt.concat(takeTokens(outputLength));
      conversations.push({ conversationId, turn, history });
      if (conversations.length > config.conversationPoolSize) conversations.shift();
    }
    index += 1;
  }

  return { durationUs: config.durationUs, seed, entries };
}

export const DEFAULT_WORKLOAD = {
  durationUs: 160000,
  arrivalRateRps: 750,
  arrivalPattern: "uniform",
  burstPhaseUs: 10000,
  burstiness: 0.8,
  systemPromptTokens: 16,
  popularPrefixTokens: 24,
  prefixCatalogSize: 32,
  zipfAlpha: 1.2,
  reuseProbability: 0.7,
  continuationProbability: 0.25,
  conversationPoolSize: 16,
  shiftAtUs: null,
  classes: [
    {
      name: "interactive",
      weight: 0.6,
      promptTokens: [48, 96],
      outputTokens: [1, 10],
      outputTokenHint: 6,
      slo: { ttftUs: 1800, tpotUs: 180, endToEndUs: 4200 },
    },
    {
      name: "batch",
      weight: 0.4,
      promptTokens: [80, 160],
      outputTokens: [8, 24],
      outputTokenHint: 16,
      slo: { ttftUs: 4500, tpotUs: 320, endToEndUs: 12000 },
    },
  ],
};
