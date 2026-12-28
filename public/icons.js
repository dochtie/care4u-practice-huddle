const icons = {
  group:
    "M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M9 3a4 4 0 1 0 .01 8A4 4 0 0 0 9 3M16 4a3.5 3.5 0 0 1 0 6.7M18 14q4 1 4 6",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3h.01",
  shuffle:
    "M3 6h2c7 0 6 12 13 12h3m-4-4 4 4-4 4M3 18h2q3 0 5-4m4-5q2-3 4-3h3m-4-4 4 4-4 4",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
  reset: "M3 5v6h6M3 11a9 9 0 1 1 2 7",
  all: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  mind: "M9 4a3 3 0 0 0-4 3 4 4 0 0 0-1 7 4 4 0 0 0 2 6 3.2 3.2 0 0 0 6-1V5a3 3 0 0 0-5-2m8 1a3 3 0 0 1 4 3 4 4 0 0 1 1 7 4 4 0 0 1-2 6 3.2 3.2 0 0 1-6-1V5a3 3 0 0 1 5-2M5 7q3 0 3 3m11-3q-3 0-3 3M4 14q2-1 3 1m13-1q-2-1-3 1m-5-3q0 4-3 5m3-5q0 4 3 5",
  heart: "M20 13c5-7-2-14-8-8C6-1-1 6 4 13l8 8zM2 12h6l2-4 3 8 2-4h7",
  house: "M3 10l9-8 9 8v10q0 1-1 1h-5v-8H9v8H4q-1 0-1-1z",
  shield: "M12 2q4 3 9 3v5q0 8-9 12Q3 18 3 10V5q5 0 9-3M8 12l3 3 5-6",
  user: "M13 21H3v-2q0-5 6-5h2M9 3a4 4 0 1 0 .01 8A4 4 0 0 0 9 3M18 12l4 2v2q0 3-4 6-4-3-4-6v-2z",
  pill: "M4 12 12 4a5.66 5.66 0 0 1 8 8l-8 8a5.66 5.66 0 0 1-8-8m4-4 8 8",
  chat: "M4 16a9 9 0 1 1 4 4l-6 2zM8 10h8m-8 4h5",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  back: "M20 12H4m7-7-7 7 7 7",
  check: "M4 12l5 5L20 6",
};
export function icon(name, size = 20) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[name] +
    '"/></svg>'
  );
}
