import { Navigate, Route, Routes } from "react-router-dom";
import { AdminShell } from "./components/AdminShell";
import { AdminProvider, useAdmin } from "./context/AdminContext";
import type { AdminSection } from "./types/admin";
import { AuthView } from "./views/AuthView";
import { BuyersView } from "./views/BuyersView";
import { CatalogReviewsView } from "./views/CatalogReviewsView";
import { DisputesView } from "./views/DisputesView";
import { FinanceView } from "./views/FinanceView";
import { MartsAiView } from "./views/MartsAiView";
import { MerchantsView } from "./views/MerchantsView";
import { OrdersView } from "./views/OrdersView";
import { OverviewView } from "./views/OverviewView";
import { TeamAuditView } from "./views/TeamAuditView";

function Guarded({
  section,
  fallback,
  element,
}: {
  section: AdminSection;
  fallback: AdminSection;
  element: React.ReactNode;
}) {
  const { allowedSections } = useAdmin();
  if (!allowedSections.includes(section)) {
    return <Navigate to={`/${fallback}`} replace />;
  }
  return <>{element}</>;
}

function AuthenticatedWorkspace() {
  const { currentAdmin, allowedSections, initializing } = useAdmin();

  if (initializing)
    return (
      <p role="status" className="p-8">
        Verifying staff session…
      </p>
    );
  if (!currentAdmin) {
    return <AuthView />;
  }

  if (!allowedSections.length)
    return (
      <AdminShell>
        <p>No admin sections are assigned to your account.</p>
      </AdminShell>
    );
  const fallback = allowedSections[0];

  return (
    <AdminShell>
      <Routes>
        <Route path="/" element={<Navigate to={`/${fallback}`} replace />} />
        <Route
          path="/overview"
          element={
            <Guarded
              section="overview"
              fallback={fallback}
              element={<OverviewView />}
            />
          }
        />
        <Route
          path="/buyers/*"
          element={
            <Guarded
              section="buyers"
              fallback={fallback}
              element={<BuyersView />}
            />
          }
        />
        <Route
          path="/merchants/*"
          element={
            <Guarded
              section="merchants"
              fallback={fallback}
              element={<MerchantsView />}
            />
          }
        />
        <Route
          path="/orders/*"
          element={
            <Guarded
              section="orders"
              fallback={fallback}
              element={<OrdersView />}
            />
          }
        />
        <Route
          path="/disputes/*"
          element={
            <Guarded
              section="disputes"
              fallback={fallback}
              element={<DisputesView />}
            />
          }
        />
        <Route
          path="/finance/*"
          element={
            <Guarded
              section="finance"
              fallback={fallback}
              element={<FinanceView />}
            />
          }
        />
        <Route
          path="/catalog/*"
          element={
            <Guarded
              section="catalog"
              fallback={fallback}
              element={<CatalogReviewsView />}
            />
          }
        />
        <Route
          path="/marts/*"
          element={
            <Guarded
              section="marts"
              fallback={fallback}
              element={<MartsAiView />}
            />
          }
        />
        <Route
          path="/team/*"
          element={
            <Guarded
              section="team"
              fallback={fallback}
              element={<TeamAuditView />}
            />
          }
        />
        <Route path="*" element={<Navigate to={`/${fallback}`} replace />} />
      </Routes>
    </AdminShell>
  );
}

export function App() {
  return (
    <AdminProvider>
      <AuthenticatedWorkspace />
    </AdminProvider>
  );
}

export default App;
