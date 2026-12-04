import { AdminShell } from './components/AdminShell';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { AuthView } from './views/AuthView';
import { BuyersView } from './views/BuyersView';
import { CatalogReviewsView } from './views/CatalogReviewsView';
import { DisputesView } from './views/DisputesView';
import { FinanceView } from './views/FinanceView';
import { MartsAiView } from './views/MartsAiView';
import { MerchantsView } from './views/MerchantsView';
import { OrdersView } from './views/OrdersView';
import { OverviewView } from './views/OverviewView';
import { TeamAuditView } from './views/TeamAuditView';
import { ROLE_ALLOWED_SECTIONS } from './utils/format';

function AuthenticatedWorkspace() {
  const { currentAdmin, activeSection, activeRole } = useAdmin();

  if (!currentAdmin) {
    return <AuthView />;
  }

  const allowed = ROLE_ALLOWED_SECTIONS[activeRole];
  const safeSection = allowed.includes(activeSection) ? activeSection : 'overview';

  let content = <OverviewView />;
  switch (safeSection) {
    case 'buyers':
      content = <BuyersView />;
      break;
    case 'merchants':
      content = <MerchantsView />;
      break;
    case 'orders':
      content = <OrdersView />;
      break;
    case 'disputes':
      content = <DisputesView />;
      break;
    case 'finance':
      content = <FinanceView />;
      break;
    case 'catalog':
      content = <CatalogReviewsView />;
      break;
    case 'marts':
      content = <MartsAiView />;
      break;
    case 'team':
      content = <TeamAuditView />;
      break;
    case 'overview':
    default:
      content = <OverviewView />;
      break;
  }

  return <AdminShell>{content}</AdminShell>;
}

export function App() {
  return (
    <AdminProvider>
      <AuthenticatedWorkspace />
    </AdminProvider>
  );
}

export default App;
