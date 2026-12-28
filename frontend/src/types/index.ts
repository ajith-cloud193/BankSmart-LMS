export type RoleName = 'SUPER_ADMIN' | 'BANK_ADMIN' | 'TRAINER' | 'BRANCH_MANAGER' | 'EMPLOYEE';

export interface UserProfile {
  id: string;
  employeeCode: string;
  email: string;
  fullName: string;
  jobTitle: string;
  avatarColor: string;
  role: RoleName;
  roleDisplayName: string;
  branchId: string | null;
  branchName: string | null;
  branchCode: string | null;
  departmentId: string | null;
  departmentName: string | null;
  permissions: string[];
}

export interface DemoAccount {
  role: RoleName;
  label: string;
  name: string;
  email: string;
  scope: string;
}

export const CATEGORY_LABELS: Record<string, string> = {
  BANKING_OPERATIONS: 'Banking Operations',
  KYC_AWARENESS: 'KYC Awareness',
  AML_AWARENESS: 'AML Awareness',
  CYBERSECURITY_AWARENESS: 'Cybersecurity Awareness',
  CUSTOMER_SERVICE: 'Customer Service',
  LOAN_AND_DEPOSIT_FUNDAMENTALS: 'Loan & Deposit Fundamentals',
  REGULATORY_AND_COMPLIANCE: 'Regulatory & Compliance',
  DATA_PRIVACY_AND_INFOSEC: 'Data Privacy & InfoSec',
};

export function formatCategory(cat?: string | null): string {
  if (!cat) return 'General';
  return CATEGORY_LABELS[cat] ?? cat.replace(/_/g, ' ');
}

export function formatDate(date?: string | null): string {
  if (!date) return '—';
  try {
    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function getInitials(name?: string | null): string {
  if (!name) return 'BS';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');
}
