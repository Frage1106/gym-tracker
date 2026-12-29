/** Reihenfolge zählt: „Trizeps-Kickback“ ist Trizeps, „Beincurls“ sind nicht Bizeps. */
const PATTERNS: [group: string, pattern: RegExp][] = [
  ['Trizeps', /trizeps|tricep|skull|french|pushdown|\bdips?\b/i],
  ['Beinbeuger', /beinbeug|bein-?curl|leg curl|hamstring|rumän|romanian|\brdl\b|nordic/i],
  ['Adduktor', /addu[kc]t/i],
  ['Waden', /waden|calf|calves/i],
  ['Gesäß', /hip ?thrust|glute|gesäß|abdu[kc]t|kickback|beckenheb/i],
  ['Bizeps', /bizeps|bicep|curl/i],
  ['Quadrizeps', /knieb|squat|beinpress|leg ?press|beinstreck|leg extension|ausfallschritt|lunge/i],
  ['Schultern', /schulter|shoulder|seitheb|lateral|overhead|military|face ?pull|reverse|frontheb|front raise|arnold|shrug/i],
  ['Bauch', /crunch|plank|bauch|sit-?up|\babs?\b|beinheb|leg raise|russian/i],
  ['Brust', /bank|bench|brust|chest|butterfly|\bfl(y|ies|ys|yes)\b|fliegende|liegest|push-?up|cable cross/i],
  ['Rücken', /ruder|\brows?\b|klimmz|pull-?up|chin-?up|\blat\b|latz|rücken|\bback\b|kreuzheb|deadlift|pull-?down|überz/i],
]

/** Schlägt zu einem Übungsnamen die Muskelgruppe vor. null = nicht erkannt. */
export function guessMuscle(exercise: string): string | null {
  return PATTERNS.find(([, pattern]) => pattern.test(exercise))?.[0] ?? null
}
