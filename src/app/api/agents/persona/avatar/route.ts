import { NextRequest } from "next/server";
import { getCurrentUser } from "@/modules/auth/lib/get-user";
import { consumeImageGeneration } from "@/lib/db/image-generations";
import { canGenerateImage, getAccountBillingContext } from "@/lib/billing/account";
import { estimateAvatarCostNanosFor, estimateAvatarUnits } from "@/lib/billing/pricing";
import { parseAvatarBodyMeasurements } from "@/lib/try-on/avatar-body";
import { generateAvatarVariationsStream, DEFAULT_AVATAR_VARIATION_COUNT } from "@/lib/try-on/image-generation";
import { getWorkspacesByOwner } from "@/lib/db/workspaces";
import { isImageEngine, resolveImageEngine } from "@/modules/workspaces/image-engines";

export const maxDuration = 300;

function sseLine(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

/**
 * Streams each avatar variation as SSE the moment it finishes generating, instead of one
 * blocking JSON response after the whole (parallel) batch completes — see the embed
 * counterpart (`/api/embed/persona/avatar`) and generateAvatarVariationsStream for why.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const [billing, [workspace]] = await Promise.all([getAccountBillingContext(user.id), getWorkspacesByOwner(user.id)]);
  // The merchant's own preview renders like their shoppers' avatars: on the saved backdrops, with the
  // saved engine. The Branding page may name an engine it has not saved yet, so its live preview
  // matches what is on screen; any other value is ignored.
  const engine = isImageEngine(body.imageEngine) ? body.imageEngine : resolveImageEngine(workspace?.branding.imageEngine);
  const backdrops = workspace?.branding.avatarBackdrops ?? null;

  // Only a gate: what is charged afterwards is each render's real cost, not this estimate.
  if (!billing || !canGenerateImage(billing, estimateAvatarCostNanosFor(engine))) {
    return Response.json({ error: "Your monthly image allowance and purchased credits are exhausted" }, { status: 402 });
  }

  const { photoBase64, photoMimeType, count } = body;

  if (typeof photoBase64 !== "string" || !photoBase64) {
    return Response.json({ error: "A face photo is required" }, { status: 400 });
  }
  if (typeof photoMimeType !== "string" || !photoMimeType) {
    return Response.json({ error: "Missing photo mime type" }, { status: 400 });
  }
  const measured = parseAvatarBodyMeasurements(body);
  if ("error" in measured) {
    return Response.json({ error: measured.error }, { status: 400 });
  }

  // Only request as many variations as the account can actually pay for. Callers may ask
  // for fewer (e.g. a single-image regenerate) but never more than the default batch size.
  const includedRemaining = Math.max(billing.tier.monthlyGarmentUnits - billing.imagesUsedThisCycle, 0);
  // An avatar settles at several units, so count how many whole avatars the balance covers. The gate
  // above already passed, so at least one is always allowed.
  const availableGenerations = Math.max(
    1,
    Math.floor((includedRemaining + billing.user.credits) / estimateAvatarUnits(engine))
  );
  const requestedCount = Math.min(
    typeof count === "number" && count > 0 ? count : DEFAULT_AVATAR_VARIATION_COUNT,
    DEFAULT_AVATAR_VARIATION_COUNT,
    availableGenerations
  );

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;

      const safeEnqueue = (chunk: Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(chunk);
        } catch {
          closed = true;
        }
      };

      const safeClose = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // Already closed by the runtime / cancel().
        }
      };

      const onAbort = () => {
        closed = true;
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      };
      req.signal.addEventListener("abort", onAbort, { once: true });

      let creditsRemaining = billing.user.credits;
      let successCount = 0;

      try {
        for await (const event of generateAvatarVariationsStream(
          { photoBase64, photoMimeType, ...measured.measurements, backdrops, engine },
          requestedCount
        )) {
          // All renders are already in flight and Google bills each one, so keep recording finished
          // renders after the shopper leaves; only the sending is skipped (safeEnqueue).
          if (event.type === "variation") {
            const consumed = await consumeImageGeneration(
              user.id,
              "avatar",
              billing.cycleStartIso,
              billing.tier.monthlyGarmentUnits,
              event.costNanos,
              { sessionId: user.id, source: "preview" }
            );
            if (consumed !== null) {
              creditsRemaining = consumed;
              successCount += 1;
              safeEnqueue(encoder.encode(sseLine({ type: "variation", variation: event.variation, creditsRemaining })));
            } else break; // Race-condition guard — ran out mid-batch.
          } else {
            safeEnqueue(encoder.encode(sseLine({ type: "variation_error", label: event.label, message: event.message })));
          }
        }

        if (successCount === 0 && !closed && !req.signal.aborted) {
          safeEnqueue(
            encoder.encode(sseLine({ type: "error", message: "Failed to generate any avatar variations. Please try again." }))
          );
        }
      } catch (err) {
        if (!closed && !req.signal.aborted) {
          console.error("[agents/persona/avatar POST]", err);
          safeEnqueue(encoder.encode(sseLine({ type: "error", message: "Avatar generation hit an unexpected error." })));
        }
      } finally {
        req.signal.removeEventListener("abort", onAbort);
        safeEnqueue(encoder.encode(sseLine({ type: "done", successCount, creditsRemaining })));
        safeClose();
      }

    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
