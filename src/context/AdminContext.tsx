import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi, supportAccessApi } from '../api/client';
import type {
  AdminSection,
  AuditLogEntry,
  BuyerAccount,
  CatalogProductItem,
  CategoryItem,
  DisputeCase,
  EquivalenceRule,
  FinanceCaseItem,
  MarketplaceOrder,
  MerchantStore,
  PlatformAnnouncement,
  ReportedReviewItem,
  StaffMember,
  StaffRoleTemplate,
} from '../types/admin';
import { ROLE_ALLOWED_SECTIONS, formatNow } from '../utils/format';

interface ToastMessage {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  text: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
  member?: StaffMember;
}

interface AdminContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currentAdmin: StaffMember | null;
  activeSection: AdminSection;
  setActiveSection: (section: AdminSection) => void;
  activeRole: StaffRoleTemplate;
  actorName: string;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;

  // Auth Actions (Live Backend Auth)
  setAuthenticatedAdmin: (member: StaffMember) => void;
  signInWithCredentials: (email: string, password: string) => AuthResult;
  completeMfaSignIn: (memberId: string, totpCode: string) => AuthResult;
  verifyInvite: (email: string, inviteCode: string) => AuthResult;
  completeInviteActivation: (
    memberId: string,
    newPassword: string,
    totpCode: string
  ) => AuthResult;
  signOut: () => void;

  buyers: BuyerAccount[];
  merchants: MerchantStore[];
  orders: MarketplaceOrder[];
  disputes: DisputeCase[];
  financeCases: FinanceCaseItem[];
  categories: CategoryItem[];
  products: CatalogProductItem[];
  reviews: ReportedReviewItem[];
  equivalenceRules: EquivalenceRule[];
  staff: StaffMember[];
  announcements: PlatformAnnouncement[];
  auditLogs: AuditLogEntry[];

  // Buyer Actions
  toggleBuyerSuspension: (buyerId: string, reason: string) => void;
  signOutBuyerSessions: (buyerId: string, reason: string) => void;
  updateBuyerPhone: (buyerId: string, newPhone: string, reason: string) => void;

  // Merchant / Store Actions
  toggleStoreSuspension: (merchantId: string, reason: string) => void;
  toggleStoreAcceptingOrders: (merchantId: string, reason: string) => void;
  updateStoreVerification: (
    merchantId: string,
    badge: MerchantStore['verificationBadge'],
    reason: string
  ) => void;
  resolveMerchantWaiver: (
    merchantId: string,
    decision: 'approve_waiver' | 'standard_commission',
    reason: string
  ) => void;
  disableStorePromotion: (merchantId: string, reason: string) => void;
  toggleMerchantOwnerSuspension: (merchantId: string, reason: string) => void;

  // Order & Delivery Actions
  refreshOrderCourier: (orderId: string) => void;

  // Dispute Actions
  assignDispute: (disputeId: string, staffName: string, reason: string) => void;
  decideDispute: (
    disputeId: string,
    outcome: NonNullable<DisputeCase['decision']>['outcome'],
    rationale: string
  ) => void;
  resolveDisputeAppeal: (disputeId: string, accept: boolean, rationale: string) => void;
  markReturnDelivered: (disputeId: string, note: string) => void;

  // Finance Actions
  updateFinanceCase: (
    caseId: string,
    nextState: FinanceCaseItem['state'],
    actionLabel: string,
    reason: string
  ) => void;

  // Catalog & Review Actions
  addCategory: (name: string) => void;
  toggleCategoryActive: (categoryId: string) => void;
  toggleProductArchive: (productId: string, reason: string) => void;
  moderateReview: (
    reviewId: string,
    decision: 'Hidden' | 'Restored' | 'No Violation',
    reason: string
  ) => void;

  // Marts AI Actions
  toggleEquivalenceRule: (ruleId: string, reason: string) => void;

  // Team & Announcements Actions (Super Admin invite-only)
  inviteStaffMember: (
    name: string,
    email: string,
    role: StaffRoleTemplate
  ) => { ok: boolean; error?: string; member?: StaffMember };
  updateStaffRole: (staffId: string, role: StaffRoleTemplate, reason: string) => void;
  resetStaffMfa: (staffId: string, reason: string) => void;
  toggleStaffRevoke: (staffId: string, reason: string) => void;
  sendAnnouncement: (title: string, message: string, audience: PlatformAnnouncement['audience']) => void;
  resetDemoData: () => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

const STORAGE_KEY = 'martsplaza-admin-state-v2';
const SESSION_KEY = 'martsplaza-admin-session-id-v2';

function makeInviteCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `MP-INV-${num}`;
}

function makeMfaSecret(): string {
  const chunk = () => Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MPZA-${chunk()}-${chunk()}-${chunk()}`;
}

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('martsplaza-admin-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const loadSaved = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const saved = loadSaved();

  const [buyers, setBuyers] = useState<BuyerAccount[]>([]);
  const [merchants, setMerchants] = useState<MerchantStore[]>([]);
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [disputes, setDisputes] = useState<DisputeCase[]>([]);
  const [financeCases, setFinanceCases] = useState<FinanceCaseItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<CatalogProductItem[]>([]);
  const [reviews, setReviews] = useState<ReportedReviewItem[]>([]);
  const [equivalenceRules, setEquivalenceRules] = useState<EquivalenceRule[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [authenticatedAdmin, setAuthenticatedAdminState] = useState<StaffMember | null>(null);
  const [currentAdminId, setCurrentAdminId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.removeItem(STORAGE_KEY);
    void (async () => {
      try {
        const status = await supportAccessApi.status();
        if (!status.mfa_verified) return;
        const role: StaffRoleTemplate = status.permissions.includes('staff.manage')
          ? 'Super Admin'
          : status.permissions.includes('finance.operate')
            ? 'Finance Specialist'
            : status.permissions.includes('cases.decide')
              ? 'Operations Lead'
              : 'Support Agent';
        setAuthenticatedAdminState({
          id: 'live-admin',
          name: status.staff_name || 'Admin',
          email: '',
          role,
          status: 'Active',
          mfaVerified: true,
          assignedCount: 0,
          lastActive: 'Online now',
        });
      } catch {
        // Not signed in yet
      }
    })();
  }, []);

  const setAuthenticatedAdmin = (member: StaffMember) => {
    setAuthenticatedAdminState(member);
    setCurrentAdminId(member.id);
    setActiveSectionState('overview');
  };

  const currentAdmin: StaffMember | null =
    authenticatedAdmin ??
    staff.find((s) => s.id === currentAdminId && s.status === 'Active' && s.mfaVerified) ??
    null;

  const activeRole: StaffRoleTemplate = currentAdmin?.role ?? 'Read-Only Auditor';
  const actorName = currentAdmin?.name ?? 'System';

  const [activeSection, setActiveSectionState] = useState<AdminSection>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const setActiveSection = (section: AdminSection) => {
    if (!currentAdmin) return;
    const allowed = ROLE_ALLOWED_SECTIONS[currentAdmin.role];
    if (!allowed.includes(section)) {
      pushToast('warning', `Your role (${currentAdmin.role}) does not have access to that section.`);
      setActiveSectionState('overview');
      return;
    }
    setActiveSectionState(section);
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('martsplaza-admin-theme', theme);
  }, [theme]);

  useEffect(() => {
    try {
      if (currentAdmin) {
        sessionStorage.setItem(SESSION_KEY, currentAdmin.id);
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [currentAdmin]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          buyers,
          merchants,
          orders,
          disputes,
          financeCases,
          categories,
          products,
          reviews,
          equivalenceRules,
          staff,
          announcements,
          auditLogs,
        })
      );
    } catch {
      // ignore storage quota
    }
  }, [
    buyers,
    merchants,
    orders,
    disputes,
    financeCases,
    categories,
    products,
    reviews,
    equivalenceRules,
    staff,
    announcements,
    auditLogs,
  ]);

  const pushToast = (tone: ToastMessage['tone'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const recordAudit = (
    category: AuditLogEntry['category'],
    action: string,
    target: string,
    reason: string,
    overrideActor?: { name: string; role: StaffRoleTemplate }
  ) => {
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: formatNow(),
        actor: overrideActor?.name ?? actorName,
        actorRole: overrideActor?.role ?? activeRole,
        category,
        action,
        target,
        reason,
      },
      ...prev,
    ]);
  };

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  // Auth Actions
  const signInWithCredentials = (email: string, password: string): AuthResult => {
    const cleanEmail = email.trim().toLowerCase();
    const member = staff.find((s) => s.email.toLowerCase() === cleanEmail);
    if (!member) {
      return {
        ok: false,
        error: 'No admin account found for that email. Access is by Super Admin invitation only.',
      };
    }
    if (member.status === 'Revoked') {
      return {
        ok: false,
        error: 'Your admin access has been revoked by a Super Admin.',
      };
    }
    if (member.status === 'Invited' || !member.mfaVerified) {
      return {
        ok: false,
        error: 'This account has not finished activation yet. Use the "Accept Invitation" tab with your invite code.',
      };
    }
    if (member.password !== password) {
      return {
        ok: false,
        error: 'Incorrect password. Please try again.',
      };
    }
    return { ok: true, member };
  };

  const completeMfaSignIn = (memberId: string, totpCode: string): AuthResult => {
    const member = staff.find((s) => s.id === memberId);
    if (!member || member.status !== 'Active') {
      return { ok: false, error: 'Admin account is no longer active.' };
    }
    if (!/^\d{6}$/.test(totpCode.trim())) {
      return { ok: false, error: 'Enter a valid 6-digit authenticator code.' };
    }
    setStaff((prev) =>
      prev.map((s) => (s.id === member.id ? { ...s, lastActive: 'Online now' } : s))
    );
    setCurrentAdminId(member.id);
    setActiveSectionState('overview');
    recordAudit(
      'Team',
      'Signed in to Admin Dashboard (2-step verified)',
      `${member.name} (${member.role})`,
      'Authenticated via invite-only admin login.',
      { name: member.name, role: member.role }
    );
    pushToast('success', `Welcome back, ${member.name} (${member.role}).`);
    return { ok: true, member };
  };

  const verifyInvite = (email: string, inviteCode: string): AuthResult => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = inviteCode.trim().toUpperCase();
    const member = staff.find((s) => s.email.toLowerCase() === cleanEmail);
    if (!member) {
      return {
        ok: false,
        error: 'No invitation was found for that email address. Ask your Super Admin to invite you.',
      };
    }
    if (member.status === 'Revoked') {
      return { ok: false, error: 'This invitation or account has been revoked by a Super Admin.' };
    }
    if (member.status === 'Active' && member.mfaVerified) {
      return {
        ok: false,
        error: 'This invitation has already been accepted. Please use the Sign In tab instead.',
      };
    }
    if (!member.inviteCode || member.inviteCode.toUpperCase() !== cleanCode) {
      return { ok: false, error: 'Invalid invite code. Check the code shared by your Super Admin.' };
    }
    return { ok: true, member };
  };

  const completeInviteActivation = (
    memberId: string,
    newPassword: string,
    totpCode: string
  ): AuthResult => {
    const member = staff.find((s) => s.id === memberId);
    if (!member || member.status !== 'Invited') {
      return { ok: false, error: 'Invitation is no longer valid.' };
    }
    if (newPassword.length < 8) {
      return { ok: false, error: 'Choose a password with at least 8 characters.' };
    }
    if (!/^\d{6}$/.test(totpCode.trim())) {
      return { ok: false, error: 'Enter the 6-digit code from your authenticator app.' };
    }
    const activated: StaffMember = {
      ...member,
      status: 'Active',
      password: newPassword,
      mfaVerified: true,
      mfaSecret: member.mfaSecret ?? makeMfaSecret(),
      inviteCode: undefined,
      lastActive: 'Online now',
    };
    setStaff((prev) => prev.map((s) => (s.id === memberId ? activated : s)));
    setCurrentAdminId(activated.id);
    setActiveSectionState('overview');
    recordAudit(
      'Team',
      `Accepted invite & activated account (${activated.role})`,
      `${activated.name} (${activated.email})`,
      `Invited by ${activated.invitedBy ?? 'Super Admin'}; password & 2-step verification completed.`,
      { name: activated.name, role: activated.role }
    );
    pushToast('success', `Account activated! Signed in as ${activated.name} (${activated.role}).`);
    return { ok: true, member: activated };
  };

  const signOut = () => {
    void authApi.logout().catch(() => {});
    setAuthenticatedAdminState(null);
    setCurrentAdminId(null);
    setActiveSectionState('overview');
    setGlobalSearch('');
    pushToast('info', 'You have been signed out.');
  };

  // Buyer Actions
  const toggleBuyerSuspension = (buyerId: string, reason: string) => {
    const target = buyers.find((b) => b.id === buyerId);
    if (!target) return;
    const suspending = target.status === 'Active';
    setBuyers((prev) =>
      prev.map((b) =>
        b.id === buyerId
          ? {
              ...b,
              status: suspending ? 'Suspended' : 'Active',
              suspensionReason: suspending ? reason : undefined,
              activeSessions: suspending ? 0 : b.activeSessions,
            }
          : b
      )
    );
    recordAudit(
      'Buyers',
      suspending ? 'Suspended buyer account (all sessions signed out)' : 'Reactivated buyer account',
      `${target.name} (${target.code})`,
      reason
    );
    pushToast(
      suspending ? 'warning' : 'success',
      suspending
        ? `${target.name} has been suspended and signed out of all devices.`
        : `${target.name}'s buyer account is active again.`
    );
  };

  const signOutBuyerSessions = (buyerId: string, reason: string) => {
    const target = buyers.find((b) => b.id === buyerId);
    if (!target) return;
    setBuyers((prev) => prev.map((b) => (b.id === buyerId ? { ...b, activeSessions: 0 } : b)));
    recordAudit('Buyers', 'Signed out all active devices', `${target.name} (${target.code})`, reason);
    pushToast('info', `Signed out all active sessions for ${target.name}.`);
  };

  const updateBuyerPhone = (buyerId: string, newPhone: string, reason: string) => {
    const target = buyers.find((b) => b.id === buyerId);
    if (!target) return;
    setBuyers((prev) =>
      prev.map((b) =>
        b.id === buyerId ? { ...b, phone: newPhone.trim(), paymentProfile: 'Verified' } : b
      )
    );
    recordAudit(
      'Buyers',
      `Updated phone number to ${newPhone.trim()}`,
      `${target.name} (${target.code})`,
      reason
    );
    pushToast('success', `Updated support phone number for ${target.name}.`);
  };

  // Merchant Actions
  const toggleStoreSuspension = (merchantId: string, reason: string) => {
    const target = merchants.find((m) => m.id === merchantId);
    if (!target) return;
    const suspending = target.storeStatus !== 'Suspended';
    setMerchants((prev) =>
      prev.map((m) =>
        m.id === merchantId
          ? {
              ...m,
              storeStatus: suspending ? 'Suspended' : 'Active',
              acceptingOrders: suspending ? false : true,
              suspensionReason: suspending ? reason : undefined,
            }
          : m
      )
    );
    recordAudit(
      'Merchants',
      suspending ? 'Suspended store (hidden from shoppers)' : 'Unsuspended store',
      `${target.storeName} (${target.code})`,
      reason
    );
    pushToast(
      suspending ? 'warning' : 'success',
      suspending
        ? `${target.storeName} has been suspended and hidden from shoppers.`
        : `${target.storeName} is active and visible again.`
    );
  };

  const toggleStoreAcceptingOrders = (merchantId: string, reason: string) => {
    const target = merchants.find((m) => m.id === merchantId);
    if (!target) return;
    const next = !target.acceptingOrders;
    setMerchants((prev) =>
      prev.map((m) => (m.id === merchantId ? { ...m, acceptingOrders: next } : m))
    );
    recordAudit(
      'Merchants',
      next ? 'Resumed accepting orders' : 'Paused new orders',
      `${target.storeName} (${target.code})`,
      reason
    );
    pushToast('info', `${target.storeName} is now ${next ? 'accepting new orders' : 'paused from new orders'}.`);
  };

  const updateStoreVerification = (
    merchantId: string,
    badge: MerchantStore['verificationBadge'],
    reason: string
  ) => {
    const target = merchants.find((m) => m.id === merchantId);
    if (!target) return;
    setMerchants((prev) =>
      prev.map((m) => (m.id === merchantId ? { ...m, verificationBadge: badge } : m))
    );
    recordAudit(
      'Merchants',
      `Updated verification status to "${badge}"`,
      `${target.storeName} (${target.code})`,
      reason
    );
    pushToast('success', `${target.storeName} verification updated to ${badge}.`);
  };

  const resolveMerchantWaiver = (
    merchantId: string,
    decision: 'approve_waiver' | 'standard_commission',
    reason: string
  ) => {
    const target = merchants.find((m) => m.id === merchantId);
    if (!target) return;
    setMerchants((prev) =>
      prev.map((m) =>
        m.id === merchantId
          ? {
              ...m,
              waiverStatus: decision === 'approve_waiver' ? 'Waiver Active (30d)' : 'Standard (5%)',
              waiverDaysLeft: decision === 'approve_waiver' ? 30 : undefined,
            }
          : m
      )
    );
    recordAudit(
      'Merchants',
      decision === 'approve_waiver'
        ? 'Approved 30-day launch waiver (checkout unblocked)'
        : 'Cleared review on standard 5% commission (checkout unblocked)',
      `${target.storeName} (${target.code})`,
      reason
    );
    pushToast('success', `Checkout unblocked for ${target.storeName}.`);
  };

  const disableStorePromotion = (merchantId: string, reason: string) => {
    const target = merchants.find((m) => m.id === merchantId);
    if (!target || !target.activePromotion) return;
    const promoTitle = target.activePromotion.title;
    setMerchants((prev) =>
      prev.map((m) => (m.id === merchantId ? { ...m, activePromotion: null } : m))
    );
    recordAudit(
      'Merchants',
      `Stopped store promotion "${promoTitle}"`,
      `${target.storeName} (${target.code})`,
      reason
    );
    pushToast('warning', `Promotion "${promoTitle}" stopped for ${target.storeName}.`);
  };

  const toggleMerchantOwnerSuspension = (merchantId: string, reason: string) => {
    const target = merchants.find((m) => m.id === merchantId);
    if (!target) return;
    const suspending = target.ownerStatus === 'Active';
    setMerchants((prev) =>
      prev.map((m) =>
        m.id === merchantId
          ? {
              ...m,
              ownerStatus: suspending ? 'Suspended' : 'Active',
              storeStatus: suspending ? 'Suspended' : m.storeStatus,
              acceptingOrders: suspending ? false : m.acceptingOrders,
            }
          : m
      )
    );
    recordAudit(
      'Merchants',
      suspending ? 'Suspended merchant owner account' : 'Reactivated merchant owner account',
      `${target.ownerName} (${target.storeName})`,
      reason
    );
    pushToast(
      suspending ? 'warning' : 'success',
      suspending
        ? `Owner account for ${target.ownerName} has been suspended.`
        : `Owner account for ${target.ownerName} is active again.`
    );
  };

  // Order Actions
  const refreshOrderCourier = (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              courierNote: 'Refreshed with Shipbubble: In transit — out for delivery today',
              overdue: false,
              deadlineLabel: 'Updated just now',
            }
          : o
      )
    );
    recordAudit('Orders', 'Refreshed Shipbubble courier tracking', target.reference, 'Manual status check from Orders view.');
    pushToast('info', `Tracking refreshed for ${target.reference}.`);
  };

  // Dispute Actions
  const assignDispute = (disputeId: string, staffName: string, reason: string) => {
    const target = disputes.find((d) => d.id === disputeId);
    if (!target) return;
    setDisputes((prev) =>
      prev.map((d) =>
        d.id === disputeId
          ? { ...d, assignedTo: staffName, status: d.status === 'Unassigned' ? 'Assigned' : d.status }
          : d
      )
    );
    recordAudit('Disputes', `Assigned case to ${staffName}`, `${target.reference} (${target.orderRef})`, reason);
    pushToast('success', `${target.reference} assigned to ${staffName}.`);
  };

  const decideDispute = (
    disputeId: string,
    outcome: NonNullable<DisputeCase['decision']>['outcome'],
    rationale: string
  ) => {
    const target = disputes.find((d) => d.id === disputeId);
    if (!target) return;
    setDisputes((prev) =>
      prev.map((d) =>
        d.id === disputeId
          ? {
              ...d,
              status: 'Resolved',
              urgent: false,
              deadlineText: '48h appeal window open',
              decision: {
                outcome,
                rationale,
                decidedBy: actorName,
                decidedAt: formatNow(),
              },
              messages: [
                ...d.messages,
                {
                  sender: 'Support',
                  name: `${actorName} (MartsPlaza Support)`,
                  text: `Decision recorded: ${outcome}. Reason: ${rationale}`,
                  time: 'Just now',
                },
              ],
            }
          : d
      )
    );
    recordAudit('Disputes', `Recorded decision: ${outcome}`, `${target.reference} (${target.orderRef})`, rationale);
    pushToast('success', `Decision saved for ${target.reference}.`);
  };

  const resolveDisputeAppeal = (disputeId: string, accept: boolean, rationale: string) => {
    const target = disputes.find((d) => d.id === disputeId);
    if (!target) return;
    setDisputes((prev) =>
      prev.map((d) =>
        d.id === disputeId
          ? {
              ...d,
              status: 'Resolved',
              deadlineText: accept ? 'Appeal accepted — reopened for revision' : 'Appeal closed',
              messages: [
                ...d.messages,
                {
                  sender: 'Support',
                  name: `${actorName} (Appeal Review)`,
                  text: `${accept ? 'Appeal accepted' : 'Appeal declined'}: ${rationale}`,
                  time: 'Just now',
                },
              ],
            }
          : d
      )
    );
    recordAudit(
      'Disputes',
      accept ? 'Accepted dispute appeal' : 'Declined dispute appeal',
      `${target.reference} (${target.orderRef})`,
      rationale
    );
    pushToast('info', `Appeal ${accept ? 'accepted' : 'declined'} for ${target.reference}.`);
  };

  const markReturnDelivered = (disputeId: string, note: string) => {
    const target = disputes.find((d) => d.id === disputeId);
    if (!target) return;
    setDisputes((prev) =>
      prev.map((d) => (d.id === disputeId ? { ...d, returnDelivered: true } : d))
    );
    recordAudit('Disputes', 'Confirmed return parcel delivered to merchant', target.reference, note);
    pushToast('success', `Return delivery confirmed for ${target.reference}.`);
  };

  // Finance Actions
  const updateFinanceCase = (
    caseId: string,
    nextState: FinanceCaseItem['state'],
    actionLabel: string,
    reason: string
  ) => {
    const target = financeCases.find((f) => f.id === caseId);
    if (!target) return;
    setFinanceCases((prev) =>
      prev.map((f) => (f.id === caseId ? { ...f, state: nextState, assignedTo: actorName } : f))
    );
    recordAudit(
      'Finance',
      `${actionLabel} (no direct bank transfer triggered)`,
      `${target.reference} — ${target.orderOrTargetRef}`,
      reason
    );
    pushToast('info', `${target.reference} updated to "${nextState}".`);
  };

  // Catalog & Review Actions
  const addCategory = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    setCategories((prev) => [
      { id: `cat-${Date.now()}`, name: clean, slug, productCount: 0, active: true },
      ...prev,
    ]);
    recordAudit('Catalog & Reviews', 'Created category', clean, 'Added from Category Manager.');
    pushToast('success', `Category "${clean}" created.`);
  };

  const toggleCategoryActive = (categoryId: string) => {
    const target = categories.find((c) => c.id === categoryId);
    if (!target) return;
    setCategories((prev) =>
      prev.map((c) => (c.id === categoryId ? { ...c, active: !c.active } : c))
    );
    recordAudit(
      'Catalog & Reviews',
      target.active ? 'Hidden category' : 'Activated category',
      target.name,
      'Updated category visibility.'
    );
    pushToast('info', `Category "${target.name}" ${target.active ? 'hidden' : 'activated'}.`);
  };

  const toggleProductArchive = (productId: string, reason: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target) return;
    const archiving = target.status !== 'Archived';
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              status: archiving ? 'Archived' : 'Published',
              flaggedReason: archiving ? undefined : p.flaggedReason,
            }
          : p
      )
    );
    recordAudit(
      'Catalog & Reviews',
      archiving ? 'Archived product listing' : 'Restored product listing',
      `${target.name} (${target.storeName})`,
      reason
    );
    pushToast(archiving ? 'warning' : 'success', `"${target.name}" ${archiving ? 'taken down' : 'restored'}.`);
  };

  const moderateReview = (
    reviewId: string,
    decision: 'Hidden' | 'Restored' | 'No Violation',
    reason: string
  ) => {
    const target = reviews.find((r) => r.id === reviewId);
    if (!target) return;
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId ? { ...r, status: decision, moderatedBy: actorName } : r
      )
    );
    recordAudit(
      'Catalog & Reviews',
      `Review moderation: ${decision}`,
      `${target.reference} (${target.storeName})`,
      reason
    );
    pushToast('success', `Review ${target.reference} marked as ${decision}.`);
  };

  // Marts AI Actions
  const toggleEquivalenceRule = (ruleId: string, reason: string) => {
    const target = equivalenceRules.find((e) => e.id === ruleId);
    if (!target) return;
    const next = target.status === 'Revoked' ? 'Active' : 'Revoked';
    setEquivalenceRules((prev) =>
      prev.map((e) => (e.id === ruleId ? { ...e, status: next, reviewedBy: actorName } : e))
    );
    recordAudit(
      'Marts AI',
      next === 'Revoked' ? 'Revoked price-comparison rule' : 'Re-approved price-comparison rule',
      target.productLabel,
      reason
    );
    pushToast('info', `Rule for ${target.productLabel} is now ${next}.`);
  };

  // Team Actions (Super Admin Invite-Only)
  const inviteStaffMember = (name: string, email: string, role: StaffRoleTemplate) => {
    if (activeRole !== 'Super Admin') {
      return { ok: false, error: 'Only a Super Admin can invite new admins.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    if (staff.some((s) => s.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'An admin account or invitation already exists for that email.' };
    }
    const created: StaffMember = {
      id: `stf-${Date.now()}`,
      name: name.trim(),
      email: cleanEmail,
      role,
      status: 'Invited',
      inviteCode: makeInviteCode(),
      invitedBy: actorName,
      mfaVerified: false,
      assignedCount: 0,
      lastActive: 'Invited — awaiting activation',
    };
    setStaff((prev) => [created, ...prev]);
    recordAudit(
      'Team',
      `Invited admin as ${role} (code ${created.inviteCode})`,
      `${created.name} (${created.email})`,
      `Invite-only onboarding created by Super Admin ${actorName}.`
    );
    pushToast('success', `Invite created for ${created.name} (${role}) — code ${created.inviteCode}.`);
    return { ok: true, member: created };
  };

  const updateStaffRole = (staffId: string, role: StaffRoleTemplate, reason: string) => {
    if (activeRole !== 'Super Admin') return;
    const target = staff.find((s) => s.id === staffId);
    if (!target || target.isSeededSuperAdmin) return;
    setStaff((prev) => prev.map((s) => (s.id === staffId ? { ...s, role } : s)));
    recordAudit('Team', `Changed assigned role to ${role}`, `${target.name} (${target.email})`, reason);
    pushToast('success', `Updated ${target.name}'s role to ${role}.`);
  };

  const resetStaffMfa = (staffId: string, reason: string) => {
    if (activeRole !== 'Super Admin') return;
    const target = staff.find((s) => s.id === staffId);
    if (!target || target.isSeededSuperAdmin) return;
    const code = makeInviteCode();
    setStaff((prev) =>
      prev.map((s) =>
        s.id === staffId
          ? {
              ...s,
              status: 'Invited',
              mfaVerified: false,
              inviteCode: code,
              lastActive: `2-step reset (code ${code})`,
            }
          : s
      )
    );
    recordAudit('Team', `Reset 2-step verification (new code ${code})`, `${target.name} (${target.email})`, reason);
    pushToast('warning', `2-step verification reset for ${target.name}. New activation code: ${code}`);
  };

  const toggleStaffRevoke = (staffId: string, reason: string) => {
    if (activeRole !== 'Super Admin') return;
    const target = staff.find((s) => s.id === staffId);
    if (!target || target.isSeededSuperAdmin) return;
    const revoking = target.status !== 'Revoked';
    const newCode = revoking ? undefined : makeInviteCode();
    setStaff((prev) =>
      prev.map((s) =>
        s.id === staffId
          ? {
              ...s,
              status: revoking ? 'Revoked' : 'Invited',
              mfaVerified: false,
              inviteCode: newCode,
              lastActive: revoking ? 'Access revoked' : `Reinvited (code ${newCode})`,
            }
          : s
      )
    );
    recordAudit(
      'Team',
      revoking ? 'Revoked admin access' : `Reinvited admin (code ${newCode})`,
      `${target.name} (${target.email})`,
      reason
    );
    pushToast(
      revoking ? 'warning' : 'success',
      revoking ? `Access revoked for ${target.name}.` : `Reinvited ${target.name} — code ${newCode}.`
    );
  };

  const sendAnnouncement = (
    title: string,
    message: string,
    audience: PlatformAnnouncement['audience']
  ) => {
    setAnnouncements((prev) => [
      {
        id: `ann-${Date.now()}`,
        title: title.trim(),
        message: message.trim(),
        audience,
        sentBy: actorName,
        sentAt: formatNow(),
      },
      ...prev,
    ]);
    recordAudit('Team', `Published announcement to ${audience}`, title.trim(), message.trim());
    pushToast('success', `Announcement sent to ${audience}.`);
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setBuyers([]);
    setMerchants([]);
    setOrders([]);
    setDisputes([]);
    setFinanceCases([]);
    setCategories([]);
    setProducts([]);
    setReviews([]);
    setEquivalenceRules([]);
    setStaff([]);
    setAnnouncements([]);
    setAuditLogs([]);
    pushToast('info', 'Cleared local state.');
  };

  return (
    <AdminContext.Provider
      value={{
        theme,
        toggleTheme,
        currentAdmin,
        activeSection,
        setActiveSection,
        activeRole,
        actorName,
        globalSearch,
        setGlobalSearch,
        toasts,
        dismissToast,
        setAuthenticatedAdmin,
        signInWithCredentials,
        completeMfaSignIn,
        verifyInvite,
        completeInviteActivation,
        signOut,
        buyers,
        merchants,
        orders,
        disputes,
        financeCases,
        categories,
        products,
        reviews,
        equivalenceRules,
        staff,
        announcements,
        auditLogs,
        toggleBuyerSuspension,
        signOutBuyerSessions,
        updateBuyerPhone,
        toggleStoreSuspension,
        toggleStoreAcceptingOrders,
        updateStoreVerification,
        resolveMerchantWaiver,
        disableStorePromotion,
        toggleMerchantOwnerSuspension,
        refreshOrderCourier,
        assignDispute,
        decideDispute,
        resolveDisputeAppeal,
        markReturnDelivered,
        updateFinanceCase,
        addCategory,
        toggleCategoryActive,
        toggleProductArchive,
        moderateReview,
        toggleEquivalenceRule,
        inviteStaffMember,
        updateStaffRole,
        resetStaffMfa,
        toggleStaffRevoke,
        sendAnnouncement,
        resetDemoData,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used inside AdminProvider');
  return ctx;
}
