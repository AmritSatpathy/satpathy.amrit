// Data loading layer. Fetches the exported, genuine artifacts and exposes them
// to the rest of the app. All paths are relative so the showcase works wherever
// it is copied (including public/projects/recommender/).

const DATA = "./data";

/** @typedef {{i:number,id:number,cat:string,dur:string,up:string,pop:number,popn:number,lr:number|null,pp:number|null,xy:number[]}} Item */
/** @typedef {{i:number,id:number,prior:number,hist:number[],nf:number[]}} User */

export class Dataset {
  constructor() {
    this.items = [];
    this.users = [];
    this.itemMeta = null;
    this.userMeta = null;
    this.itemEmb = null; // Float32Array, row-major [count * dim]
    this.userEmb = null; // Float32Array, row-major [count * dim]
    this.dim = 0;
    this.similarity = "cosine";
    this.evaluation = null;
    this.traces = null;
    this.idToItem = new Map();
    this.loadError = null;
  }

  async load() {
    const [itemsJson, usersJson] = await Promise.all([
      fetchJson(`${DATA}/items.json`),
      fetchJson(`${DATA}/users.json`),
    ]);
    this.itemMeta = itemsJson;
    this.userMeta = usersJson;
    this.items = itemsJson.items;
    this.users = usersJson.users;
    this.dim = itemsJson.dim;
    this.similarity = itemsJson.similarity;
    for (const it of this.items) this.idToItem.set(it.id, it);

    const [itemBuf, userBuf] = await Promise.all([
      fetchBin(`${DATA}/${itemsJson.embedding_file}`),
      fetchBin(`${DATA}/${usersJson.embedding_file}`),
    ]);
    this.itemEmb = new Float32Array(itemBuf);
    this.userEmb = new Float32Array(userBuf);

    // Sanity checks: the binary payloads must match the declared shapes.
    const expItems = this.items.length * this.dim;
    const expUsers = this.users.length * usersJson.dim;
    if (this.itemEmb.length !== expItems) {
      throw new Error(
        `item embedding size ${this.itemEmb.length} != ${expItems}`,
      );
    }
    if (this.userEmb.length !== expUsers) {
      throw new Error(
        `user embedding size ${this.userEmb.length} != ${expUsers}`,
      );
    }

    // Evaluation + traces are optional; the dashboard degrades gracefully.
    this.evaluation = await fetchJson(`${DATA}/evaluation.json`).catch(() => null);
    this.traces = await fetchJson(`${DATA}/traces.json`).catch(() => null);
    return this;
  }

  /** Row-major view of item i's embedding. */
  itemVector(i) {
    return this.itemEmb.subarray(i * this.dim, i * this.dim + this.dim);
  }

  /** Row-major view of user u's query embedding. */
  userVector(u) {
    return this.userEmb.subarray(u * this.dim, u * this.dim + this.dim);
  }
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch ${url} -> ${res.status}`);
  return res.json();
}

async function fetchBin(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch ${url} -> ${res.status}`);
  return res.arrayBuffer();
}
