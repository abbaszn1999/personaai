"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/**
 * Buttons for the admin panel's actions on stores' Google search projects (`/api/admin/acs`). Every action
 * is confirmed first, and its answer is shown under the buttons.
 */

export interface AcsActionButton {
  label: string;
  action: string;
  confirm: string;
  projectId?: string;
  connectionId?: string;
  /** Asks for a searches-a-minute number before sending. */
  asksForLimit?: boolean;
  variant?: "secondary" | "outline" | "danger";
}

export function AcsActions({ buttons }: { buttons: AcsActionButton[] }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(button: AcsActionButton) {
    let perMinute: number | undefined;
    if (button.asksForLimit) {
      const answer = window.prompt("Searches a minute to ask Google for (300 to 100,000):", "2000");
      if (!answer) return;
      perMinute = Number(answer);
    } else if (!window.confirm(button.confirm)) {
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/acs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: button.action, projectId: button.projectId, connectionId: button.connectionId, perMinute }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      setMessage(res.ok ? (data.message ?? "Done") : (data.error ?? "Request failed"));
      if (res.ok) router.refresh();
    } catch {
      setMessage("Request failed");
    } finally {
      setBusy(false);
    }
  }

  if (buttons.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {buttons.map((button) => (
          <Button
            key={`${button.action}-${button.projectId ?? button.connectionId ?? ""}`}
            size="sm"
            variant={button.variant ?? "secondary"}
            disabled={busy}
            onClick={() => void run(button)}
          >
            {button.label}
          </Button>
        ))}
      </div>
      {message && <p className="text-xs text-[var(--color-text-secondary)]">{message}</p>}
    </div>
  );
}
