/**
 * Safely parses JSON from an LLM response:
 * 1. Direct JSON.parse
 * 2. Fenced code block extraction (```json ... ```)
 * 3. Outermost braces/brackets extraction
 * 4. Typed fallback default
 */
export function safeParseJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw || typeof raw !== 'string') {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return fallback;
  }

  // 1. Direct parse
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed !== null && typeof parsed === 'object') {
      return parsed as T;
    }
  } catch {
    // continue to next strategy
  }

  // 2. Code block extraction
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      const parsed = JSON.parse(fenceMatch[1].trim());
      if (parsed !== null && typeof parsed === 'object') {
        return parsed as T;
      }
    } catch {
      // continue to next strategy
    }
  }

  // 3. Outermost object braces or array brackets
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      if (parsed !== null && typeof parsed === 'object') {
        return parsed as T;
      }
    } catch {
      // continue to fallback
    }
  }

  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    try {
      const parsed = JSON.parse(trimmed.slice(firstBracket, lastBracket + 1));
      if (parsed !== null && typeof parsed === 'object') {
        return parsed as T;
      }
    } catch {
      // continue to fallback
    }
  }

  // 4. Typed default
  return fallback;
}
