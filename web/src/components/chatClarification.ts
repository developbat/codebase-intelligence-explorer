export interface ChatClarificationOption {
  label: string;
  instructionSuffix: string;
}

/**
 * A clarification answer is a continuation of the existing user turn. Reuse the
 * existing user bubble; never append a second copy of the original request.
 */
export function buildClarificationSubmission(
  original: string,
  suffix?: string,
): { instruction: string; appendUser: false; skipClarify: true } {
  const instruction = suffix?.trim()
    ? `${original}\n\n${suffix.trim()}`
    : original;
  return { instruction, appendUser: false, skipClarify: true };
}
