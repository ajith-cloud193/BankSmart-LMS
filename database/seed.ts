import { PrismaClient, RoleName, CourseCategory, CourseStatus, LessonContentType, EnrollmentStatus, QuestionStatus, NotificationType, AIInteractionType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'Password@123';

async function main() {
  console.log('Seeding BankSmart LMS database with synthetic banking demo data...');

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Permissions
  const permissionsData = [
    { code: 'platform:manage', name: 'Manage Platform Settings', module: 'Platform', description: 'Configure global BankSmart LMS settings' },
    { code: 'roles:manage', name: 'Manage Roles & Permissions', module: 'Security', description: 'Configure role permissions matrix' },
    { code: 'audit:view', name: 'View Audit Logs', module: 'Security', description: 'Inspect system-wide audit trails' },
    { code: 'branches:manage', name: 'Manage Branches & Departments', module: 'Organization', description: 'Create and update bank branches and departments' },
    { code: 'users:manage', name: 'Manage Users', module: 'Users', description: 'Create, edit, and deactivate bank employees and staff' },
    { code: 'users:view_branch', name: 'View Branch Employees', module: 'Users', description: 'View employees within assigned branch only' },
    { code: 'courses:manage', name: 'Create & Manage Courses', module: 'Courses', description: 'Author modules, lessons, materials, and publish courses' },
    { code: 'courses:assign', name: 'Assign Mandatory Courses', module: 'Enrollments', description: 'Assign training courses to employees or branches' },
    { code: 'courses:view', name: 'Access Assigned Courses', module: 'Courses', description: 'Read learning materials and complete lessons' },
    { code: 'assessments:manage', name: 'Manage Assessments & AI Quizzes', module: 'Assessments', description: 'Create quizzes and approve AI-generated draft questions' },
    { code: 'assessments:take', name: 'Attempt Assessments', module: 'Assessments', description: 'Complete online assessments and view scores' },
    { code: 'certificates:view', name: 'View & Download Certificates', module: 'Certificates', description: 'Download earned training certificates' },
    { code: 'reports:view_all', name: 'View Organization Reports', module: 'Analytics', description: 'Access bank-wide compliance and learning analytics' },
    { code: 'reports:view_branch', name: 'View Branch Reports', module: 'Analytics', description: 'Access reports scoped to assigned branch' },
    { code: 'notifications:send', name: 'Send Training Reminders', module: 'Communications', description: 'Send reminders and compliance alerts' },
    { code: 'ai:assistant', name: 'Use AI Learning Assistant', module: 'AI', description: 'Ask grounded questions on authorized learning content' },
    { code: 'ai:quiz_generate', name: 'Use AI Quiz Generator', module: 'AI', description: 'Generate draft MCQ questions for human approval' },
  ];

  const permissionMap = new Map<string, string>();
  for (const p of permissionsData) {
    const rec = await prisma.permission.upsert({
      where: { code: p.code },
      update: p,
      create: p,
    });
    permissionMap.set(p.code, rec.id);
  }

  // 2. Roles
  const rolesData: Array<{ name: RoleName; displayName: string; description: string; perms: string[] }> = [
    {
      name: RoleName.SUPER_ADMIN,
      displayName: 'Super Admin',
      description: 'Full platform governance, administrators, branches, roles, audit logs, and system settings.',
      perms: permissionsData.map((p) => p.code),
    },
    {
      name: RoleName.BANK_ADMIN,
      displayName: 'Bank Admin',
      description: 'Manages employees, trainers, branch managers, mandatory compliance courses, and bank-wide reporting.',
      perms: [
        'branches:manage', 'users:manage', 'courses:assign', 'courses:view',
        'reports:view_all', 'notifications:send', 'certificates:view', 'audit:view', 'ai:assistant',
      ],
    },
    {
      name: RoleName.TRAINER,
      displayName: 'Trainer',
      description: 'Designs courses, uploads learning materials, builds assessments, approves AI quiz drafts, and tracks learners.',
      perms: [
        'courses:manage', 'courses:view', 'assessments:manage', 'reports:view_all',
        'notifications:send', 'ai:assistant', 'ai:quiz_generate',
      ],
    },
    {
      name: RoleName.BRANCH_MANAGER,
      displayName: 'Branch Manager',
      description: 'Monitors compliance, pending mandatory training, and assessment scores strictly for their assigned branch.',
      perms: [
        'users:view_branch', 'courses:view', 'reports:view_branch',
        'notifications:send', 'certificates:view', 'ai:assistant',
      ],
    },
    {
      name: RoleName.EMPLOYEE,
      displayName: 'Employee',
      description: 'Completes assigned banking and compliance courses, takes online assessments, downloads certificates, and uses the AI assistant.',
      perms: ['courses:view', 'assessments:take', 'certificates:view', 'ai:assistant'],
    },
  ];

  const roleMap = new Map<RoleName, string>();
  for (const r of rolesData) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { displayName: r.displayName, description: r.description },
      create: { name: r.name, displayName: r.displayName, description: r.description, isSystem: true },
    });
    roleMap.set(r.name, role.id);

    for (const permCode of r.perms) {
      const permId = permissionMap.get(permCode)!;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
        update: {},
        create: { roleId: role.id, permissionId: permId },
      });
    }
  }

  // 3. Branches
  const branchesInput = [
    { code: 'HQ-001', name: 'Central Headquarters Branch', city: 'Mumbai', region: 'West', address: '120 Apex Financial Plaza, BKC', phone: '+91-22-5550-0100' },
    { code: 'BLR-002', name: 'Tech Corridor Branch', city: 'Bengaluru', region: 'South', address: '48 Horizon Tower, MG Road', phone: '+91-80-5550-0200' },
    { code: 'DEL-003', name: 'Capital Plaza Branch', city: 'New Delhi', region: 'North', address: '15 Civic Centre, Connaught Place', phone: '+91-11-5550-0300' },
    { code: 'HYD-004', name: 'Deccan Commerce Branch', city: 'Hyderabad', region: 'South', address: '72 Pearl District, Jubilee Hills', phone: '+91-40-5550-0400' },
  ];

  const branchMap = new Map<string, string>();
  for (const b of branchesInput) {
    const rec = await prisma.branch.upsert({
      where: { code: b.code },
      update: b,
      create: b,
    });
    branchMap.set(b.code, rec.id);
  }

  // 4. Departments
  const departmentsInput = [
    { code: 'DEPT-COMP', name: 'Compliance & Risk', description: 'Regulatory governance, KYC, and AML oversight', branchId: branchMap.get('HQ-001')! },
    { code: 'DEPT-OPS', name: 'Retail Banking Operations', description: 'Day-to-day teller, clearing, and branch operations', branchId: branchMap.get('HQ-001')! },
    { code: 'DEPT-CRED', name: 'Credit & Lending', description: 'Retail loans, deposits, and underwriting fundamentals', branchId: branchMap.get('BLR-002')! },
    { code: 'DEPT-INFO', name: 'Information Security & IT', description: 'Cybersecurity defense, data privacy, and access control', branchId: branchMap.get('BLR-002')! },
    { code: 'DEPT-CX', name: 'Customer Experience', description: 'Client advisory, service excellence, and grievance handling', branchId: branchMap.get('DEL-003')! },
    { code: 'DEPT-LD', name: 'Learning & Development', description: 'Enterprise training academy and curriculum design', branchId: branchMap.get('HQ-001')! },
  ];

  const deptMap = new Map<string, string>();
  for (const d of departmentsInput) {
    const rec = await prisma.department.upsert({
      where: { code: d.code },
      update: d,
      create: d,
    });
    deptMap.set(d.code, rec.id);
  }

  // 5. Users (Synthetic Demo Accounts for all 5 roles + branch staff)
  const usersInput = [
    // Primary 5 role demo accounts
    { code: 'EMP-1001', email: 'superadmin@banksmart.demo', fullName: 'Aarav Mehta', jobTitle: 'Chief Platform Administrator', role: RoleName.SUPER_ADMIN, branch: 'HQ-001', dept: 'DEPT-INFO', color: '#0a162b' },
    { code: 'EMP-1002', email: 'bankadmin@banksmart.demo', fullName: 'Priya Nair', jobTitle: 'VP Learning & Compliance', role: RoleName.BANK_ADMIN, branch: 'HQ-001', dept: 'DEPT-COMP', color: '#1a315d' },
    { code: 'EMP-1003', email: 'trainer@banksmart.demo', fullName: 'Rohan Kulkarni', jobTitle: 'Senior Banking Trainer', role: RoleName.TRAINER, branch: 'HQ-001', dept: 'DEPT-LD', color: '#0f766e' },
    { code: 'EMP-1004', email: 'manager@banksmart.demo', fullName: 'Sneha Reddy', jobTitle: 'Branch Manager - Tech Corridor', role: RoleName.BRANCH_MANAGER, branch: 'BLR-002', dept: 'DEPT-OPS', color: '#0d9488' },
    { code: 'EMP-1005', email: 'employee@banksmart.demo', fullName: 'Karthik Sharma', jobTitle: 'Retail Relationship Officer', role: RoleName.EMPLOYEE, branch: 'BLR-002', dept: 'DEPT-CX', color: '#2563eb' },
    // Additional synthetic staff across branches
    { code: 'EMP-1006', email: 'trainer.sec@banksmart.demo', fullName: 'Meera Iyer', jobTitle: 'Cybersecurity & InfoSec Trainer', role: RoleName.TRAINER, branch: 'BLR-002', dept: 'DEPT-INFO', color: '#0f766e' },
    { code: 'EMP-1007', email: 'manager.del@banksmart.demo', fullName: 'Vikram Singh', jobTitle: 'Branch Manager - Capital Plaza', role: RoleName.BRANCH_MANAGER, branch: 'DEL-003', dept: 'DEPT-OPS', color: '#0d9488' },
    { code: 'EMP-1008', email: 'manager.hyd@banksmart.demo', fullName: 'Ananya Rao', jobTitle: 'Branch Manager - Deccan Commerce', role: RoleName.BRANCH_MANAGER, branch: 'HYD-004', dept: 'DEPT-OPS', color: '#0d9488' },
    { code: 'EMP-1009', email: 'divya.patel@banksmart.demo', fullName: 'Divya Patel', jobTitle: 'Senior Teller Associate', role: RoleName.EMPLOYEE, branch: 'BLR-002', dept: 'DEPT-OPS', color: '#3b82f6' },
    { code: 'EMP-1010', email: 'rahul.verma@banksmart.demo', fullName: 'Rahul Verma', jobTitle: 'Credit Analyst', role: RoleName.EMPLOYEE, branch: 'BLR-002', dept: 'DEPT-CRED', color: '#14b8a6' },
    { code: 'EMP-1011', email: 'neha.kapoor@banksmart.demo', fullName: 'Neha Kapoor', jobTitle: 'KYC Verification Specialist', role: RoleName.EMPLOYEE, branch: 'HQ-001', dept: 'DEPT-COMP', color: '#1d4ed8' },
    { code: 'EMP-1012', email: 'arjun.das@banksmart.demo', fullName: 'Arjun Das', jobTitle: 'Customer Service Executive', role: RoleName.EMPLOYEE, branch: 'DEL-003', dept: 'DEPT-CX', color: '#0284c7' },
    { code: 'EMP-1013', email: 'pooja.joshi@banksmart.demo', fullName: 'Pooja Joshi', jobTitle: 'Loan Processing Officer', role: RoleName.EMPLOYEE, branch: 'DEL-003', dept: 'DEPT-CRED', color: '#0d9488' },
    { code: 'EMP-1014', email: 'siddharth.n@banksmart.demo', fullName: 'Siddharth Menon', jobTitle: 'Branch Operations Associate', role: RoleName.EMPLOYEE, branch: 'HYD-004', dept: 'DEPT-OPS', color: '#334155' },
    { code: 'EMP-1015', email: 'kavita.sen@banksmart.demo', fullName: 'Kavita Sen', jobTitle: 'Information Security Analyst', role: RoleName.EMPLOYEE, branch: 'HQ-001', dept: 'DEPT-INFO', color: '#0e7490' },
  ];

  const userMap = new Map<string, string>();
  for (const u of usersInput) {
    const rec = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        fullName: u.fullName,
        jobTitle: u.jobTitle,
        roleId: roleMap.get(u.role)!,
        branchId: branchMap.get(u.branch)!,
        departmentId: deptMap.get(u.dept)!,
        avatarColor: u.color,
      },
      create: {
        employeeCode: u.code,
        email: u.email,
        passwordHash,
        fullName: u.fullName,
        jobTitle: u.jobTitle,
        roleId: roleMap.get(u.role)!,
        branchId: branchMap.get(u.branch)!,
        departmentId: deptMap.get(u.dept)!,
        avatarColor: u.color,
        isActive: true,
      },
    });
    userMap.set(u.email, rec.id);
  }

  const trainerId = userMap.get('trainer@banksmart.demo')!;
  const secTrainerId = userMap.get('trainer.sec@banksmart.demo')!;
  const adminId = userMap.get('bankadmin@banksmart.demo')!;
  const superAdminId = userMap.get('superadmin@banksmart.demo')!;

  // 6. All 8 Required Banking Course Categories with rich synthetic modules, lessons, assessments & questions
  const coursesSeed = [
    {
      code: 'BNK-OPS-101',
      title: 'Core Banking Operations Fundamentals',
      description: 'Foundational training covering daily branch operations, teller reconciliation, clearing cycles, digital payment channels, and maker-checker controls.',
      category: CourseCategory.BANKING_OPERATIONS,
      isMandatory: true,
      durationMinutes: 90,
      passScore: 70,
      difficulty: 'Beginner',
      thumbnailColor: '#1a315d',
      complianceTag: 'OPS-MANDATORY-2026',
      trainerId,
      objectives: [
        'Explain end-of-day vault balancing and teller reconciliation controls.',
        'Apply maker-checker authorization across high-value branch transactions.',
        'Differentiate clearing settlement timelines for domestic payment rails.',
      ],
      modules: [
        {
          title: 'Module 1: Daily Branch Controls',
          description: 'Opening checklists, cash handling procedures, and maker-checker governance.',
          lessons: [
            {
              title: 'Branch Opening & Dual-Custody Controls',
              type: LessonContentType.ARTICLE,
              duration: 15,
              body: `## Dual-Custody & Branch Opening Standards\n\nAll demo branch operations follow a strict **dual-custody principle** for cash vaults and sensitive instruments. No single staff member may independently open, verify, and release vault cash.\n\n### Key Operational Steps\n1. **Joint Verification:** Two authorized officers validate physical seals and security logs prior to opening.\n2. **Daily Cash Limit Check:** Teller drawer limits are reviewed against the branch operational threshold sheet.\n3. **Exception Escalation:** Any discrepancy—regardless of amount—must be logged immediately in the Branch Incident Register and escalated to the Branch Manager.\n\n> **Synthetic Demo Policy Note:** This material is strictly educational and does not represent live bank operating manuals.`,
            },
            {
              title: 'Maker-Checker Approval Guide (PDF)',
              type: LessonContentType.PDF,
              duration: 20,
              resourceUrl: '/sample-materials/banking-operations-guide.svg',
              body: `Summary guide covering maker-checker segregation of duties, transaction verification checklists, and end-of-day sign-off requirements for retail branches. Key rule: the employee initiating (making) a financial instruction must never be the same officer approving (checking) it.`,
            },
          ],
        },
        {
          title: 'Module 2: Payment Rails & Reconciliation',
          description: 'Digital transfers, clearing exceptions, and reconciliation discipline.',
          lessons: [
            {
              title: 'Domestic Settlement & Exception Handling',
              type: LessonContentType.VIDEO,
              duration: 25,
              body: `This narrated module walks through batch vs. real-time settlement workflows, return reason codes, and how branch operations teams resolve suspense account items within SLA windows.\n\n**Key Takeaways:**\n- Always verify beneficiary reference IDs before initiating manual adjustments.\n- Reconcile suspense and sundry accounts at the close of every business cycle.\n- Escalate unresolved mismatches older than 24 business hours to Central Operations.`,
            },
          ],
        },
      ],
      assessment: {
        title: 'Banking Operations Certification Quiz',
        description: 'Assess your understanding of branch controls, dual custody, and maker-checker workflows.',
        questions: [
          {
            prompt: 'Under dual-custody standards, how many authorized officers are required to verify and open a branch cash vault?',
            options: ['One senior officer', 'Two authorized officers jointly', 'Any single teller with manager email', 'Security guard only'],
            correctIndex: 1,
            explanation: 'Dual custody requires two authorized officers to jointly inspect and open controlled cash vaults.',
            sourceRef: 'BNK-OPS-101 · Module 1 · Branch Opening & Dual-Custody Controls',
          },
          {
            prompt: 'What is the core rule of the maker-checker control framework?',
            options: ['One person completes fast-track entries end to end', 'The initiator cannot also be the approver of the same transaction', 'Only the newest employee may check entries', 'Checkers may bypass audit logging'],
            correctIndex: 1,
            explanation: 'Segregation of duties prevents errors and unauthorized actions by ensuring maker and checker are distinct individuals.',
            sourceRef: 'BNK-OPS-101 · Module 1 · Maker-Checker Approval Guide',
          },
          {
            prompt: 'When a cash drawer discrepancy occurs during end-of-day balancing, what should the teller do first?',
            options: ['Ignore minor differences until Friday', 'Cover it personally from another drawer', 'Log it immediately in the Incident Register and notify the Branch Manager', 'Delete the final ledger batch'],
            correctIndex: 2,
            explanation: 'Every discrepancy must be transparently recorded and escalated for formal review.',
            sourceRef: 'BNK-OPS-101 · Module 1 · Branch Opening & Dual-Custody Controls',
          },
          {
            prompt: 'How often should suspense and sundry accounts be reconciled?',
            options: ['Once a year', 'At the close of every business cycle', 'Only during external audits', 'Every quarter'],
            correctIndex: 1,
            explanation: 'Daily reconciliation ensures exceptions and unposted items are identified early.',
            sourceRef: 'BNK-OPS-101 · Module 2 · Domestic Settlement & Exception Handling',
          },
        ],
      },
    },
    {
      code: 'KYC-AWR-201',
      title: 'KYC Awareness & Customer Due Diligence',
      description: 'Mandatory compliance module explaining Customer Identification Programs (CIP), risk categorization, periodic re-KYC, and beneficial ownership documentation.',
      category: CourseCategory.KYC_AWARENESS,
      isMandatory: true,
      durationMinutes: 75,
      passScore: 80,
      difficulty: 'Intermediate',
      thumbnailColor: '#0f766e',
      complianceTag: 'KYC-MANDATORY-2026',
      trainerId,
      objectives: [
        'Describe the four pillars of Customer Due Diligence (CDD).',
        'Recognize triggers for Enhanced Due Diligence (EDD).',
        'Understand periodic KYC refresh expectations for risk tiers.',
      ],
      modules: [
        {
          title: 'Module 1: Principles of Know Your Customer',
          description: 'Identity verification, address confirmation, and customer risk profiling.',
          lessons: [
            {
              title: 'CDD vs. EDD: Risk-Based Onboarding',
              type: LessonContentType.ARTICLE,
              duration: 20,
              body: `## Risk-Based Customer Due Diligence\n\nKYC ensures the bank genuinely understands who its customers are, the purpose of their account, and the expected nature of activity.\n\n### Three Risk Tiers (Illustrative Demo Framework)\n- **Low Risk:** Salaried individuals and standard domestic accounts with verified documents — periodic refresh every **10 years** in demo curriculum.\n- **Medium Risk:** Self-employed professionals and SME accounts with moderate cross-border exposure — periodic refresh every **8 years**.\n- **High Risk:** Complex corporate structures, politically exposed profiles, or high-value cash-intensive businesses — require **Enhanced Due Diligence (EDD)** and refresh every **2 years**.\n\n> **Important:** AI tools in this LMS only explain educational curriculum. Real KYC determinations must always be made by authorized compliance officers.`,
            },
            {
              title: 'KYC Document Verification Reference (PDF)',
              type: LessonContentType.PDF,
              duration: 20,
              resourceUrl: '/sample-materials/kyc-cdd-reference.svg',
              body: `Visual checklist for synthetic onboarding verification: confirming document validity, photo matching, legal entity structure, and beneficial ownership declaration.`,
            },
          ],
        },
        {
          title: 'Module 2: Ongoing Monitoring & Re-KYC',
          description: 'Keeping customer records accurate throughout the relationship lifecycle.',
          lessons: [
            {
              title: 'Beneficial Ownership & Refresh Triggers',
              type: LessonContentType.VIDEO,
              duration: 20,
              body: `Event-driven KYC reviews are triggered when a customer changes business ownership, exhibits unusual transaction patterns relative to their stated profile, or updates residential jurisdiction. Employees must never waive required documentation without formal compliance escalation.`,
            },
          ],
        },
      ],
      assessment: {
        title: 'KYC Awareness Compliance Assessment',
        description: 'Mandatory 80% passing assessment on CDD, EDD, and periodic KYC refresh principles.',
        questions: [
          {
            prompt: 'Which due diligence level applies to complex corporate structures or politically exposed profiles?',
            options: ['Simplified Due Diligence', 'No Due Diligence', 'Enhanced Due Diligence (EDD)', 'Optional Verification'],
            correctIndex: 2,
            explanation: 'Higher-risk customer profiles require Enhanced Due Diligence (EDD) with deeper source-of-funds review.',
            sourceRef: 'KYC-AWR-201 · Module 1 · CDD vs. EDD',
          },
          {
            prompt: 'In the demo KYC risk framework, how often are High-Risk customer profiles refreshed?',
            options: ['Every 2 years', 'Every 10 years', 'Every 15 years', 'Never after onboarding'],
            correctIndex: 0,
            explanation: 'The curriculum assigns a 2-year refresh cycle for High-Risk profiles to keep data current.',
            sourceRef: 'KYC-AWR-201 · Module 1 · CDD vs. EDD',
          },
          {
            prompt: 'Who is authorized to make real KYC approval or rejection decisions?',
            options: ['The LMS AI Learning Assistant', 'Authorized human compliance officers', 'Any unauthenticated guest', 'Automated marketing tools'],
            correctIndex: 1,
            explanation: 'AI assists with learning only; real KYC decisions require qualified human compliance staff.',
            sourceRef: 'KYC-AWR-201 · Module 1 · CDD vs. EDD',
          },
          {
            prompt: 'Which event should trigger an event-driven KYC refresh?',
            options: ['Customer asks for branch hours', 'Significant change in beneficial ownership or unusual account activity', 'Branch rebranding poster change', 'Minor newsletter signup'],
            correctIndex: 1,
            explanation: 'Material changes in ownership or activity inconsistent with the known profile require immediate review.',
            sourceRef: 'KYC-AWR-201 · Module 2 · Beneficial Ownership & Refresh Triggers',
          },
        ],
      },
    },
    {
      code: 'AML-AWR-202',
      title: 'AML Awareness & Suspicious Activity Reporting',
      description: 'Essential Anti-Money Laundering education covering placement, layering, integration, red-flag detection, and strict no-tipping-off escalation rules.',
      category: CourseCategory.AML_AWARENESS,
      isMandatory: true,
      durationMinutes: 80,
      passScore: 80,
      difficulty: 'Intermediate',
      thumbnailColor: '#115e59',
      complianceTag: 'AML-MANDATORY-2026',
      trainerId,
      objectives: [
        'Identify the three stages of money laundering.',
        'Recognize structuring and unusual rapid-movement red flags.',
        'Follow escalation procedures without tipping off the customer.',
      ],
      modules: [
        {
          title: 'Module 1: Understanding Money Laundering',
          description: 'Stages of laundering and common retail banking typologies.',
          lessons: [
            {
              title: 'Placement, Layering & Integration',
              type: LessonContentType.ARTICLE,
              duration: 20,
              body: `## Three Stages of Money Laundering\n\n1. **Placement:** Introducing illicit funds into the financial system (e.g., structured cash deposits just below reporting thresholds).\n2. **Layering:** Separating funds from their origin through rapid transfers, shell accounts, or complex instruments.\n3. **Integration:** Reintroducing funds as seemingly legitimate economic assets.\n\n### Non-Negotiable Rule: No Tipping Off\nStaff must **never inform, hint, or alert** a customer that a suspicious activity escalation or internal review is being prepared. Always document factual observations and submit through internal compliance channels.`,
            },
            {
              title: 'AML Red Flags Quick Sheet (PDF)',
              type: LessonContentType.PDF,
              duration: 20,
              resourceUrl: '/sample-materials/aml-red-flags.svg',
              body: `Compact reference covering structuring indicators, mismatched business volume, third-party cash deposits, and confidential internal escalation steps.`,
            },
          ],
        },
        {
          title: 'Module 2: Escalation & Record Keeping',
          description: 'Objective documentation and SAR readiness.',
          lessons: [
            {
              title: 'Writing Objective Escalation Notes',
              type: LessonContentType.VIDEO,
              duration: 25,
              body: `When escalating unusual activity, stick strictly to verifiable facts—dates, amounts, account relationships, and customer statements—without inserting personal assumptions. Retain supporting records securely as directed by Compliance.`,
            },
          ],
        },
      ],
      assessment: {
        title: 'AML Awareness Mandatory Assessment',
        description: 'Verify mastery of laundering stages, red flags, and no-tipping-off obligations.',
        questions: [
          {
            prompt: 'Which stage involves moving funds across multiple accounts to disguise their original source?',
            options: ['Placement', 'Layering', 'Onboarding', 'Settlement'],
            correctIndex: 1,
            explanation: 'Layering obscures the audit trail through complex sequences of transfers or transactions.',
            sourceRef: 'AML-AWR-202 · Module 1 · Placement, Layering & Integration',
          },
          {
            prompt: 'What is "structuring" in an AML awareness context?',
            options: ['Designing branch lobbies', 'Breaking deposits into smaller amounts to evade reporting thresholds', 'Scheduling annual audits', 'Setting up payroll accounts'],
            correctIndex: 1,
            explanation: 'Structuring intentionally splits transactions below thresholds to avoid triggering standard monitoring.',
            sourceRef: 'AML-AWR-202 · Module 1 · Placement, Layering & Integration',
          },
          {
            prompt: 'If you file an internal suspicious activity escalation on an account, what must you tell the customer?',
            options: ['Inform them immediately so they can explain', 'Say nothing about the escalation to avoid tipping off', 'Post a notice on their receipt', 'Ask them to call the AML team directly'],
            correctIndex: 1,
            explanation: 'Tipping off compromises investigations and violates regulatory obligations.',
            sourceRef: 'AML-AWR-202 · Module 1 · Placement, Layering & Integration',
          },
          {
            prompt: 'How should escalation notes be written?',
            options: ['Using personal opinions and guesses', 'With objective, verifiable facts such as dates, amounts, and observations', 'Left blank to save time', 'Shared in public group chats'],
            correctIndex: 1,
            explanation: 'Objective factual documentation enables compliance teams to perform accurate reviews.',
            sourceRef: 'AML-AWR-202 · Module 2 · Writing Objective Escalation Notes',
          },
        ],
      },
    },
    {
      code: 'CYB-SEC-301',
      title: 'Cybersecurity Awareness for Banking Staff',
      description: 'Defending against phishing, business email compromise, credential reuse, ransomware, and social engineering attacks targeting financial institutions.',
      category: CourseCategory.CYBERSECURITY_AWARENESS,
      isMandatory: true,
      durationMinutes: 60,
      passScore: 75,
      difficulty: 'Beginner',
      thumbnailColor: '#1e3a5f',
      complianceTag: 'INFOSEC-MANDATORY-2026',
      trainerId: secTrainerId,
      objectives: [
        'Spot phishing lures and urgent social engineering tactics.',
        'Apply MFA and strong passphrase hygiene.',
        'Report suspected security incidents rapidly.',
      ],
      modules: [
        {
          title: 'Module 1: Social Engineering & Phishing Defense',
          description: 'Identifying suspicious emails, attachments, and vishing calls.',
          lessons: [
            {
              title: 'Recognizing Phishing & Urgent Wire Traps',
              type: LessonContentType.ARTICLE,
              duration: 20,
              body: `## Common Banking Cyber Threats\n\nAttackers frequently impersonate executives, vendors, or IT support using urgency ("process immediately") to bypass normal controls.\n\n### Defensive Habits\n- **Verify out-of-band:** Confirm unusual payment or credential requests via a known official phone directory.\n- **Inspect sender domains carefully:** Look for lookalike characters such as \`b4nksmart.com\`.\n- **Never share MFA codes or passwords:** IT support will never request your one-time passcode.\n- **Report immediately:** Use the security incident hotline if you click a suspicious link or lose a company device.`,
            },
          ],
        },
        {
          title: 'Module 2: Endpoint & Credential Hygiene',
          description: 'Locking screens, approved software, and password safety.',
          lessons: [
            {
              title: 'Zero-Trust Workplace Practices (PDF)',
              type: LessonContentType.PDF,
              duration: 20,
              resourceUrl: '/sample-materials/cybersecurity-checklist.svg',
              body: `Desk hygiene checklist: lock workstation whenever stepping away, never plug unapproved USB drives into bank terminals, and use the corporate password manager.`,
            },
          ],
        },
      ],
      assessment: {
        title: 'Cybersecurity Readiness Quiz',
        description: 'Test your ability to recognize phishing and follow endpoint security practices.',
        questions: [
          {
            prompt: 'You receive an urgent email from an executive asking to bypass verification and wire funds. What is the correct response?',
            options: ['Complete it quickly to please the executive', 'Verify the request out-of-band using an official known contact number', 'Reply with your login password', 'Forward it to a personal email account'],
            correctIndex: 1,
            explanation: 'Out-of-band verification neutralizes business email compromise (BEC) impersonation attempts.',
            sourceRef: 'CYB-SEC-301 · Module 1 · Recognizing Phishing & Urgent Wire Traps',
          },
          {
            prompt: 'Should you ever share a Multi-Factor Authentication (MFA) code with someone claiming to be IT Support?',
            options: ['Yes, if they sound polite', 'Only on Mondays', 'No—legitimate IT support never asks for your MFA code', 'Only via chat apps'],
            correctIndex: 2,
            explanation: 'MFA codes protect account integrity and must never be disclosed to anyone.',
            sourceRef: 'CYB-SEC-301 · Module 1 · Recognizing Phishing & Urgent Wire Traps',
          },
          {
            prompt: 'What should you do when stepping away from your workstation inside a branch?',
            options: ['Leave it unlocked for teammates', 'Lock the screen immediately', 'Write your password on a sticky note', 'Turn off the antivirus'],
            correctIndex: 1,
            explanation: 'Locking unattended screens prevents unauthorized viewing or tampering.',
            sourceRef: 'CYB-SEC-301 · Module 2 · Zero-Trust Workplace Practices',
          },
        ],
      },
    },
    {
      code: 'CX-SRV-104',
      title: 'Customer Service Excellence in Retail Banking',
      description: 'Delivering empathetic, clear, and transparent customer interactions across branch, phone, and digital banking touchpoints.',
      category: CourseCategory.CUSTOMER_SERVICE,
      isMandatory: false,
      durationMinutes: 50,
      passScore: 70,
      difficulty: 'Beginner',
      thumbnailColor: '#0284c7',
      trainerId,
      objectives: [
        'Apply active listening and empathy during complaints.',
        'Communicate product fees and terms transparently.',
        'Resolve routine inquiries within first-contact targets.',
      ],
      modules: [
        {
          title: 'Module 1: Trust-Centered Service',
          description: 'Communication frameworks and complaint de-escalation.',
          lessons: [
            {
              title: 'The HEARD Framework for Customer Complaints',
              type: LessonContentType.ARTICLE,
              duration: 20,
              body: `## HEARD De-Escalation Model\n\n- **Hear:** Let the customer finish explaining without interrupting.\n- **Empathize:** Acknowledge frustration sincerely.\n- **Apologize:** Express regret for the inconvenience without deflecting blame.\n- **Resolve:** Offer clear next steps with realistic turnaround times.\n- **Diagnose:** Document root causes so systemic friction is eliminated.\n\nTransparent disclosure of fees, timelines, and interest terms builds long-term institutional trust.`,
            },
          ],
        },
      ],
      assessment: {
        title: 'Customer Service Scenarios Quiz',
        description: 'Evaluate communication empathy and transparent advisory practices.',
        questions: [
          {
            prompt: 'What is the first step in the HEARD complaint resolution framework?',
            options: ['Argue the policy immediately', 'Hear the customer fully without interrupting', 'Transfer the call silently', 'Close the ticket'],
            correctIndex: 1,
            explanation: 'Active listening ensures you accurately understand the customer issue before responding.',
            sourceRef: 'CX-SRV-104 · Module 1 · The HEARD Framework',
          },
          {
            prompt: 'Why is transparent disclosure of product fees essential?',
            options: ['To shorten brochures', 'To uphold fair banking standards and build long-term customer trust', 'It is optional for digital accounts', 'Only needed after complaints'],
            correctIndex: 1,
            explanation: 'Clear upfront disclosures minimize disputes and reinforce ethical banking.',
            sourceRef: 'CX-SRV-104 · Module 1 · The HEARD Framework',
          },
        ],
      },
    },
    {
      code: 'LND-DEP-205',
      title: 'Loan and Deposit Fundamentals',
      description: 'Core retail banking product concepts covering savings/term deposits, interest compounding, secured vs. unsecured loans, and responsible lending disclosures.',
      category: CourseCategory.LOAN_AND_DEPOSIT_FUNDAMENTALS,
      isMandatory: false,
      durationMinutes: 85,
      passScore: 70,
      difficulty: 'Intermediate',
      thumbnailColor: '#244178',
      trainerId,
      objectives: [
        'Compare demand deposits and fixed-term deposits.',
        'Differentiate secured and unsecured credit facilities.',
        'Understand Debt-to-Income (DTI) ratio concepts in demo scenarios.',
      ],
      modules: [
        {
          title: 'Module 1: Deposit Products & Interest',
          description: 'Demand, recurring, and fixed deposit mechanics.',
          lessons: [
            {
              title: 'Understanding Deposits & Secured Credit',
              type: LessonContentType.ARTICLE,
              duration: 25,
              body: `## Retail Deposits & Lending Basics\n\n- **Demand Deposits (Savings/Current):** High liquidity, variable interest for savings, daily banking convenience.\n- **Term Deposits (Fixed/Recurring):** Committed maturity period with predictable returns; premature withdrawal may incur a penalty.\n- **Secured Loans:** Backed by collateral (e.g., home mortgage or vehicle loan), generally carrying lower rates.\n- **Unsecured Loans:** Granted without collateral based on repayment capacity and creditworthiness.\n\n> **Demo Note:** All underwriting examples are purely conceptual; AI does not evaluate real loan applications.`,
            },
          ],
        },
      ],
      assessment: {
        title: 'Loans & Deposits Fundamentals Quiz',
        description: 'Validate foundational product knowledge for retail staff.',
        questions: [
          {
            prompt: 'Which loan type is backed by collateral such as a residential property or vehicle?',
            options: ['Unsecured personal loan', 'Secured loan', 'Gift card balance', 'Checking overdraft'],
            correctIndex: 1,
            explanation: 'Secured loans pledge collateral to reduce lender credit risk.',
            sourceRef: 'LND-DEP-205 · Module 1 · Understanding Deposits & Secured Credit',
          },
          {
            prompt: 'What typically distinguishes a fixed-term deposit from a savings account?',
            options: ['No maturity period', 'A committed lock-in period with a fixed predictable rate', 'Unlimited branch teller withdrawals without penalty', 'Cannot earn interest'],
            correctIndex: 1,
            explanation: 'Term deposits trade immediate liquidity for predictable fixed-rate returns over a defined tenor.',
            sourceRef: 'LND-DEP-205 · Module 1 · Understanding Deposits & Secured Credit',
          },
        ],
      },
    },
    {
      code: 'REG-CMP-302',
      title: 'Regulatory and Compliance Training',
      description: 'Governance, ethical conduct, conflict-of-interest disclosures, whistleblowing protections, and fair-treatment compliance frameworks.',
      category: CourseCategory.REGULATORY_AND_COMPLIANCE,
      isMandatory: true,
      durationMinutes: 65,
      passScore: 75,
      difficulty: 'Intermediate',
      thumbnailColor: '#355795',
      complianceTag: 'REG-ANNUAL-2026',
      trainerId,
      objectives: [
        'Recognize and declare potential conflicts of interest.',
        'Use confidential whistleblower escalation channels safely.',
        'Understand audit readiness and record retention.',
      ],
      modules: [
        {
          title: 'Module 1: Ethics & Governance',
          description: 'Code of conduct, gifts policy, and whistleblowing.',
          lessons: [
            {
              title: 'Conflicts of Interest & Speak-Up Culture',
              type: LessonContentType.ARTICLE,
              duration: 20,
              body: `## Regulatory Integrity & Code of Conduct\n\nEmployees must always act in the best interest of clients and the institution.\n\n- **Conflict Declaration:** Any outside business relationship, family vendor tie, or gift exceeding policy limits must be declared to Compliance.\n- **Whistleblowing Protection:** Employees who report suspected misconduct in good faith through confidential channels are strictly protected against retaliation.\n- **Record Integrity:** Never alter, backdate, or conceal compliance records during internal or regulatory reviews.`,
            },
          ],
        },
      ],
      assessment: {
        title: 'Regulatory & Ethics Compliance Quiz',
        description: 'Confirm understanding of ethical conduct and conflict-of-interest rules.',
        questions: [
          {
            prompt: 'When an employee identifies a potential conflict of interest with a vendor, what should they do?',
            options: ['Keep it private to avoid delays', 'Declare it formally to Compliance for review', 'Approve the contract anyway', 'Ask the vendor to handle it'],
            correctIndex: 1,
            explanation: 'Timely disclosure allows Compliance to apply appropriate safeguards or recusal.',
            sourceRef: 'REG-CMP-302 · Module 1 · Conflicts of Interest',
          },
          {
            prompt: 'What protection applies to staff who report suspected misconduct in good faith?',
            options: ['Automatic reassignment', 'Strict protection from retaliation under whistleblowing policy', 'No policy exists', 'Immediate public disclosure of identity'],
            correctIndex: 1,
            explanation: 'Confidential speak-up channels protect good-faith reporters from retaliation.',
            sourceRef: 'REG-CMP-302 · Module 1 · Conflicts of Interest',
          },
        ],
      },
    },
    {
      code: 'DPR-INF-303',
      title: 'Data Privacy and Information Security',
      description: 'Protecting sensitive customer and employee data through least-privilege access, encryption hygiene, clean-desk standards, and breach reporting.',
      category: CourseCategory.DATA_PRIVACY_AND_INFOSEC,
      isMandatory: true,
      durationMinutes: 55,
      passScore: 75,
      difficulty: 'Intermediate',
      thumbnailColor: '#0d9488',
      complianceTag: 'PRIVACY-MANDATORY-2026',
      trainerId: secTrainerId,
      objectives: [
        'Classify public, internal, confidential, and restricted data.',
        'Apply least-privilege access and clean-desk controls.',
        'Escalate potential data leaks within the incident window.',
      ],
      modules: [
        {
          title: 'Module 1: Data Classification & Handling',
          description: 'Safe storage, sharing, and breach notification rules.',
          lessons: [
            {
              title: 'Least Privilege & Data Breach Response',
              type: LessonContentType.ARTICLE,
              duration: 20,
              body: `## Protecting Personally Identifiable Information (PII)\n\nBank staff handle sensitive personal and financial records that require rigorous confidentiality.\n\n1. **Least Privilege:** Access only the customer records strictly necessary for your assigned job role.\n2. **Data Minimization:** Do not export customer lists to spreadsheets, personal drives, or unsecured messaging tools.\n3. **Clean Desk & Printing:** Collect printed confidential pages immediately and dispose of unneeded drafts via cross-cut shredders.\n4. **Breach Escalation:** Accidentally emailing a document to the wrong recipient is a reportable privacy event—notify the Data Privacy Officer immediately.`,
            },
          ],
        },
      ],
      assessment: {
        title: 'Data Privacy & InfoSec Quiz',
        description: 'Validate safe PII handling and privacy breach escalation protocols.',
        questions: [
          {
            prompt: 'What does the principle of "least privilege" require?',
            options: ['Every employee can read all bank records', 'Users receive only the minimum data access needed for their role', 'Managers share one admin password', 'No passwords are used internally'],
            correctIndex: 1,
            explanation: 'Least privilege shrinks exposure by restricting access strictly to job requirements.',
            sourceRef: 'DPR-INF-303 · Module 1 · Least Privilege & Data Breach Response',
          },
          {
            prompt: 'If you accidentally email a confidential customer report to the wrong external recipient, what should you do?',
            options: ['Hope they delete it silently', 'Notify the Data Privacy Officer and Security team immediately', 'Delete your Sent folder and say nothing', 'Wait until the annual audit'],
            correctIndex: 1,
            explanation: 'Rapid escalation allows timely containment and regulatory assessment.',
            sourceRef: 'DPR-INF-303 · Module 1 · Least Privilege & Data Breach Response',
          },
        ],
      },
    },
  ];

  const courseMap = new Map<string, string>();
  const assessmentMap = new Map<string, string>();
  const lessonIdsByCourse = new Map<string, string[]>();

  for (const c of coursesSeed) {
    const course = await prisma.course.upsert({
      where: { code: c.code },
      update: {
        title: c.title,
        description: c.description,
        category: c.category,
        status: CourseStatus.PUBLISHED,
        isMandatory: c.isMandatory,
        durationMinutes: c.durationMinutes,
        passScore: c.passScore,
        difficulty: c.difficulty,
        thumbnailColor: c.thumbnailColor,
        complianceTag: c.complianceTag,
        objectives: c.objectives,
        trainerId: c.trainerId,
      },
      create: {
        code: c.code,
        title: c.title,
        description: c.description,
        category: c.category,
        status: CourseStatus.PUBLISHED,
        isMandatory: c.isMandatory,
        durationMinutes: c.durationMinutes,
        passScore: c.passScore,
        difficulty: c.difficulty,
        thumbnailColor: c.thumbnailColor,
        complianceTag: c.complianceTag,
        objectives: c.objectives,
        trainerId: c.trainerId,
      },
    });
    courseMap.set(c.code, course.id);

    const lessonIds: string[] = [];
    for (let mIdx = 0; mIdx < c.modules.length; mIdx++) {
      const m = c.modules[mIdx];
      const mod = await prisma.courseModule.upsert({
        where: { courseId_orderIndex: { courseId: course.id, orderIndex: mIdx + 1 } },
        update: { title: m.title, description: m.description },
        create: { courseId: course.id, title: m.title, description: m.description, orderIndex: mIdx + 1 },
      });
      for (let lIdx = 0; lIdx < m.lessons.length; lIdx++) {
        const l = m.lessons[lIdx];
        const les = await prisma.lesson.upsert({
          where: { moduleId_orderIndex: { moduleId: mod.id, orderIndex: lIdx + 1 } },
          update: { title: l.title, contentType: l.type, contentBody: l.body, resourceUrl: l.resourceUrl ?? null, durationMinutes: l.duration },
          create: { moduleId: mod.id, title: l.title, contentType: l.type, contentBody: l.body, resourceUrl: l.resourceUrl ?? null, durationMinutes: l.duration, orderIndex: lIdx + 1 },
        });
        lessonIds.push(les.id);
      }
    }
    lessonIdsByCourse.set(c.code, lessonIds);

    const existingAssessment = await prisma.assessment.findFirst({ where: { courseId: course.id } });
    if (!existingAssessment) {
      const assessment = await prisma.assessment.create({
        data: {
          courseId: course.id,
          title: c.assessment.title,
          description: c.assessment.description,
          timeLimitMinutes: 20,
          passScore: c.passScore,
          maxAttempts: 3,
          isPublished: true,
        },
      });
      assessmentMap.set(c.code, assessment.id);
      for (const q of c.assessment.questions) {
        await prisma.question.create({
          data: {
            assessmentId: assessment.id,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            sourceRef: q.sourceRef,
            points: 1,
            status: QuestionStatus.APPROVED,
            isAiGenerated: false,
          },
        });
      }
    } else {
      assessmentMap.set(c.code, existingAssessment.id);
    }
  }

  // Add 2 AI-generated draft questions for trainer approval demo
  const kycAssessmentId = assessmentMap.get('KYC-AWR-201');
  if (kycAssessmentId) {
    const existingDraft = await prisma.question.findFirst({
      where: { assessmentId: kycAssessmentId, status: QuestionStatus.DRAFT },
    });
    if (!existingDraft) {
      await prisma.question.createMany({
        data: [
          {
            assessmentId: kycAssessmentId,
            prompt: '[AI Draft] In the demo KYC framework, what refresh cycle applies to Medium-Risk SME profiles?',
            options: ['Every 2 years', 'Every 5 years', 'Every 8 years', 'Every 20 years'],
            correctIndex: 2,
            explanation: 'Medium-risk accounts in the curriculum undergo periodic KYC refresh every 8 years.',
            sourceRef: 'KYC-AWR-201 · Module 1 · CDD vs. EDD',
            isAiGenerated: true,
            status: QuestionStatus.DRAFT,
          },
          {
            assessmentId: kycAssessmentId,
            prompt: '[AI Draft] Which customer action confirms the purpose of opening an account?',
            options: ['Skipping onboarding forms', 'Customer Due Diligence (CDD) profiling', 'Ignoring residential proof', 'Anonymous deposits'],
            correctIndex: 1,
            explanation: 'CDD establishes customer identity, purpose, and expected account activity.',
            sourceRef: 'KYC-AWR-201 · Module 1 · CDD vs. EDD',
            isAiGenerated: true,
            status: QuestionStatus.DRAFT,
          },
        ],
      });
    }
  }

  // 7. Enrollments, Lesson Progress, Submissions & Certificates
  const now = new Date();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86400000);

  const employeeEmails = [
    'employee@banksmart.demo',
    'divya.patel@banksmart.demo',
    'rahul.verma@banksmart.demo',
    'neha.kapoor@banksmart.demo',
    'arjun.das@banksmart.demo',
    'pooja.joshi@banksmart.demo',
    'siddharth.n@banksmart.demo',
    'kavita.sen@banksmart.demo',
  ];

  const mandatoryCodes = ['BNK-OPS-101', 'KYC-AWR-201', 'AML-AWR-202', 'CYB-SEC-301', 'REG-CMP-302', 'DPR-INF-303'];
  const allCodes = Array.from(courseMap.keys());

  for (let i = 0; i < employeeEmails.length; i++) {
    const email = employeeEmails[i];
    const uid = userMap.get(email)!;
    for (let j = 0; j < allCodes.length; j++) {
      const code = allCodes[j];
      const cid = courseMap.get(code)!;
      const isMandatory = mandatoryCodes.includes(code);

      // Assign all mandatory + 1-2 electives per employee
      if (!isMandatory && (i + j) % 2 === 1) continue;

      let status: EnrollmentStatus = EnrollmentStatus.ASSIGNED;
      let progress = 0;
      let dueDate = daysFromNow(14 + j * 5);
      let completedAt: Date | null = null;
      let startedAt: Date | null = null;

      if ((i === 0 && (code === 'BNK-OPS-101' || code === 'KYC-AWR-201')) ||
          (i === 1 && j < 4) ||
          (i === 2 && j < 2) ||
          (i === 3 && j < 5) ||
          (i === 4 && j < 3) ||
          (i === 7 && j < 4)) {
        status = EnrollmentStatus.COMPLETED;
        progress = 100;
        startedAt = daysFromNow(-20);
        completedAt = daysFromNow(-3 - j);
      } else if ((i === 0 && code === 'AML-AWR-202') || (i === 5 && j < 2)) {
        status = EnrollmentStatus.OVERDUE;
        progress = 35;
        startedAt = daysFromNow(-18);
        dueDate = daysFromNow(-4);
      } else if ((i + j) % 3 === 0) {
        status = EnrollmentStatus.IN_PROGRESS;
        progress = 50;
        startedAt = daysFromNow(-7);
      }

      await prisma.enrollment.upsert({
        where: { userId_courseId: { userId: uid, courseId: cid } },
        update: { status, progressPercent: progress, dueDate, completedAt, startedAt, isMandatory },
        create: {
          userId: uid,
          courseId: cid,
          assignedById: adminId,
          status,
          progressPercent: progress,
          dueDate,
          completedAt,
          startedAt,
          isMandatory,
        },
      });

      const lessons = lessonIdsByCourse.get(code) ?? [];
      if (status === EnrollmentStatus.COMPLETED) {
        for (const lid of lessons) {
          await prisma.lessonProgress.upsert({
            where: { userId_lessonId: { userId: uid, lessonId: lid } },
            update: { completed: true, completedAt: completedAt ?? now, watchSeconds: 900 },
            create: { userId: uid, lessonId: lid, completed: true, completedAt: completedAt ?? now, watchSeconds: 900 },
          });
        }
        // Create passing submission & certificate
        const aId = assessmentMap.get(code)!;
        const existingSub = await prisma.submission.findFirst({ where: { userId: uid, assessmentId: aId } });
        const score = 80 + ((i * 7 + j * 5) % 21);
        if (!existingSub) {
          await prisma.submission.create({
            data: {
              assessmentId: aId,
              userId: uid,
              answers: { autoSeeded: true },
              score,
              correctCount: 4,
              totalQuestions: 4,
              passed: true,
              attemptNumber: 1,
              durationSec: 420,
              submittedAt: completedAt ?? now,
            },
          });
        }
        const certNum = `BS-2026-${code.slice(0, 3)}-${1000 + i * 10 + j}`;
        const vCode = `VRF-${code.slice(0, 3)}${i}${j}X926`;
        await prisma.certificate.upsert({
          where: { userId_courseId: { userId: uid, courseId: cid } },
          update: {},
          create: {
            certificateNumber: certNum,
            userId: uid,
            courseId: cid,
            score,
            issuedAt: completedAt ?? now,
            expiresAt: daysFromNow(365),
            verificationCode: vCode,
          },
        });
      } else if (status === EnrollmentStatus.IN_PROGRESS && lessons.length > 0) {
        await prisma.lessonProgress.upsert({
          where: { userId_lessonId: { userId: uid, lessonId: lessons[0] } },
          update: { completed: true, completedAt: daysFromNow(-2), watchSeconds: 450 },
          create: { userId: uid, lessonId: lessons[0], completed: true, completedAt: daysFromNow(-2), watchSeconds: 450 },
        });
      }
    }
  }

  // Add one lower-score failed submission for employee demo so Skill Gap Analysis lights up realistically
  const empId = userMap.get('employee@banksmart.demo')!;
  const amlAssessmentId = assessmentMap.get('AML-AWR-202')!;
  const existingEmpFail = await prisma.submission.findFirst({ where: { userId: empId, assessmentId: amlAssessmentId, passed: false } });
  if (!existingEmpFail) {
    await prisma.submission.create({
      data: {
        assessmentId: amlAssessmentId,
        userId: empId,
        answers: { '0': 0, '1': 1, '2': 0, '3': 1 },
        score: 50,
        correctCount: 2,
        totalQuestions: 4,
        passed: false,
        attemptNumber: 1,
        durationSec: 360,
        submittedAt: daysFromNow(-2),
      },
    });
  }

  // 8. Notifications
  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: empId,
          senderId: adminId,
          type: NotificationType.COMPLIANCE_ALERT,
          title: 'Overdue Mandatory Training: AML Awareness',
          message: 'Your AML Awareness & Suspicious Activity Reporting module is overdue. Please complete and retake the assessment promptly.',
          link: `/courses/${courseMap.get('AML-AWR-202')}`,
        },
        {
          userId: empId,
          senderId: trainerId,
          type: NotificationType.CERTIFICATE_ISSUED,
          title: 'Certificate Issued: KYC Awareness',
          message: 'Congratulations! You passed KYC Awareness & Customer Due Diligence and your certificate is ready for download.',
          link: '/certificates',
        },
        {
          userId: userMap.get('manager@banksmart.demo')!,
          senderId: adminId,
          type: NotificationType.REMINDER,
          title: 'Monthly Branch Compliance Summary',
          message: 'Tech Corridor Branch (BLR-002) has 1 overdue mandatory AML enrollment requiring follow-up.',
          link: '/reports',
        },
        {
          userId: trainerId,
          senderId: superAdminId,
          type: NotificationType.INFO,
          title: '2 AI Quiz Drafts Awaiting Review',
          message: 'KYC Awareness has 2 AI-generated draft questions pending human trainer approval before publishing.',
          link: `/courses/${courseMap.get('KYC-AWR-201')}`,
        },
        {
          userId: adminId,
          senderId: superAdminId,
          type: NotificationType.INFO,
          title: 'Q4 Compliance Cycle Active',
          message: 'All 6 mandatory banking compliance courses are published across 4 branches.',
          link: '/reports',
        },
      ],
    });
  }

  // 9. Audit Logs
  const existingAudit = await prisma.auditLog.count();
  if (existingAudit === 0) {
    await prisma.auditLog.createMany({
      data: [
        { actorId: superAdminId, action: 'SYSTEM_SEED', entityType: 'Platform', summary: 'Initialized BankSmart LMS synthetic demo environment with 4 branches and 8 banking courses.' },
        { actorId: adminId, action: 'ENROLLMENT_BULK_ASSIGN', entityType: 'Enrollment', summary: 'Assigned mandatory KYC & AML compliance courses to all active branch employees.' },
        { actorId: trainerId, action: 'COURSE_PUBLISHED', entityType: 'Course', entityId: courseMap.get('KYC-AWR-201'), summary: 'Published KYC Awareness & Customer Due Diligence (KYC-AWR-201).' },
        { actorId: trainerId, action: 'AI_QUIZ_DRAFTED', entityType: 'Assessment', entityId: kycAssessmentId, summary: 'Generated 2 draft MCQ questions via AI Quiz Generator (awaiting trainer approval).' },
        { actorId: empId, action: 'CERTIFICATE_ISSUED', entityType: 'Certificate', summary: 'Issued KYC Awareness completion certificate to Karthik Sharma (EMP-1005).' },
      ],
    });
  }

  // 10. Sample AI Interaction
  const existingAI = await prisma.aIInteraction.count();
  if (existingAI === 0) {
    await prisma.aIInteraction.create({
      data: {
        userId: empId,
        courseId: courseMap.get('KYC-AWR-201'),
        interactionType: AIInteractionType.ASSISTANT_CHAT,
        prompt: 'When is Enhanced Due Diligence (EDD) required?',
        response: 'Based on your authorized course **KYC Awareness & Customer Due Diligence (KYC-AWR-201)**, Enhanced Due Diligence (EDD) is required for high-risk profiles such as complex corporate structures, politically exposed profiles, or high-value cash-intensive businesses, with a periodic refresh every 2 years in the demo curriculum. Real KYC determinations must always be made by authorized human compliance officers.',
        sources: [{ courseCode: 'KYC-AWR-201', title: 'CDD vs. EDD: Risk-Based Onboarding', module: 'Module 1: Principles of Know Your Customer' }],
        provider: 'demo',
      },
    });
  }

  // 11. Platform Settings
  const settingsData = [
    { key: 'bank_name', value: 'BankSmart National Bank (Demo)', category: 'general', description: 'Display name of the institution across certificates and headers' },
    { key: 'compliance_default_due_days', value: '30', category: 'compliance', description: 'Default days allowed to complete mandatory compliance courses' },
    { key: 'certificate_validity_months', value: '12', category: 'compliance', description: 'Default validity duration for issued training certificates' },
    { key: 'default_pass_score', value: '75', category: 'assessments', description: 'Default passing percentage threshold for new assessments' },
    { key: 'ai_demo_mode_enabled', value: 'true', category: 'ai', description: 'Enable grounded curriculum demo mode when external LLM key is absent' },
    { key: 'ai_require_human_approval', value: 'true', category: 'ai', description: 'Require trainer approval before AI-generated quiz questions publish' },
    { key: 'session_timeout_hours', value: '8', category: 'security', description: 'JWT session expiry window in hours' },
    { key: 'audit_logging_enabled', value: 'true', category: 'security', description: 'Record critical administrative and compliance actions in Audit Logs' },
  ];
  for (const s of settingsData) {
    await prisma.platformSetting.upsert({
      where: { key: s.key },
      update: s,
      create: s,
    });
  }

  console.log('BankSmart LMS seed completed successfully.');
  console.log(`Demo password for all seeded accounts: ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
