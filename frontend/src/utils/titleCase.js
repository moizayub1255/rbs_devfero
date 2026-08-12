export default function titleCase(s) {
  if (s === null || s === undefined) return "";
  const str = String(s).replace(/_/g, " ");
  return str
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(" ");
}
