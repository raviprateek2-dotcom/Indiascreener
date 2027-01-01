/** Keep provider failure categories sanitized; HTTP denial is not proof of expiration. */
export function configuredIndianApiKey(): string | null {
  const key =
    process.env.INDIAN_API_KEY?.trim() ||
    process.env.INDIANAPI_KEY?.trim() ||
    "";
  return key && key !== "[SENSITIVE]" ? key : null;
}

export class IndianApiAccessError extends Error {
  readonly reason: string;
  readonly status: number | null;
  constructor(
    endpoint: "stock" | "credit ratings" | "ipo" | "commodities",
    status: number | null,
  ) {
    const reason =
      status === null
        ? "CREDENTIALS_MISSING"
        : status === 401
          ? "AUTHENTICATION_REJECTED"
          : status === 402
            ? "PAYMENT_REQUIRED"
            : status === 403
              ? "ACCESS_FORBIDDEN"
              : status === 429
                ? "RATE_OR_QUOTA_LIMITED"
                : "PROVIDER_HTTP_FAILURE";
    super(
      status === null
        ? "IndianAPI credentials are unavailable"
        : "IndianAPI " + endpoint + " HTTP " + status + " (" + reason + ")",
    );
    this.name = "IndianApiAccessError";
    this.reason = reason;
    this.status = status;
  }
}

export function indianApiFailureReason(error: unknown): string {
  if (error instanceof IndianApiAccessError) {
    return error.status === null
      ? error.reason
      : error.reason + "_HTTP_" + error.status;
  }
  return error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
    ? "NETWORK_DEADLINE"
    : "FETCH_PARSE_OR_PUBLISH_FAILURE";
}

/** Repeating issuer requests after account access or quota denial is wasteful.
 * This stops this batch, not the separate NSE/BSE or other providers.
 * HTTP 403 can also indicate plan scope or egress restrictions, not expiry.
 */
export function stopIndianApiBatch(error: unknown): boolean {
  return (
    error instanceof IndianApiAccessError &&
    (error.status === null || [401, 402, 403, 429].includes(error.status))
  );
}
