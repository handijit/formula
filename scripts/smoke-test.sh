#!/bin/sh
# The gate measures the source; this measures the tarball a consumer installs. It packs the built
# package, installs the tarball into an empty project with its three peers from the registry, and
# loads it by its published name as an ES module and as CommonJS, then compiles and evaluates a
# condition, a dated formula and a formula set through each. Run it after `npm run build`.
# Network access is needed for the peers.
set -e

ROOT="$(pwd)"
TARBALL="$ROOT/$(npm pack --silent | tail -n 1)"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"; rm -f "$TARBALL"' EXIT
cd "$WORK"
npm init -y >/dev/null
npm install --ignore-scripts --no-audit --no-fund --loglevel=error \
  "$TARBALL" "@handijitcom/date@^1.0.0" "@handijitcom/decimal@^1.0.0" "@handijitcom/tr@^1.1.0"

cat > esm.mjs <<'JS'
import { compileFormula, evaluateFormula } from "@handijitcom/formula";

const condition = compileFormula('tutar >= 1000 ve tür içinde ["fatura"; "irsaliye"]', {
  variables: { tutar: { type: "number", scale: 2, nullable: true }, tür: { type: "text" } },
  result: { type: "boolean" },
});
if (!condition.ok) throw new Error("ESM: the condition did not compile");
const value = evaluateFormula(condition.formula, { tutar: 150000, tür: "FATURA" });
if (!value.ok || value.value !== true) throw new Error("ESM: the condition is broken");

const dated = compileFormula("GÜNFARKI(BUGÜN(); AYSONU(BUGÜN()))", { result: { type: "number", scale: 0 } });
if (!dated.ok) throw new Error("ESM: the dated formula did not compile");
const days = evaluateFormula(dated.formula, {}, { today: "2024-02-10" });
if (!days.ok || days.value !== 19) throw new Error("ESM: the calendar is broken");
console.log("@handijitcom/formula: ESM OK");
JS

cat > cjs.cjs <<'JS'
const { compileFormulaSet, evaluateFormulaSet, FORMULA_LIMITS } = require("@handijitcom/formula");

const money = { type: "number", scale: 2 };
const set = compileFormulaSet(
  {
    toplam: { source: "ara_toplam + kdv", result: money },
    kdv: { source: "ara_toplam * %20", result: money },
    ara_toplam: { source: "YUVARLA(miktar * fiyat; 2)", result: money },
  },
  { variables: { miktar: { type: "number", scale: 4 }, fiyat: { type: "number", scale: 4 } } }
);
if (!set.ok) throw new Error("CJS: the set did not compile");
const result = evaluateFormulaSet(set.set, { miktar: 25000, fiyat: 123456 });
if (!result.ok || result.values.toplam !== 3703 || FORMULA_LIMITS.depth !== 100) {
  throw new Error("CJS: the formula set is broken");
}
console.log("@handijitcom/formula: CJS OK");
JS

node esm.mjs
node cjs.cjs
