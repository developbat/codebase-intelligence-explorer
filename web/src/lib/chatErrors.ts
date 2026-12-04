/**
 * Provider/network failures that mean the model never received or processed
 * the request. The UI rolls back the optimistic user bubble and keeps the
 * draft in the composer so a retry does not duplicate the conversation.
 */
export function isProviderDeliveryFailure(message?: string | null): boolean {
  return /(?:provider returned error|\b429\b|rate limit|too many requests|quota|insufficient|credit|unauthorized|\b401\b|\b403\b|invalid api key|no such model|model_not_found|model .* not found|fetch failed|network|econnreset|etimedout|timed out|\b502\b|\b503\b|\b504\b|overloaded|temporarily unavailable|service unavailable|connection reset)/i.test(
    message ?? "",
  );
}
