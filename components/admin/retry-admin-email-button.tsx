"use client";

import { useState, useTransition } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { retryAdminEmailNotificationAction } from "@/app/admin/email-notifications/actions";

export function RetryAdminEmailButton({ notificationId }: { notificationId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <Button
        type="button"
        aria-busy={isPending}
        variant="outline"
        size="sm"
        isLoading={isPending}
        onClick={() => startTransition(async () => {
          setError(null);
          setSuccess(null);
          const result = await retryAdminEmailNotificationAction(notificationId);
          if (!result.success) setError(result.error);
          else setSuccess("Email notification sent successfully.");
        })}
      >
        Retry email
      </Button>
      {error ? <Alert variant="danger" className="max-w-xs text-xs">{error}</Alert> : null}
      {success ? <Alert variant="success" className="max-w-xs text-xs" role="status">{success}</Alert> : null}
    </div>
  );
}