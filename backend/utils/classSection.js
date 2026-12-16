// Normalizes class labels and produces compatible aliases for database queries.
function normalizeClassName(value) {
  const raw = String(value || '').trim();
  const match = raw.match(/^(?:(?:class|grade)\s*)?(9|10|11|12)$/i);
  return match ? `Class ${match[1]}` : raw;
}

function getClassAliases(value) {
  const normalized = normalizeClassName(value);
  const match = normalized.match(/^Class\s+(9|10|11|12)$/i);
  if (!match) return normalized ? [normalized] : [];
  const grade = match[1];
  return [...new Set([`Class ${grade}`, `class ${grade}`, `CLASS ${grade}`, grade, `Grade ${grade}`, `grade ${grade}`, `GRADE ${grade}`])];
}

module.exports = { normalizeClassName, getClassAliases };
