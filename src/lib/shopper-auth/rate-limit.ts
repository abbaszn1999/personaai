import { allowAttempt } from "@/lib/rate-limit/attempts";

const HOUR_MS = 60 * 60 * 1000;

/** So one inbox can't be flooded. */
const PER_EMAIL = { max: 5, windowMs: HOUR_MS };

/** So one client can't go through a merchant's whole customer list. Generous, because a mall's Wi-Fi or
 *  a mobile network puts many shoppers behind one address. */
const PER_ADDRESS = { max: 100, windowMs: HOUR_MS };

/** True when a login code may be emailed. Counts the attempt, so only ask when about to send one.
 *  Always await it: an unawaited call is a promise, which reads as "allowed". */
export function allowLoginCodeRequest(workspaceId: string, email: string, address: string): Promise<boolean> {
  return allowAttempt(
    [`shopper-code-email:${workspaceId}:${email.toLowerCase()}`, PER_EMAIL],
    [`shopper-code-address:${workspaceId}:${address}`, PER_ADDRESS],
  );
}
