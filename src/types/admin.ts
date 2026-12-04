export type AdminSection =
  | 'overview'
  | 'buyers'
  | 'merchants'
  | 'orders'
  | 'disputes'
  | 'finance'
  | 'catalog'
  | 'marts'
  | 'team';

export type StaffRoleTemplate =
  | 'Super Admin'
  | 'Operations Lead'
  | 'Support Agent'
  | 'Trust & Safety'
  | 'Finance Specialist'
  | 'Read-Only Auditor';

export interface BuyerAccount {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  state: string;
  authProvider: 'Email' | 'Google';
  emailVerified: boolean;
  status: 'Active' | 'Suspended';
  suspensionReason?: string;
  activeSessions: number;
  totalOrders: number;
  totalSpentNgn: number;
  walletBalanceNgn: number;
  walletPendingNgn: number;
  openDisputes: number;
  paymentProfile: 'Verified' | 'Pending' | 'Needs Review';
  joinedAt: string;
  lastActiveAt: string;
  recentOrderCodes: string[];
}

export interface MerchantStore {
  id: string;
  code: string;
  storeName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  ownerStatus: 'Active' | 'Suspended';
  category: string;
  city: string;
  state: string;
  hours: string;
  storeStatus: 'Active' | 'Inactive' | 'Suspended';
  suspensionReason?: string;
  acceptingOrders: boolean;
  presence: 'Available' | 'Away';
  bankStatus: 'Confirmed' | 'Pending Setup' | 'Needs Review';
  maskedBank: string;
  verificationBadge: 'Bank Verified (Launch)' | 'Business Verified' | 'Unverified';
  waiverStatus: 'Waiver Active (30d)' | 'Needs Approval (Checkout Blocked)' | 'Standard (5%)';
  waiverDaysLeft?: number;
  activePromotion?: {
    title: string;
    discountNgn: number;
    endsAt: string;
  } | null;
  productCount: number;
  totalSalesNgn: number;
  escrowHeldNgn: number;
  disputedNgn: number;
  availablePayoutNgn: number;
  storeCreditOwedNgn: number;
  openDisputes: number;
  rating: number;
  joinedAt: string;
}

export interface MarketplaceOrder {
  id: string;
  reference: string;
  buyerId: string;
  buyerName: string;
  merchantId: string;
  storeName: string;
  itemsSummary: string;
  itemCount: number;
  totalNgn: number;
  commissionNgn: number;
  deliveryMethod: 'Courier (Shipbubble)' | 'Store Pickup';
  paymentStatus: 'Paid' | 'Payment Pending' | 'Refund Needed' | 'Refunded';
  fulfilmentStatus: 'Preparing' | 'Packed' | 'Dispatched' | 'Ready for Pickup' | 'Delivered' | 'Cancelled';
  courierNote: string;
  deadlineLabel: string;
  overdue: boolean;
  hasDispute: boolean;
  disputeCode?: string;
  createdAt: string;
}

export interface DisputeCase {
  id: string;
  reference: string;
  orderRef: string;
  buyerName: string;
  storeName: string;
  reason: 'Damaged Item' | 'Missing Item' | 'Wrong Item' | 'Not as Described' | 'Change of Mind';
  amountHeldNgn: number;
  status: 'Unassigned' | 'Assigned' | 'Appeal Requested' | 'Resolved';
  assignedTo: string | null;
  deadlineText: string;
  urgent: boolean;
  evidenceCount: number;
  returnDelivered: boolean;
  decision?: {
    outcome: 'Refund without return' | 'Return for refund' | 'Keep without refund';
    rationale: string;
    decidedBy: string;
    decidedAt: string;
  };
  messages: {
    sender: 'Buyer' | 'Merchant' | 'Support';
    name: string;
    text: string;
    time: string;
  }[];
}

export interface FinanceCaseItem {
  id: string;
  reference: string;
  kind: 'Escrow Release' | 'Seller Payout' | 'Payment Settlement' | 'Refund Review' | 'Wallet Withdrawal';
  partyName: string;
  orderOrTargetRef: string;
  provider: 'Payluk';
  amountNgn: number;
  state: 'Open' | 'Under Review' | 'Awaiting Provider' | 'Kept Held' | 'Confirmed';
  reason: string;
  assignedTo: string;
  createdAt: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  productCount: number;
  active: boolean;
}

export interface CatalogProductItem {
  id: string;
  name: string;
  storeName: string;
  category: string;
  priceNgn: number;
  stock: number;
  negotiable: boolean;
  status: 'Published' | 'Draft' | 'Archived';
  flaggedReason?: string;
}

export interface ReportedReviewItem {
  id: string;
  reference: string;
  storeName: string;
  productName: string;
  reviewerName: string;
  rating: number;
  body: string;
  reportReason: 'Spam' | 'Abuse' | 'Personal Information' | 'Threats';
  reportCount: number;
  status: 'Pending Review' | 'Hidden' | 'Restored' | 'No Violation';
  moderatedBy?: string;
  createdAt: string;
}

export interface EquivalenceRule {
  id: string;
  productLabel: string;
  canonicalKey: string;
  condition: string;
  deliveryBasis: string;
  status: 'Active' | 'Expiring Soon' | 'Revoked';
  reviewedBy: string;
  expiresAt: string;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffRoleTemplate;
  status: 'Active' | 'Invited' | 'Revoked';
  isSeededSuperAdmin?: boolean;
  password?: string;
  inviteCode?: string;
  invitedBy?: string;
  mfaVerified: boolean;
  mfaSecret?: string;
  assignedCount: number;
  lastActive: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  audience: 'All Users' | 'All Buyers' | 'All Merchants';
  sentBy: string;
  sentAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: StaffRoleTemplate;
  category: 'Buyers' | 'Merchants' | 'Orders' | 'Disputes' | 'Finance' | 'Catalog & Reviews' | 'Marts AI' | 'Team';
  action: string;
  target: string;
  reason: string;
}
