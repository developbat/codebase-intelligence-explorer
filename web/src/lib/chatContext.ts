export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Keep the recent turns verbatim and compress older turns into a short,
 * extractive context block. This preserves decisions and requests without
 * sending the whole transcript to the model.
 */
export function compactConversationHistory(
  messages: ChatHistoryMessage[],
  keep = 8,
  maxSummaryChars = 2_400,
): ChatHistoryMessage[] {
  const clean = messages
    .filter((message) => message.content.trim().length > 0)
    .map((message) => ({ ...message, content: message.content.trim() }));
  if (clean.length <= keep) return clean;

  const older = clean.slice(0, -keep);
  const recent = clean.slice(-keep);
  const summaryParts: string[] = [];
  let length = 0;
  for (const message of older) {
    const normalized = message.content.replace(/\s+/g, " ").slice(0, 360);
    const line = `${message.role === "user" ? "User" : "Assistant"}: ${normalized}`;
    if (length + line.length > maxSummaryChars) break;
    summaryParts.push(line);
    length += line.length;
  }
  if (summaryParts.length === 0) return recent;
  return [
    {
      role: "user",
      content: `Context from earlier conversation (compressed, keep these decisions):\n${summaryParts.join("\n")}`,
    },
    ...recent,
  ];
}
