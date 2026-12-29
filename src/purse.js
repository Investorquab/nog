// What Nog may spend on models, all together. Every answer says what it cost, and that is written down here.
// When a pocket is empty he stops asking models and carries on with what he can do without them.
const PART = { groups: 0.25, visitors: 0.35, judges: 0.22 }; // of the whole purse, at most. What is left is for his own family.

export class Purse {
  /** `judges` is whether some of it is put aside for them. Then nobody else can spend that part. */
  constructor(store, limit, judges = false) { this.s = store; this.limit = limit; this.aside = judges ? limit * PART.judges : 0; }
  spent(pocket) { return this.s.get(`spent:${pocket}`) ?? 0; }
  get total() { return this.s.all("select v from kv where k like 'spent:%'").reduce((n, r) => n + Number(r.v), 0); }
  can(pocket) {
    if (!this.limit) return true;
    const kept = pocket === 'judges' ? 0 : Math.max(0, this.aside - this.spent('judges'));
    return this.total + kept < this.limit && this.spent(pocket) < this.limit * (PART[pocket] ?? 1);
  }
  pay(pocket, cost) { if (cost > 0) this.s.set(`spent:${pocket}`, this.spent(pocket) + cost); }
}
