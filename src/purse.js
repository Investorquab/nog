// What Nog may spend on models, all together. Every answer says what it cost, and that is written down here.
// When a pocket is empty he stops asking models and carries on with what he can do without them.
const PART = { groups: 0.35, visitors: 0.45 }; // of the whole purse, at most. What is left is for his own family.

export class Purse {
  constructor(store, limit) { this.s = store; this.limit = limit; }
  spent(pocket) { return this.s.get(`spent:${pocket}`) ?? 0; }
  get total() { return this.s.all("select v from kv where k like 'spent:%'").reduce((n, r) => n + Number(r.v), 0); }
  can(pocket) { return !this.limit || (this.total < this.limit && this.spent(pocket) < this.limit * (PART[pocket] ?? 1)); }
  pay(pocket, cost) { if (cost > 0) this.s.set(`spent:${pocket}`, this.spent(pocket) + cost); }
}
