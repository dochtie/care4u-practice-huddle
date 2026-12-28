export const levels = ["Best Practice", "Proceed with Caution", "High Risk"];
export const confidence = [
  "I would need advice",
  "Unsure",
  "Fairly confident",
  "Very confident",
];
export const barriers = [
  "Yes, I could follow this guidance",
  "I need more training",
  "I cannot find the policy",
  "I am unsure who to contact",
  "Equipment is unavailable",
  "Procedures are unclear",
];
export const day = (when = new Date()) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/London" }).format(when);
export const shift = (date, n) =>
  new Date(Date.parse(date + "T12:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
export const rate = (n, total) =>
  total ? Math.round((n * 100) / total) + "%" : "—";
export function measures(rows) {
  const best = rows.filter((a) => a.answer === 0).length;
  const risk = rows.filter((a) => a.answer === 2);
  return {
    n: rows.length,
    best,
    risk: risk.length,
    priority: risk.filter((a) => a.confidence === 3).length,
    score: rate(best, rows.length),
    danger: rate(risk.length, rows.length),
  };
}
