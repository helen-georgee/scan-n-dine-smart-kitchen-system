import { useNavigate } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { useStore } from "@/lib/store";

export function TableSessionGuard({ children }: { children: ReactNode }) {
  const { token, tableValid, sessionToken, orderId } = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) {
      navigate({ to: "/", replace: true });
      return;
    }
    if (tableValid === false) {
      navigate({ to: "/", search: { token } as any, replace: true });
      return;
    }
    if (tableValid === true && (!sessionToken || !orderId)) {
      navigate({ to: "/", search: { token } as any, replace: true });
    }
  }, [token, tableValid, sessionToken, orderId, navigate]);

  if (!token || tableValid === null || tableValid === false || !sessionToken || !orderId) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-ink-2">Verifying your table session...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
