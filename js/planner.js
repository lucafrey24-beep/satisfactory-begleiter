// Rechenkern des Produktionsplaners: wählt Rezepte so, dass die Ziele erreicht
// werden und möglichst wenig Rohstoffe und Maschinen gebraucht werden.
// recipes: { id: { t: Sekunden, i: {item: Menge}, o: {item: Menge}, m: Maschine, mw } }
const Planner = (() => {
  // Dualer Simplex für: min c·x, A·x >= b, x >= 0 mit c >= 0 (Startbasis ist damit immer zulässig)
  function solve(A, b, c) {
    const m = A.length, n = c.length, EPS = 1e-9;
    const T = A.map((row, i) => {
      const r = new Float64Array(n + m + 1);
      row.forEach((v, j) => { r[j] = -v; });
      r[n + i] = 1; r[n + m] = -b[i];
      return r;
    });
    const z = new Float64Array(n + m + 1); c.forEach((v, j) => { z[j] = v; });
    const basis = T.map((_, i) => n + i);
    for (let it = 0; it < 20000; it++) {
      let p = -1, low = -1e-7;
      for (let i = 0; i < m; i++) if (T[i][n + m] < low) { low = T[i][n + m]; p = i; }
      if (p < 0) {
        const x = new Float64Array(n);
        basis.forEach((v, i) => { if (v < n) x[v] = Math.max(0, T[i][n + m]); });
        return x;
      }
      let q = -1, best = Infinity;
      for (let j = 0; j < n + m; j++) if (T[p][j] < -EPS) {
        const k = z[j] / -T[p][j];
        if (k < best - 1e-12) { best = k; q = j; }
      }
      if (q < 0) return null; // nicht erfüllbar
      const P = T[p], d = P[q];
      for (let j = 0; j <= n + m; j++) P[j] /= d;
      for (const R of [...T, z]) if (R !== P && Math.abs(R[q]) > EPS) {
        const f = R[q];
        for (let j = 0; j <= n + m; j++) R[j] -= f * P[j];
      }
      basis[p] = q;
    }
    return null;
  }

  // targets: {item: pro Minute}, supply: {item: vorhandener Überschuss pro Minute}
  // rawCost: {item: Gewicht}; alles andere ohne Rezept wird als "fehlt" ausgewiesen
  function plan({ recipes, targets, supply = {}, rawCost, machineCost = 1, missingCost = 1e5 }) {
    const maker = {};
    for (const id in recipes) for (const it in recipes[id].o) (maker[it] ||= []).push(id);
    const items = new Set(), used = new Set(), todo = Object.keys(targets);
    while (todo.length) { // nur die Rezepte, die für die Ziele überhaupt in Frage kommen
      const it = todo.pop();
      if (items.has(it)) continue;
      items.add(it);
      for (const id of maker[it] || []) if (!used.has(id)) {
        used.add(id);
        todo.push(...Object.keys(recipes[id].i), ...Object.keys(recipes[id].o));
      }
    }
    const I = [...items], R = [...used], row = new Map(I.map((v, k) => [v, k]));
    const S = I.filter(i => supply[i] > 1e-6);
    const n = R.length + I.length + S.length, A = I.map(() => new Float64Array(n)), c = new Float64Array(n), b = I.map(i => targets[i] || 0);
    R.forEach((id, j) => { // Variable = Anzahl Maschinen bei 100 %
      const r = recipes[id], k = 60 / r.t;
      for (const i in r.o) A[row.get(i)][j] += r.o[i] * k;
      for (const i in r.i) A[row.get(i)][j] -= r.i[i] * k;
      c[j] = machineCost;
    });
    I.forEach((i, k) => { A[k][R.length + k] = 1; c[R.length + k] = rawCost[i] ?? missingCost; });
    S.forEach((i, k) => {
      const j = R.length + I.length + k;
      A[row.get(i)][j] = 1; c[j] = 1e-6;
      const cap = new Float64Array(n); cap[j] = -1; A.push(cap); b.push(-supply[i]);
    });
    const x = solve(A, b, c);
    if (!x) return null;
    const out = { steps: [], raw: {}, missing: {}, reuse: {}, extra: {} }, bal = {};
    R.forEach((id, j) => {
      if (x[j] < 1e-6) return;
      const r = recipes[id], k = 60 / r.t * x[j], s = { id, n: x[j], in: {}, out: {}, m: r.m, mw: r.mw };
      for (const i in r.i) { s.in[i] = r.i[i] * k; bal[i] = (bal[i] || 0) - s.in[i]; }
      for (const i in r.o) { s.out[i] = r.o[i] * k; bal[i] = (bal[i] || 0) + s.out[i]; }
      out.steps.push(s);
    });
    I.forEach((i, k) => { const v = x[R.length + k]; if (v > 1e-6) { (i in rawCost ? out.raw : out.missing)[i] = v; bal[i] = (bal[i] || 0) + v; } });
    S.forEach((i, k) => { const v = x[R.length + I.length + k]; if (v > 1e-6) { out.reuse[i] = v; bal[i] = (bal[i] || 0) + v; } });
    for (const i in bal) { const v = bal[i] - (targets[i] || 0); if (v > 1e-4) out.extra[i] = v; }
    return out;
  }

  // Baureihenfolge: jedes Teil nach seinen Zutaten (Kreisläufe werden an beliebiger Stelle geöffnet)
  function order(steps) {
    const left = [...steps], out = [];
    while (left.length) {
      let k = left.findIndex(s => !left.some(o => o !== s && Object.keys(o.out).some(i => i in s.in)));
      if (k < 0) k = 0;
      out.push(...left.splice(k, 1));
    }
    return out;
  }

  // Ganze Maschinen und Takt, damit genau die nötige Menge herauskommt
  function machines(n, maxClock = 1) {
    const count = Math.max(1, Math.ceil(n / maxClock - 1e-6));
    return { count, clock: n / count };
  }
  const power = (mw, count, clock) => mw * count * clock ** 1.321929;

  return { solve, plan, order, machines, power };
})();
if (typeof module !== 'undefined') module.exports = Planner;
