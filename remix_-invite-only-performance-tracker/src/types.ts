export enum UserRole {
  ADMIN = "ADMIN",
  MEMBER = "MEMBER"
}

export interface PermissionSet {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  export: boolean;
  manage: boolean;
}

export interface ModulePermissions {
  profiles: PermissionSet;
  projects: PermissionSet;
  products: PermissionSet;
  components: PermissionSet;
  tools: PermissionSet;
  tasks: PermissionSet;
  documents: PermissionSet;
}

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isApproved: boolean;
  isSuspended: boolean;
  isActive?: boolean; // account active status representation
  createdAt: string;
  permissions?: ModulePermissions;
}

export interface UserProfile {
  userId: string;
  bio: string;
  location: string;
  skills: string[];
  expertise: string;
  experienceNotes: string;
  interests: string[];
  github?: string;
  linkedin?: string;
  portfolio?: string;
  website?: string;
  twitter?: string;
  avatarUrl?: string;
}

export interface Project {
  id: string;
  name: string;
  category: "academic" | "experimental";
  description: string;
  status: "Planned" | "In Progress" | "Completed" | "On Hold" | "Archived";
  priority: "Low" | "Medium" | "High";
  startDate: string;
  endDate: string;
  skillsUsed: string[];
  attachments: string[];
  notes: string;
  progressPercentage: number;
  authorId: string;
  authorName: string;
  createdAt: string;
  comments: ProjectComment[];
}

export interface ProjectComment {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  type: "collaborative" | "client";
  description: string;
  clientName?: string;
  teamMembers: string[];
  status: "Idea" | "In Development" | "Beta" | "Launched" | "Maintenance";
  budget: number;
  revenue: number;
  deliveryDate?: string;
  technologiesUsed: string[];
  authorId: string;
  authorName: string;
  createdAt: string;
  milestones: ProductMilestone[];
}

export interface ProductMilestone {
  id: string;
  title: string;
  dueDate: string;
  isCompleted: boolean;
}

export interface InventoryComponent {
  id: string;
  name: string;
  category: string;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  supplier: string;
  purchaseDate: string;
  notes: string;
  updatedAt: string;
}

export interface ToolItem {
  id: string;
  name: string;
  category: string;
  description: string;
  officialLink: string;
  usageNotes: string;
  licenseType: string;
  updatedAt: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  priority: "Low" | "Medium" | "High";
  dueDate: string;
  assignedUserId?: string;
  assignedUserName?: string;
  status: "Pending" | "In Progress" | "Completed" | "Cancelled";
  recurringType: "None" | "Daily" | "Weekly" | "Monthly";
  authorId: string;
  authorName: string;
  createdAt: string;
  comments: TaskComment[];
  attachments: string[];
  emailReminderSent?: boolean;
}

export interface DocumentVersion {
  version: string;
  updatedBy: string;
  updatedAt: string;
  notes: string;
}

export interface DocumentComment {
  id: string;
  userName: string;
  content: string;
  createdAt: string;
}

export interface DocumentVaultItem {
  id: string;
  name: string;
  category: string;
  folderPath: string; // Folder directory target, e.g. "root", "firmware"
  authorizedRole: UserRole;
  currentVersion: string;
  fileSize: string;
  downloadLink: string;
  notes: string;
  createdAt: string;
  comments: DocumentComment[];
  versions: DocumentVersion[];
  isFavorite?: boolean;
  isArchived?: boolean;
}

export interface DocumentItem {
  id: string;
  name: string;
  description: string;
  skillCategory: string;
  tags: string[];
  uploadDate: string;
  uploadedBy: string;
  uploadedByName: string;
  fileType: string;
  fileSize: string;
  downloadUrl: string;
  isFavorite: boolean;
  isArchived: boolean;
}

export interface InviteCode {
  code: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface Invitation {
  id: string;
  code: string;
  role: UserRole;
  isUsed: boolean;
  usedByUsername?: string;
  createdBy: string;
  expiresAt: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  category: string;
  details: string;
  userId: string;
  username: string;
  userName?: string; // support username and userName for components
  ip: string;
  timestamp: string;
  isSuccess: boolean;
}

export interface AppSettings {
  enforceMFA: boolean;
  modulePermissions: {
    components: boolean;
    tools: boolean;
    documents: boolean;
  };
}

export interface SystemSettings {
  brandingName: string;
  logoUrl: string;
  emailTemplatesEnabled: boolean;
  notificationSettingsEnabled: boolean;
  securitySettingsEnabled: boolean;
  disabledModules: string[];
}
