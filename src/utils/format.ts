import type { AdminSection, StaffRoleTemplate } from '../types/admin';

export function formatNgn(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

export function formatNow(): string {
  return new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ROLE_ALLOWED_SECTIONS: Record<StaffRoleTemplate, AdminSection[]> = {
  'Super Admin': ['overview', 'buyers', 'merchants', 'orders', 'disputes', 'finance', 'catalog', 'marts', 'team'],
  'Operations Lead': ['overview', 'buyers', 'merchants', 'orders', 'disputes', 'catalog', 'team'],
  'Support Agent': ['overview', 'buyers', 'orders', 'disputes'],
  'Trust & Safety': ['overview', 'buyers', 'merchants', 'catalog'],
  'Finance Specialist': ['overview', 'merchants', 'orders', 'finance', 'team'],
  'Read-Only Auditor': ['overview', 'buyers', 'merchants', 'orders', 'disputes', 'finance', 'catalog', 'marts', 'team'],
};

export const ROLE_DESCRIPTIONS: Record<
  StaffRoleTemplate,
  { summary: string; permissions: string[] }
> = {
  'Super Admin': {
    summary: 'Full access to every page, plus inviting admins, assigning roles, and revoking access.',
    permissions: [
      'Overview',
      'Buyers (Users)',
      'Merchants & Stores',
      'Orders & Deliveries',
      'Disputes & Returns',
      'Finance & Payouts',
      'Products & Reviews',
      'Marts AI Assistant',
      'Team & Activity Log',
    ],
  },
  'Operations Lead': {
    summary: 'Manages buyers, merchants, stores, orders, disputes, catalog, and marketplace notices.',
    permissions: [
      'Overview',
      'Buyers (Users)',
      'Merchants & Stores',
      'Orders & Deliveries',
      'Disputes & Returns',
      'Products & Reviews',
      'Activity Log & Announcements',
    ],
  },
  'Support Agent': {
    summary: 'Handles customer accounts, orders, and buyer–merchant disputes.',
    permissions: ['Overview', 'Buyers (Users)', 'Orders & Deliveries', 'Disputes & Returns'],
  },
  'Trust & Safety': {
    summary: 'Moderates reported reviews, takes down prohibited products, and governs bad actors.',
    permissions: ['Overview', 'Buyers (Users)', 'Merchants & Stores', 'Products & Reviews'],
  },
  'Finance Specialist': {
    summary: 'Monitors Payluk escrow, seller payouts, refunds, wallets, and store credits.',
    permissions: ['Overview', 'Merchants & Stores', 'Orders & Deliveries', 'Finance & Payouts', 'Activity Log'],
  },
  'Read-Only Auditor': {
    summary: 'Can view all dashboards and export activity logs without making any changes.',
    permissions: ['View-Only across all sections', 'Export Activity Log'],
  },
};

export function roleCanWrite(role: StaffRoleTemplate): boolean {
  return role !== 'Read-Only Auditor';
}
