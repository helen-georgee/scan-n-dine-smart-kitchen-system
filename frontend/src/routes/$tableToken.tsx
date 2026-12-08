import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/$tableToken")({
  component: TableTokenRedirect,
});

function TableTokenRedirect() {
  const { tableToken } = Route.useParams();
  const navigate = useNavigate();
  const { switchTableToken } = useStore();

  useEffect(() => {
    if (tableToken) {
      switchTableToken(tableToken);
      navigate({
        to: "/",
        search: { token: tableToken } as any,
        replace: true,
      });
    }
  }, [tableToken, switchTableToken, navigate]);

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-300">
      <p className="text-sm">Connecting to table...</p>
    </div>
  );
}
