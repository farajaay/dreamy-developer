import assert from "node:assert/strict";
import test from "node:test";
import * as M from "../lib/trips/model.ts";

const dest = M.normaliseDestination({
  id: "x", city: "X", hotel: "H", air: [100, 90], janAir: [50, 60], room: [200, 300], jan: [100, 150],
  food: [10, 20], eventCost: [40, 30], local: [100, 200], visaCost: [5, 10], careCost: 70,
});
const trip = (over = {}) => M.newTrip({
  id: "t", title: "T", kind: "event", keyDate: "2030-06-03", start: "2030-06-01", end: "2030-06-05",
  adults: 2, children: 2, budget: 5000, ...over,
});
const only = (t) => M.tripOptions([dest], t)[0];

test("adds up a family trip and picks the cheaper airport", () => {
  const c = M.totals(only(trip()), trip());
  // DMM 400+200, room 1200, meals 80, event 30, care 70, visa 10, +8%
  assert.equal(c.choice, "DMM");
  assert.equal(Math.round(c.total * 100) / 100, 2149.2);
});

test("confirmations lapse when dates change, and costs stay pinned", () => {
  const t = trip();
  const o = { ...only(t), costCheck: "Confirmed", proof: "ref", quoteDate: "2030-05-01" };
  t.overrides.x = M.toOverride(o, dest, t);
  assert.equal(M.confirmed(only(t), "costCheck", t), true);
  assert.equal(t.overrides.x.hotelRate, 300);
  const moved = { ...t, end: "2030-06-06" };
  assert.equal(M.confirmed(only(moved), "costCheck", moved), false);
});

test("unconfirmed edits store only what changed", () => {
  const t = trip();
  const o = M.toOverride({ ...only(t), hotelRate: 1 }, dest, t);
  assert.deepEqual(Object.keys(o).sort(), ["gateStamp", "hotelRate"]);
});

test("flags a trip that misses its key date", () => {
  const t = trip({ end: "2030-06-03" });
  assert.ok(M.assess(only(t), t).gaps.includes("Trip misses the key date"));
});

test("bad input is coerced, never trusted", () => {
  const t = M.normaliseTrip({ start: "nope", adults: -4, budget: "abc", overrides: { x: { flightD: "-5", evil: 1 } }, checks: 7 });
  assert.equal(t.adults, 1);
  assert.equal(t.budget, 0);
  assert.deepEqual(t.overrides.x, { flightD: 0 });
  assert.ok(t.end > t.start);
  assert.equal(M.safeUrl("javascript:alert(1)"), null);
});

test("imports a version-1 scenario and keeps valid confirmations", () => {
  const t = trip({ legacyId: "a" });
  const old = { start: "2030-07-01", end: "2030-07-04", adults: 2, children: 0, childAges: "", origin: "BAH", budget: 9, checks: [true],
    overrides: { x: { flightB: 11, gateStamp: JSON.stringify(["a", "2030-07-01", "2030-07-04", 2, 0, "", "BAH"]) } } };
  const n = M.applyLegacy(t, old);
  assert.equal(n.overrides.x.gateStamp, M.stamp(n));
  assert.equal(n.overrides.x.flightB, 11);
  assert.equal(n.checks[0].done, true);
});
