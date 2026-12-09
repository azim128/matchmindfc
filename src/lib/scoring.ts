// Scoring rules from the spec. Pure functions so they can be unit-tested and reused in SQL comments.
//  5 = exact score
//  3 = correct winner (or draw) and correct goal difference
//  2 = correct outcome only (win/draw/loss)
//  0 = wrong

export type Outcome = "home" | "draw" | "away";

export function outcome(home: number, away: number): Outcome {
  if (home > away) return "home";
  if (home < away) return "away";
  return "draw";
}

export function scorePrediction(pred: { home: number; away: number }, actual: { home: number; away: number }): number {
  if (pred.home === actual.home && pred.away === actual.away) return 5;
  if (outcome(pred.home, pred.away) !== outcome(actual.home, actual.away)) return 0;
  if (pred.home - pred.away === actual.home - actual.away) return 3;
  return 2;
}

