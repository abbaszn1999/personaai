import { Resend } from "resend";
import { claimScheduledJob } from "@/lib/db/scheduled-jobs";

/**
 * Emails the admin (`ADMIN_EMAIL`) about something in the store projects only a person can fix: a Google
 * limit reached, the stock of ready projects gone, a store nearing its search limit, a project that kept
 * failing. Each alert is sent at most once a day for the same subject, so a limit that stays reached does
 * not fill the inbox. Never throws: an alert that cannot be sent is logged.
 */
export type AcsAlertKind = "billing-projects" | "organization-projects" | "stock-empty" | "search-limit" | "project-failed";

const ALERT_EVERY_SECONDS = 24 * 60 * 60;

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function sendAcsAlert(kind: AcsAlertKind, subject: string, title: string, lines: string[]): Promise<boolean> {
  try {
    const to = process.env.ADMIN_EMAIL;
    const key = process.env.APP_RESEND_API_KEY;
    if (!to || !key) {
      console.warn(`[acs/alerts] ${kind}: ${title} (no ADMIN_EMAIL or RESEND key, not emailed)`);
      return false;
    }
    if (!(await claimScheduledJob(`acs-alert:${kind}:${subject}`, ALERT_EVERY_SECONDS))) return false;

    const { error } = await new Resend(key).emails.send({
      from: process.env.RESEND_FROM_EMAIL ?? "noreply@autommerce.com",
      to,
      subject: `Persona: ${title}`,
      html: `
        <div style="font-family:sans-serif;max-width:560px;margin:0 auto">
          <h2>${escapeHtml(title)}</h2>
          ${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("\n")}
        </div>
      `,
    });
    if (error) {
      console.error("[acs/alerts] could not send", kind, error);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[acs/alerts]", kind, error);
    return false;
  }
}
