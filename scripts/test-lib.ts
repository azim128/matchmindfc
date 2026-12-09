import assert from "node:assert/strict";
import { scorePrediction } from "../src/lib/scoring";
import { normalizePhone } from "../src/lib/phone";
import { toBn, bnKickoff, bnCountdown, weekStart } from "../src/lib/format";

const a = { home: 2, away: 1 };
assert.equal(scorePrediction({ home: 2, away: 1 }, a), 5);
assert.equal(scorePrediction({ home: 3, away: 2 }, a), 3);
assert.equal(scorePrediction({ home: 1, away: 0 }, a), 3); // same winner, same margin (1)
assert.equal(scorePrediction({ home: 3, away: 0 }, a), 2);
assert.equal(scorePrediction({ home: 0, away: 2 }, a), 0);
assert.equal(scorePrediction({ home: 0, away: 0 }, { home: 1, away: 1 }), 3);
assert.equal(scorePrediction({ home: 1, away: 1 }, { home: 1, away: 1 }), 5);

assert.equal(normalizePhone("+8801712345678"), "01712345678");
assert.equal(normalizePhone("8801712345678"), "01712345678");
assert.equal(normalizePhone("01712-345678"), "01712345678");
assert.equal(normalizePhone("০১৭১২৩৪৫৬৭৮"), "01712345678");
assert.equal(normalizePhone("01212345678"), null);
assert.equal(normalizePhone("0171234567"), null);

assert.equal(toBn(2026), "২০২৬");
const now = new Date("2026-12-09T10:00:00Z"); // Wed 16:00 Dhaka
console.log(bnKickoff(new Date("2026-12-09T19:00:00Z"), now)); // Thu 01:00 Dhaka
console.log(bnKickoff(new Date("2026-12-09T14:00:00Z"), now));
console.log(bnKickoff(new Date("2026-12-14T18:30:00Z"), now));
console.log(bnCountdown(2 * 3600_000 + 15 * 60_000));
assert.equal(weekStart(new Date("2026-12-09T10:00:00Z")).toISOString(), "2026-12-04T00:00:00.000Z");
console.log("lib tests passed");
