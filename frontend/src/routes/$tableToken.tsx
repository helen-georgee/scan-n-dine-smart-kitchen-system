import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/$tableToken")({
  component: TableTokenRedirect,
});

function TableTokenRedirect() {
  const { tableToken } = Route.useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (tableToken) {
      sessionStorage.setItem("scanndine_current_token", tableToken);
      navigate({
        to: "/",
        search: { token: tableToken } as any,
        replace: true,
      });
    }
  }, [tableToken, navigate]);

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-300">
      <p className="text-sm">Connecting to table...</p>
    </div>
  );
}
