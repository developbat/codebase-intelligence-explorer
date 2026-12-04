export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Keep the recent turns verbatim and compress older turns into a short,
 * extractive context block. This preserves decisions and requests without
 * sending the whole transcript to the model.
 */
function normalize(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sentences(text: string): string[] {
  return normalize(text)
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 12);
}

/**
 * Keep the recent turns verbatim and turn older turns into a structured
 * extractive memory: requests, decisions/outcomes and open items.
 */
export function compactConversationHistory(
  messages: ChatHistoryMessage[],
  keep = 8,
  maxSummaryChars = 3_000,
): ChatHistoryMessage[] {
  const clean = messages
    .filter((message) => message.content.trim().length > 0)
    .map((message) => ({ ...message, content: message.content.trim() }));
  if (clean.length <= keep) return clean;

  const older = clean.slice(0, -keep);
  const recent = clean.slice(-keep);
  const requests = older
    .filter((message) => message.role === "user")
    .slice(-8)
    .map((message) => normalize(message.content).slice(0, 360));
  const assistantLines = older
    .filter((message) => message.role === "assistant")
    .flatMap((message) => sentences(message.content));
  const decisionPattern =
    /\b(added|created|implemented|fixed|changed|updated|verified|confirmed|decided|replaced|removed|migrated|added support)\b|(?:eklendi|oluşturuldu|düzeltildi|değiştirildi|doğrulandı|karar verildi|kaldırıldı)/i;
  const openPattern =
    /\b(remaining|todo|next|blocked|pending|not done|follow-up|needs?|unresolved|open issue)\b|(?:kalan|sonraki|engellendi|bekliyor|yapılmadı|eksik|açık konu)/i;
  const decisions = [...new Set(assistantLines.filter((line) => decisionPattern.test(line)))].slice(-8);
  const open = [...new Set(assistantLines.filter((line) => openPattern.test(line)))].slice(-5);
  const summaryParts: string[] = [];
  let length = 0;
  const push = (line: string) => {
    if (length + line.length > maxSummaryChars) return;
    summaryParts.push(line);
    length += line.length;
  };
  if (requests.length > 0) {
    push("User requests:");
    for (const request of requests) push(`- ${request}`);
  }
  if (decisions.length > 0) {
    push("Decisions and outcomes:");
    for (const decision of decisions) push(`- ${decision.slice(0, 300)}`);
  }
  if (open.length > 0) {
    push("Open or remaining items:");
    for (const item of open) push(`- ${item.slice(0, 300)}`);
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
