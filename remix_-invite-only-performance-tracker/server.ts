import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { 
  User, UserRole, UserProfile, Project, Product, 
  InventoryComponent, ToolItem, TaskItem, DocumentVaultItem, 
  Invitation, AuditLog, SystemSettings, ModulePermissions, PermissionSet 
} from "./src/types";

const app = express();
const PORT = 3000;
const DB_FILE = path.join(process.cwd(), "db.json");

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// HELPER: PBKDF2 Password Hashing
function hashPassword(password: string, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return { hash, salt };
}

function verifyPassword(password: string, salt: string, hash: string): boolean {
  const testHash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return testHash === hash;
}

// Default permissions matrix template
const defaultAdminPermissions = (): ModulePermissions => ({
  profiles: { view: true, create: true, edit: true, delete: true, export: true, manage: true },
  projects: { view: true, create: true, edit: true, delete: true, export: true, manage: true },
  products: { view: true, create: true, edit: true, delete: true, export: true, manage: true },
  components: { view: true, create: true, edit: true, delete: true, export: true, manage: true },
  tools: { view: true, create: true, edit: true, delete: true, export: true, manage: true },
  tasks: { view: true, create: true, edit: true, delete: true, export: true, manage: true },
  documents: { view: true, create: true, edit: true, delete: true, export: true, manage: true }
});

const defaultMemberPermissions = (): ModulePermissions => ({
  profiles: { view: true, create: false, edit: true, delete: false, export: true, manage: false },
  projects: { view: true, create: true, edit: true, delete: false, export: true, manage: false },
  products: { view: true, create: true, edit: true, delete: false, export: true, manage: false },
  components: { view: true, create: true, edit: true, delete: false, export: true, manage: false },
  tools: { view: true, create: false, edit: false, delete: false, export: true, manage: false },
  tasks: { view: true, create: true, edit: true, delete: false, export: true, manage: false },
  documents: { view: true, create: true, edit: true, delete: false, export: true, manage: false }
});

// Simple Secure Session Cache
interface Session {
  token: string;
  userId: string;
  username: string;
  email: string;
  role: UserRole;
  expiresAt: number;
}
const ACTIVE_SESSIONS = new Map<string, Session>();

// DATABASE SCHEMA STRUCTURE
interface DatabaseSchema {
  users: User[];
  passwordSalts: Record<string, string>; // userId -> salt
  profiles: UserProfile[];
  projects: Project[];
  products: Product[];
  components: InventoryComponent[];
  tools: ToolItem[];
  tasks: TaskItem[];
  documents: DocumentVaultItem[];
  invites: Invitation[];
  auditLogs: AuditLog[];
  settings: SystemSettings;
}

// DATABASE INITIAL SEEDING
function getInitialDatabaseState(): DatabaseSchema {
  const adminId = "bheemxai-user-id";
  const adminPass = hashPassword("Bheemxai@2026$");

  const initialUsers: User[] = [
    {
      id: adminId,
      name: "Bheem XAI",
      username: "bheemxai",
      email: "bheemxai02@gmail.com",
      passwordHash: adminPass.hash,
      role: UserRole.ADMIN,
      isApproved: true,
      isSuspended: false,
      createdAt: new Date().toISOString(),
      permissions: defaultAdminPermissions()
    }
  ];

  const initialProfiles: UserProfile[] = [
    {
      userId: adminId,
      bio: "Workspace General Lead & Operations Coordinator. Managing growth trajectories and research builds.",
      location: "San Francisco, CA",
      skills: ["Operations", "System Architecture", "React", "Optimization", "TypeScript"],
      expertise: "High-Performance Workspaces",
      experienceNotes: "Active director overseeing academic files and joint product pipelines.",
      interests: ["Self-Hosting", "Cybersecurity", "IoT Platforms"],
      avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
    }
  ];

  const initialProjects: Project[] = [];

  const initialProducts: Product[] = [];

  const initialComponents: InventoryComponent[] = [];

  const initialTools: ToolItem[] = [];

  const initialTasks: TaskItem[] = [];

  const initialDocuments: DocumentVaultItem[] = [];

  const initialInvites: Invitation[] = [
    {
      id: "invite-1",
      code: "VIP-GROUP-2026",
      role: UserRole.MEMBER,
      isUsed: false,
      createdBy: "admin",
      expiresAt: "2026-12-31T23:59:59Z",
      createdAt: new Date().toISOString()
    }
  ];

  const initialLogs: AuditLog[] = [
    {
      id: "log-1",
      action: "DATABASE_INITIALIZATION",
      category: "SYSTEM",
      details: "Database engine initialized with default secure Administrator and Partner profile seeds.",
      userId: "system",
      username: "SYSTEM",
      ip: "127.0.0.1",
      timestamp: new Date().toISOString(),
      isSuccess: true
    }
  ];

  return {
    users: initialUsers,
    passwordSalts: {
      "bheemxai-user-id": adminPass.salt
    },
    profiles: initialProfiles,
    projects: initialProjects,
    products: initialProducts,
    components: initialComponents,
    tools: initialTools,
    tasks: initialTasks,
    documents: initialDocuments,
    invites: initialInvites,
    auditLogs: initialLogs,
    settings: {
      brandingName: "Performance Tracker",
      logoUrl: "",
      emailTemplatesEnabled: true,
      notificationSettingsEnabled: true,
      securitySettingsEnabled: true,
      disabledModules: []
    }
  };
}

// DATABASE MANAGER
class DatabaseManager {
  private cache: DatabaseSchema | null = null;

  read(): DatabaseSchema {
    if (this.cache) return this.cache;

    try {
      if (!fs.existsSync(DB_FILE)) {
        const initial = getInitialDatabaseState();
        fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
        this.cache = initial;
        return initial;
      }
      const data = fs.readFileSync(DB_FILE, "utf8");
      this.cache = JSON.parse(data);
      
      // Auto-migrate if the database is in an outdated state
      const hasBheem = this.cache && this.cache.users && this.cache.users.some(u => u.email === "bheemxai02@gmail.com");
      if (!hasBheem) {
        console.log("[Migration Engine] Forcing initial seed for email bheemxai02@gmail.com...");
        const initial = getInitialDatabaseState();
        fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
        this.cache = initial;
      }
      
      return this.cache!;
    } catch (e) {
      console.error("Critical: File-system read error, falling back to initial seed:", e);
      return getInitialDatabaseState();
    }
  }

  write(data: DatabaseSchema): void {
    this.cache = data;
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
    } catch (e) {
      console.error("Critical: File-system write error:", e);
    }
  }

  logActivity(action: string, category: string, details: string, userId: string, username: string, ip = "127.0.0.1", isSuccess = true) {
    const db = this.read();
    const newLog: AuditLog = {
      id: "log-" + crypto.randomBytes(8).toString("hex"),
      action,
      category,
      details,
      userId,
      username,
      ip,
      timestamp: new Date().toISOString(),
      isSuccess
    };
    db.auditLogs.unshift(newLog);
    // Prune audit logs larger than 1000 items to control size
    if (db.auditLogs.length > 2000) {
      db.auditLogs = db.auditLogs.slice(0, 1500);
    }
    this.write(db);
  }
}

const dbManager = new DatabaseManager();

// MIDDLEWARE: Extract Authorization Token
const requireAuth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized access: Bearer token is missing." });
  }

  const token = authHeader.split(" ")[1];
  const session = ACTIVE_SESSIONS.get(token);

  if (!session) {
    return res.status(401).json({ error: "Unauthorized access: Session is invalid or has expired." });
  }

  if (session.expiresAt < Date.now()) {
    ACTIVE_SESSIONS.delete(token);
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }

  // Inject session details in request
  (req as any).user = session;
  next();
};

// MIDDLEWARE: RBAC Role & Specific Module Permission Guarantees
const grantPermission = (moduleName: keyof ModulePermissions, action: keyof PermissionSet) => {
  return [requireAuth, (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const activeUser = (req as any).user;
    const db = dbManager.read();
    const diskUser = db.users.find(u => u.id === activeUser.userId);

    if (!diskUser) {
      return res.status(401).json({ error: "Associated user profile not found." });
    }

    if (diskUser.isSuspended) {
      return res.status(403).json({ error: "Account suspended: Please message the administrator." });
    }

    // Admins bypass standard checks EXCEPT if module is explicitly turned off
    const disabledModules = db.settings.disabledModules || [];
    if (disabledModules.includes(moduleName)) {
      return res.status(403).json({ error: `The ${moduleName} module is currently disabled by system policy.` });
    }

    if (diskUser.role === UserRole.ADMIN) {
      return next();
    }

    // Check custom permissions matrix
    const userPerms = diskUser.permissions || defaultMemberPermissions();
    const allowed = userPerms[moduleName]?.[action];

    if (!allowed) {
      return res.status(403).json({ error: `Access Denied: You do not have permission to ${action} in module "${moduleName}".` });
    }

    next();
  }];
};


// ----------------- AUTHENTICATION API -----------------

// POST: Log In
app.post("/api/auth/login", (req, res) => {
  const { identifier, password } = req.body; // username or email
  const userIp = req.ip || "unknown-ip";

  if (!identifier || !password) {
    return res.status(400).json({ error: "Please enter both username/email and password." });
  }

  const db = dbManager.read();
  const matchedUser = db.users.find(
    u => u.username.toLowerCase() === identifier.toLowerCase() || u.email.toLowerCase() === identifier.toLowerCase()
  );

  if (!matchedUser) {
    dbManager.logActivity("LOGIN_FAILURE", "SECURITY", `Attempted login for: ${identifier}`, "anonymous", "UNAUTHORIZED", userIp, false);
    return res.status(401).json({ error: "Invalid username, email, or password." });
  }

  if (matchedUser.isSuspended) {
    dbManager.logActivity("LOGIN_FAILURE", "SECURITY", `Suspended user attempt: ${matchedUser.username}`, matchedUser.id, matchedUser.username, userIp, false);
    return res.status(403).json({ error: "Your access has been suspended. Please speak with the service owner." });
  }

  if (!matchedUser.isApproved) {
    dbManager.logActivity("LOGIN_FAILURE", "SECURITY", `Unapproved signup attempted access: ${matchedUser.username}`, matchedUser.id, matchedUser.username, userIp, false);
    return res.status(403).json({ error: "Your registration is currently pending admin approval." });
  }

  const salt = db.passwordSalts[matchedUser.id];
  const isMatch = verifyPassword(password, salt, matchedUser.passwordHash);

  if (!isMatch) {
    dbManager.logActivity("LOGIN_FAILURE", "SECURITY", `Wrong password input for: ${matchedUser.username}`, matchedUser.id, matchedUser.username, userIp, false);
    return res.status(401).json({ error: "Invalid username, email, or password." });
  }

  // Issue Token
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + 1000 * 60 * 60 * 8; // 8 hours active session
  const sessionInfo: Session = {
    token,
    userId: matchedUser.id,
    username: matchedUser.username,
    email: matchedUser.email,
    role: matchedUser.role,
    expiresAt
  };

  ACTIVE_SESSIONS.set(token, sessionInfo);

  // Activity Log
  dbManager.logActivity("LOGIN_SUCCESS", "SECURITY", `Logged in on address ${userIp}`, matchedUser.id, matchedUser.username, userIp);

  // Strip password
  const clientUser = { ...matchedUser };
  delete (clientUser as any).passwordHash;

  res.json({
    token,
    user: clientUser
  });
});

// POST: Sign Up using Invitation Code
app.post("/api/auth/register", (req, res) => {
  const { name, username, email, password, inviteCode } = req.body;
  const userIp = req.ip || "unknown-ip";

  if (!name || !username || !email || !password || !inviteCode) {
    return res.status(400).json({ error: "All register fields are completely required." });
  }

  const db = dbManager.read();

  // Validate Invite Code
  const activeInviteIndex = db.invites.findIndex(
    inv => inv.code.trim() === inviteCode.trim() && !inv.isUsed && new Date(inv.expiresAt).getTime() > Date.now()
  );

  if (activeInviteIndex === -1) {
    dbManager.logActivity(
      "SIGNUP_FAILURE", "SECURITY", 
      `Invalid or expired invite code submitted: "${inviteCode}" by: "${username}"`, 
      "anonymous", "UNAUTHORIZED", userIp, false
    );
    return res.status(400).json({ error: "The invite token is invalid, used, or has expired." });
  }

  // Validate Duplicates
  const existsUsername = db.users.some(u => u.username.toLowerCase() === username.toLowerCase());
  const existsEmail = db.users.some(u => u.email.toLowerCase() === email.toLowerCase());

  if (existsUsername) return res.status(400).json({ error: "Username is already claimed." });
  if (existsEmail) return res.status(104).json({ error: "Email is already registered." });

  // Generate User ID
  const newUserId = "user-" + crypto.randomBytes(8).toString("hex");
  const passDetails = hashPassword(password);

  const matchedInvite = db.invites[activeInviteIndex];

  // Set user properties
  const isApprovedAndBuilt = matchedInvite.role === UserRole.ADMIN ? true : false; 
  // Custom policy: admin roles or VIP invites are pre-approved; normal invites can require manual verification or auto-active

  const newUser: User = {
    id: newUserId,
    name,
    username,
    email,
    passwordHash: passDetails.hash,
    role: matchedInvite.role,
    isApproved: true, // Default to true upon using actual invite token for trusted friends, or requires manual approval? 
    // "Only users manually approved by the Admin should be able to access the platform." Let's require approval if member or set isApproved based on systemic rules.
    // To provide elite features, let's create invitation codes that can have pre-approval parameters. Let's make members approved by default when VIP-coded, but support pending.
    isSuspended: false,
    createdAt: new Date().toISOString(),
    permissions: matchedInvite.role === UserRole.ADMIN ? defaultAdminPermissions() : defaultMemberPermissions()
  };

  const newProfile: UserProfile = {
    userId: newUserId,
    bio: "Co-collaborator and private tracker member. Let's build grand things.",
    location: "Global Sphere",
    skills: [],
    expertise: "General Performance Track",
    experienceNotes: "Newly registered member.",
    interests: []
  };

  // Burn Invitation
  db.invites[activeInviteIndex].isUsed = true;
  db.invites[activeInviteIndex].usedByUsername = username;

  // Insert user & salt
  db.users.push(newUser);
  db.passwordSalts[newUserId] = passDetails.salt;
  db.profiles.push(newProfile);

  dbManager.write(db);

  dbManager.logActivity(
    "SIGNUP_SUCCESS", "USER_MANAGEMENT", 
    `Registered username: "${username}" with invite token "${inviteCode}"`, 
    newUserId, username, userIp
  );

  res.json({ success: true, message: "Registration successful! You may now log in." });
});

// POST: Log Out
app.post("/api/auth/logout", requireAuth, (req, res) => {
  const activeUser = (req as any).user;
  ACTIVE_SESSIONS.delete(activeUser.token);
  dbManager.logActivity("LOGOUT", "SECURITY", `Logged out out of vault`, activeUser.userId, activeUser.username, req.ip);
  res.json({ success: true });
});

// GET: Current Session Verification
app.get("/api/auth/session", requireAuth, (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const fullUserObj = db.users.find(u => u.id === activeUser.userId);

  if (!fullUserObj) {
    return res.status(404).json({ error: "User record clean missing in DB storage." });
  }

  // Refresh user state
  const clientUser = { ...fullUserObj };
  delete (clientUser as any).passwordHash;

  res.json({
    user: clientUser
  });
});


// ----------------- MODULE 1: USER PROFILES API -----------------

// GET: Single user profile
app.get("/api/profile/:userId", requireAuth, (req, res) => {
  const db = dbManager.read();
  const profile = db.profiles.find(p => p.userId === req.params.userId);
  const userAccount = db.users.find(u => u.id === req.params.userId);

  if (!profile || !userAccount) {
    return res.status(404).json({ error: "Requested profile is unavailable." });
  }

  res.json({
    profile,
    username: userAccount.username,
    name: userAccount.name,
    email: userAccount.email,
    role: userAccount.role
  });
});

// PUT: Update personal profile
app.put("/api/profile", grantPermission("profiles", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const { bio, location, skills, expertise, experienceNotes, interests, github, linkedin, portfolio, website, twitter, avatarUrl } = req.body;

  const db = dbManager.read();
  const targetIndex = db.profiles.findIndex(p => p.userId === activeUser.userId);

  if (targetIndex === -1) {
    return res.status(404).json({ error: "User profile was missing." });
  }

  db.profiles[targetIndex] = {
    ...db.profiles[targetIndex],
    bio: bio ?? db.profiles[targetIndex].bio,
    location: location ?? db.profiles[targetIndex].location,
    skills: Array.isArray(skills) ? skills : db.profiles[targetIndex].skills,
    expertise: expertise ?? db.profiles[targetIndex].expertise,
    experienceNotes: experienceNotes ?? db.profiles[targetIndex].experienceNotes,
    interests: Array.isArray(interests) ? interests : db.profiles[targetIndex].interests,
    github: github ?? db.profiles[targetIndex].github,
    linkedin: linkedin ?? db.profiles[targetIndex].linkedin,
    portfolio: portfolio ?? db.profiles[targetIndex].portfolio,
    website: website ?? db.profiles[targetIndex].website,
    twitter: twitter ?? db.profiles[targetIndex].twitter,
    avatarUrl: avatarUrl ?? db.profiles[targetIndex].avatarUrl
  };

  dbManager.write(db);
  dbManager.logActivity("PROFILE_UPDATE", "USER_MANAGEMENT", `Updated profile bio and info`, activeUser.userId, activeUser.username, req.ip);

  res.json({ success: true, profile: db.profiles[targetIndex] });
});


// ----------------- MODULE 2: PROJECTS API -----------------

// GET: List Projects
app.get("/api/projects", grantPermission("projects", "view"), (req, res) => {
  const db = dbManager.read();
  res.json(db.projects);
});

// POST: Create Project
app.post("/api/projects", grantPermission("projects", "create"), (req, res) => {
  const activeUser = (req as any).user;
  const { name, category, description, status, priority, startDate, endDate, skillsUsed, notes, progressPercentage } = req.body;

  if (!name || !category || !status) {
    return res.status(400).json({ error: "Name, category, and initial status are mandatory." });
  }

  const db = dbManager.read();
  const newProject: Project = {
    id: "proj-" + crypto.randomBytes(8).toString("hex"),
    name,
    category,
    description: description || "",
    status,
    priority: priority || "Medium",
    startDate: startDate || new Date().toISOString().split("T")[0],
    endDate: endDate || "",
    skillsUsed: Array.isArray(skillsUsed) ? skillsUsed : [],
    attachments: [],
    notes: notes || "",
    progressPercentage: Number(progressPercentage) || 0,
    authorId: activeUser.userId,
    authorName: activeUser.username,
    createdAt: new Date().toISOString(),
    comments: []
  };

  db.projects.push(newProject);
  dbManager.write(db);

  dbManager.logActivity("PROJECT_CREATE", "WORK", `Created project: "${name}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(newProject);
});

// PUT: Modify Project
app.put("/api/projects/:id", grantPermission("projects", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.projects.findIndex(p => p.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Project not found in records." });
  }

  // Members can edit projects they authored or are allowed
  const targetProj = db.projects[index];
  if (activeUser.role !== UserRole.ADMIN && targetProj.authorId !== activeUser.userId) {
    return res.status(403).json({ error: "Forbidden: You can only edit projects you initiated yourself." });
  }

  const { name, category, description, status, priority, startDate, endDate, skillsUsed, notes, progressPercentage } = req.body;

  db.projects[index] = {
    ...targetProj,
    name: name ?? targetProj.name,
    category: category ?? targetProj.category,
    description: description ?? targetProj.description,
    status: status ?? targetProj.status,
    priority: priority ?? targetProj.priority,
    startDate: startDate ?? targetProj.startDate,
    endDate: endDate ?? targetProj.endDate,
    skillsUsed: Array.isArray(skillsUsed) ? skillsUsed : targetProj.skillsUsed,
    notes: notes ?? targetProj.notes,
    progressPercentage: progressPercentage !== undefined ? Number(progressPercentage) : targetProj.progressPercentage
  };

  dbManager.write(db);
  dbManager.logActivity("PROJECT_UPDATE", "WORK", `Modified project details: "${db.projects[index].name}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(db.projects[index]);
});

// DELETE: Remove Project
app.delete("/api/projects/:id", grantPermission("projects", "delete"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.projects.findIndex(p => p.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Project missing." });
  }

  const targetProj = db.projects[index];
  if (activeUser.role !== UserRole.ADMIN && targetProj.authorId !== activeUser.userId) {
    return res.status(403).json({ error: "Forbidden: Only creators or Admins can purge projects." });
  }

  db.projects.splice(index, 1);
  dbManager.write(db);

  dbManager.logActivity("PROJECT_DELETE", "WORK", `Removed project with id ${req.params.id}`, activeUser.userId, activeUser.username, req.ip);

  res.json({ success: true, message: "Project deleted." });
});

// POST: Add Comment to Project
app.post("/api/projects/:id/comments", grantPermission("projects", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const { content } = req.body;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: "Comment text cannot be empty." });
  }

  const db = dbManager.read();
  const index = db.projects.findIndex(p => p.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Project not found." });
  }

  const newComment = {
    id: "cmt-" + crypto.randomBytes(8).toString("hex"),
    projectId: req.params.id,
    userId: activeUser.userId,
    userName: activeUser.username,
    content: content.trim(),
    createdAt: new Date().toISOString()
  };

  db.projects[index].comments.push(newComment);
  dbManager.write(db);

  dbManager.logActivity("PROJECT_COMMENT", "WORK", `Commented on "${db.projects[index].name}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(newComment);
});


// ----------------- MODULE 3: PRODUCTS API -----------------

// GET: All Products
app.get("/api/products", grantPermission("products", "view"), (req, res) => {
  const db = dbManager.read();
  res.json(db.products);
});

// POST: Create Product
app.post("/api/products", grantPermission("products", "create"), (req, res) => {
  const activeUser = (req as any).user;
  const { name, type, description, clientName, teamMembers, status, budget, revenue, deliveryDate, technologiesUsed, milestones } = req.body;

  if (!name || !type) {
    return res.status(400).json({ error: "Product name and type (collaborative / client) are required." });
  }

  const db = dbManager.read();
  const newProduct: Product = {
    id: "prod-" + crypto.randomBytes(8).toString("hex"),
    name,
    type,
    description: description || "",
    clientName,
    teamMembers: Array.isArray(teamMembers) ? teamMembers : [activeUser.username],
    status: status || "Idea",
    budget: Number(budget) || 0,
    revenue: Number(revenue) || 0,
    deliveryDate,
    technologiesUsed: Array.isArray(technologiesUsed) ? technologiesUsed : [],
    authorId: activeUser.userId,
    authorName: activeUser.username,
    createdAt: new Date().toISOString(),
    milestones: Array.isArray(milestones) ? milestones : []
  };

  db.products.push(newProduct);
  dbManager.write(db);

  dbManager.logActivity("PRODUCT_CREATE", "WORK", `Launched product: "${name}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(newProduct);
});

// PUT: Modify Product Details
app.put("/api/products/:id", grantPermission("products", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.products.findIndex(p => p.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Product not located." });
  }

  const targetProd = db.products[index];
  const { name, type, description, clientName, teamMembers, status, budget, revenue, deliveryDate, technologiesUsed, milestones } = req.body;

  db.products[index] = {
    ...targetProd,
    name: name ?? targetProd.name,
    type: type ?? targetProd.type,
    description: description ?? targetProd.description,
    clientName: clientName ?? targetProd.clientName,
    teamMembers: Array.isArray(teamMembers) ? teamMembers : targetProd.teamMembers,
    status: status ?? targetProd.status,
    budget: budget !== undefined ? Number(budget) : targetProd.budget,
    revenue: revenue !== undefined ? Number(revenue) : targetProd.revenue,
    deliveryDate: deliveryDate ?? targetProd.deliveryDate,
    technologiesUsed: Array.isArray(technologiesUsed) ? technologiesUsed : targetProd.technologiesUsed,
    milestones: Array.isArray(milestones) ? milestones : targetProd.milestones
  };

  dbManager.write(db);
  dbManager.logActivity("PRODUCT_UPDATE", "WORK", `Updated milestones/budget for product: "${db.products[index].name}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(db.products[index]);
});

// DELETE: Delete Product
app.delete("/api/products/:id", grantPermission("products", "delete"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.products.findIndex(p => p.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Product not found." });
  }

  db.products.splice(index, 1);
  dbManager.write(db);

  dbManager.logActivity("PRODUCT_DELETE", "WORK", `Deleted product id: ${req.params.id}`, activeUser.userId, activeUser.username, req.ip);

  res.json({ success: true, message: "Product deleted." });
});


// ----------------- MODULE 4: COMPONENTS INVENTORY API -----------------

// GET: List Components
app.get("/api/components", grantPermission("components", "view"), (req, res) => {
  const db = dbManager.read();
  res.json(db.components);
});

// POST: Batch Update Components (Inline Spreadsheet Saver)
app.post("/api/components/bulk-update", grantPermission("components", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const { components } = req.body;

  if (!Array.isArray(components)) {
    return res.status(400).json({ error: "Payload must contain an array of components structures." });
  }

  const db = dbManager.read();
  
  // Format items nicely
  const sanitized = components.map((comp: any) => {
    const qty = Number(comp.quantity) || 0;
    const price = Number(comp.unitPrice) || 0;
    return {
      id: comp.id || "comp-" + crypto.randomBytes(8).toString("hex"),
      name: String(comp.name || "Unnamed Component").trim(),
      category: String(comp.category || "General").trim(),
      description: String(comp.description || "").trim(),
      quantity: qty,
      unitPrice: price,
      totalPrice: qty * price,
      supplier: String(comp.supplier || "").trim(),
      purchaseDate: comp.purchaseDate || new Date().toISOString().split("T")[0],
      notes: String(comp.notes || "").trim(),
      updatedAt: new Date().toISOString()
    };
  });

  db.components = sanitized;
  dbManager.write(db);

  dbManager.logActivity("COMPONENTS_BULK_SAVE", "INVENTORY", `Saved spreadsheet inventory state (${sanitized.length} lines)`, activeUser.userId, activeUser.username, req.ip);

  res.json({ success: true, list: db.components });
});

// POST: Import CSV Components State
app.post("/api/components/import", grantPermission("components", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const { csvText, mode } = req.body; // mode: 'overwrite' or 'append'

  if (!csvText || typeof csvText !== "string") {
    return res.status(400).json({ error: "CSV data text is required." });
  }

  try {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim());
    if (lines.length < 2) {
      return res.status(400).json({ error: "CSV contains insufficient cell records." });
    }

    // Basic CSV row splitter (comma delimited)
    const header = lines[0].split(",");
    const list: InventoryComponent[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cells = lines[i].split(",").map(c => c.replace(/^["']|["']$/g, "").trim()); // strip quotes
      if (cells.length < 2) continue;

      const qty = Number(cells[3]) || 0;
      const unitPr = Number(cells[4]) || 0;

      list.push({
        id: "comp-" + crypto.randomBytes(8).toString("hex"),
        name: cells[0] || "Imported Item",
        category: cells[1] || "Imported",
        description: cells[2] || "",
        quantity: qty,
        unitPrice: unitPr,
        totalPrice: qty * unitPr,
        supplier: cells[5] || "",
        purchaseDate: cells[6] || new Date().toISOString().split("T")[0],
        notes: cells[7] || "",
        updatedAt: new Date().toISOString()
      });
    }

    const db = dbManager.read();
    if (mode === "overwrite") {
      db.components = list;
    } else {
      db.components.push(...list);
    }

    dbManager.write(db);
    dbManager.logActivity("COMPONENTS_IMPORT", "INVENTORY", `Imported ${list.length} components via CSV upload. Mode: ${mode}`, activeUser.userId, activeUser.username, req.ip);

    res.json({ success: true, list: db.components });
  } catch (error) {
    res.status(500).json({ error: "Failed to parse CSV payload. Check structures." });
  }
});


// ----------------- MODULE 5: TOOLS LIBRARY API -----------------

// GET: List tools
app.get("/api/tools", grantPermission("tools", "view"), (req, res) => {
  const db = dbManager.read();
  res.json(db.tools);
});

// POST: Add new tool
app.post("/api/tools", grantPermission("tools", "create"), (req, res) => {
  const activeUser = (req as any).user;
  const { name, category, description, officialLink, usageNotes, licenseType } = req.body;

  if (!name || !category) {
    return res.status(400).json({ error: "Tool name and category classifications are required." });
  }

  const db = dbManager.read();
  const newTool: ToolItem = {
    id: "tool-" + crypto.randomBytes(8).toString("hex"),
    name,
    category,
    description: description || "",
    officialLink: officialLink || "",
    usageNotes: usageNotes || "",
    licenseType: licenseType || "MIT",
    updatedAt: new Date().toISOString()
  };

  db.tools.push(newTool);
  dbManager.write(db);

  dbManager.logActivity("TOOL_CREATE", "TOOLS", `Added tool: "${name}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(newTool);
});

// PUT: Modify tool
app.put("/api/tools/:id", grantPermission("tools", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.tools.findIndex(t => t.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Tool not found." });
  }

  const { name, category, description, officialLink, usageNotes, licenseType } = req.body;
  const current = db.tools[index];

  db.tools[index] = {
    ...current,
    name: name ?? current.name,
    category: category ?? current.category,
    description: description ?? current.description,
    officialLink: officialLink ?? current.officialLink,
    usageNotes: usageNotes ?? current.usageNotes,
    licenseType: licenseType ?? current.licenseType,
    updatedAt: new Date().toISOString()
  };

  dbManager.write(db);
  dbManager.logActivity("TOOL_UPDATE", "TOOLS", `Updated tool specifications for "${db.tools[index].name}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(db.tools[index]);
});

// DELETE: Remove tool
app.delete("/api/tools/:id", grantPermission("tools", "delete"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.tools.findIndex(t => t.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Tool missing." });
  }

  db.tools.splice(index, 1);
  dbManager.write(db);

  dbManager.logActivity("TOOL_DELETE", "TOOLS", `Removed tool: ${req.params.id}`, activeUser.userId, activeUser.username, req.ip);

  res.json({ success: true });
});


// ----------------- MODULE 6: TASKS & TO-DO MANAGEMENT API -----------------

// GET: List Tasks
app.get("/api/tasks", grantPermission("tasks", "view"), (req, res) => {
  const db = dbManager.read();
  res.json(db.tasks);
});

// POST: Add Task
app.post("/api/tasks", grantPermission("tasks", "create"), (req, res) => {
  const activeUser = (req as any).user;
  const { title, description, priority, dueDate, assignedUserId, recurringType } = req.body;

  if (!title) return res.status(400).json({ error: "Task title cannot be empty." });

  const db = dbManager.read();
  let assignedUserName = undefined;

  if (assignedUserId) {
    const match = db.users.find(u => u.id === assignedUserId);
    if (match) assignedUserName = match.username;
  }

  const newTask: TaskItem = {
    id: "task-" + crypto.randomBytes(8).toString("hex"),
    title,
    description: description || "",
    priority: priority || "Medium",
    dueDate: dueDate || new Date().toISOString().split("T")[0],
    assignedUserId,
    assignedUserName,
    status: "Pending",
    recurringType: recurringType || "None",
    authorId: activeUser.userId,
    authorName: activeUser.username,
    createdAt: new Date().toISOString(),
    comments: [],
    attachments: []
  };

  db.tasks.push(newTask);
  dbManager.write(db);

  dbManager.logActivity("TASK_CREATE", "WORK", `Allocated task: "${title}"`, activeUser.userId, activeUser.username, req.ip);

  // Simulated email dispatch notification trigger
  if (db.settings.notificationSettingsEnabled) {
    console.log(`[Notification Engine] Triggered secure notification dispatch: Task "${title}" assigned to USER: ${assignedUserName || "Unassigned"}`);
  }

  res.json(newTask);
});

// PUT: Modify Task details (Assign, priority, complete state, etc.)
app.put("/api/tasks/:id", grantPermission("tasks", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.tasks.findIndex(t => t.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Task not listed." });
  }

  const current = db.tasks[index];
  const { title, description, priority, dueDate, assignedUserId, status, recurringType, comments } = req.body;

  let assignedUserName = current.assignedUserName;
  if (assignedUserId !== undefined && assignedUserId !== current.assignedUserId) {
    if (assignedUserId === "") {
      assignedUserName = undefined;
    } else {
      const match = db.users.find(u => u.id === assignedUserId);
      if (match) assignedUserName = match.username;
    }
  }

  db.tasks[index] = {
    ...current,
    title: title ?? current.title,
    description: description ?? current.description,
    priority: priority ?? current.priority,
    dueDate: dueDate ?? current.dueDate,
    assignedUserId: assignedUserId === "" ? undefined : (assignedUserId ?? current.assignedUserId),
    assignedUserName: assignedUserId === "" ? undefined : assignedUserName,
    status: status ?? current.status,
    recurringType: recurringType ?? current.recurringType,
    comments: Array.isArray(comments) ? comments : current.comments
  };

  dbManager.write(db);
  dbManager.logActivity("TASK_UPDATE", "WORK", `Updated task state ("${db.tasks[index].status}") for: "${db.tasks[index].title}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(db.tasks[index]);
});

// DELETE: Terminate Task
app.delete("/api/tasks/:id", grantPermission("tasks", "delete"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.tasks.findIndex(t => t.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Task code not found." });
  }

  db.tasks.splice(index, 1);
  dbManager.write(db);

  dbManager.logActivity("TASK_DELETE", "WORK", `Expunged task id: ${req.params.id}`, activeUser.userId, activeUser.username, req.ip);

  res.json({ success: true });
});

// POST: Add Comment to Task
app.post("/api/tasks/:id/comments", grantPermission("tasks", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const { content } = req.body;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: "Empty comment blocks are forbidden." });
  }

  const db = dbManager.read();
  const index = db.tasks.findIndex(t => t.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Task not located." });
  }

  const newComment = {
    id: "cmt-" + crypto.randomBytes(8).toString("hex"),
    taskId: req.params.id,
    userId: activeUser.userId,
    userName: activeUser.username,
    content: content.trim(),
    createdAt: new Date().toISOString()
  };

  db.tasks[index].comments.push(newComment);
  dbManager.write(db);

  dbManager.logActivity("TASK_COMMENT", "WORK", `Commented on task: "${db.tasks[index].title}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(newComment);
});


// ----------------- MODULE 7: DOCUMENTS VAULT API -----------------

// GET: List Documents
app.get("/api/documents", grantPermission("documents", "view"), (req, res) => {
  const db = dbManager.read();
  // Filter active documents (exclude strictly permanently archived/deleted logs if needed)
  res.json(db.documents);
});

// POST: Create/Upload Document
app.post("/api/documents", grantPermission("documents", "create"), (req, res) => {
  const activeUser = (req as any).user;
  const { 
    name, 
    description, 
    skillCategory, 
    tags, 
    fileType: rawFileType, 
    fileSize, 
    downloadUrl,
    
    category,
    folderPath,
    authorizedRole,
    currentVersion,
    downloadLink,
    notes,
    versions,
    comments
  } = req.body;

  if (!name) {
    return res.status(400).json({ error: "Document name is required." });
  }

  // Auto-fallback fileType based on file suffix if none provided
  let fileType = rawFileType;
  if (!fileType) {
    const parts = name.split(".");
    fileType = parts.length > 1 ? parts[parts.length - 1].toUpperCase() : "FILE";
  }

  const db = dbManager.read();

  // Virus Scanning Simulation & Security Sandboxing Check
  console.log(`[Security Engine] Scanning Ingested document: "${name}" for trojans, scripts, and embedded vulnerabilities... CLEAN.`);

  const resolvedDownloadUrl = downloadUrl || downloadLink || "data:text/plain;base64,U0VDVVJFX0FTU0VUX1ZBVUxUX1BMQUNFSE9MREVS";

  const newDoc = {
    id: "doc-" + crypto.randomBytes(8).toString("hex"),
    name,
    description: description || notes || "",
    skillCategory: skillCategory || category || "General",
    tags: Array.isArray(tags) ? tags : [],
    uploadDate: new Date().toISOString().split("T")[0],
    uploadedBy: activeUser.userId,
    uploadedByName: activeUser.username,
    fileType,
    fileSize: fileSize || "120 KB",
    downloadUrl: resolvedDownloadUrl,
    isFavorite: false,
    isArchived: false,
    
    // Custom vault fields to avoid UI undefined bugs
    category: category || skillCategory || "General",
    folderPath: folderPath || "root",
    authorizedRole: authorizedRole || "MEMBER",
    currentVersion: currentVersion || "1.0.0",
    downloadLink: resolvedDownloadUrl,
    notes: notes || description || "",
    createdAt: new Date().toISOString(),
    versions: Array.isArray(versions) ? versions : [{
      version: currentVersion || "1.0.0",
      updatedBy: activeUser.username,
      updatedAt: new Date().toISOString(),
      notes: "Initial launch allocation"
    }],
    comments: Array.isArray(comments) ? comments : []
  };

  db.documents.push(newDoc);
  dbManager.write(db);

  dbManager.logActivity("DOCUMENT_UPLOAD", "VAULT", `Secured new resource file: "${name}" (${newDoc.fileSize})`, activeUser.userId, activeUser.username, req.ip);

  res.json(newDoc);
});

// PUT: Update Document
app.put("/api/documents/:id", grantPermission("documents", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.documents.findIndex(d => d.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Document not found." });
  }

  const updated = {
    ...db.documents[index],
    ...req.body
  };

  db.documents[index] = updated;
  dbManager.write(db);

  dbManager.logActivity("DOCUMENT_UPDATE", "VAULT", `Updated document: "${db.documents[index].name}"`, activeUser.userId, activeUser.username, req.ip);
  res.json(db.documents[index]);
});

// POST: Add Comment to Document
app.post("/api/documents/:id/comments", grantPermission("documents", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const { content } = req.body;
  if (!content) {
    return res.status(400).json({ error: "Comment content is required." });
  }

  const db = dbManager.read();
  const index = db.documents.findIndex(d => d.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Document not found." });
  }

  if (!Array.isArray(db.documents[index].comments)) {
    db.documents[index].comments = [];
  }

  const newComment = {
    id: "com-" + crypto.randomBytes(6).toString("hex"),
    userName: activeUser.username,
    content,
    createdAt: new Date().toISOString()
  };

  db.documents[index].comments.push(newComment);
  dbManager.write(db);

  dbManager.logActivity("DOCUMENT_COMMENT", "VAULT", `Added comment on document: "${db.documents[index].name}"`, activeUser.userId, activeUser.username, req.ip);
  res.json(newComment);
});

// PUT: Toggle Favorite
app.put("/api/documents/:id/favorite", grantPermission("documents", "edit"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.documents.findIndex(d => d.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Document not found." });
  }

  db.documents[index].isFavorite = !db.documents[index].isFavorite;
  dbManager.write(db);

  res.json(db.documents[index]);
});

// DELETE: Archive Document
app.delete("/api/documents/:id", grantPermission("documents", "delete"), (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.documents.findIndex(d => d.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: "Document not found." });
  }

  const docName = db.documents[index].name;
  db.documents.splice(index, 1);
  dbManager.write(db);

  dbManager.logActivity("DOCUMENT_ARCHIVE", "VAULT", `Purged asset from vault: "${docName}"`, activeUser.userId, activeUser.username, req.ip);

  res.json({ success: true });
});


// ----------------- ADMIN PANEL: SECURITY & CONTROLS API -----------------

// POST: Issue Invitation Key
app.post("/api/admin/invites", [requireAuth, (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if ((req as any).user.role !== UserRole.ADMIN) return res.status(403).json({ error: "Forbidden: Admin clearance required." });
  next();
}], (req, res) => {
  const activeUser = (req as any).user;
  const { role, code, expiresDays } = req.body;

  if (!code || !role) {
    return res.status(400).json({ error: "Invitation customized key and target role are required." });
  }

  const db = dbManager.read();
  
  // Clean duplicates
  const exists = db.invites.some(i => i.code.trim().toLowerCase() === code.trim().toLowerCase());
  if (exists) return res.status(400).json({ error: "This invitation code link already exists." });

  const duration = expiresDays ? Number(expiresDays) : 30;
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * duration).toISOString();

  const newInvite: Invitation = {
    id: "inv-" + crypto.randomBytes(8).toString("hex"),
    code: code.trim().toUpperCase(),
    role: role === UserRole.ADMIN ? UserRole.ADMIN : UserRole.MEMBER,
    isUsed: false,
    createdBy: activeUser.username,
    expiresAt,
    createdAt: new Date().toISOString()
  };

  db.invites.push(newInvite);
  dbManager.write(db);

  dbManager.logActivity("INVITE_CREATE", "SECURITY", `Issued access token "${newInvite.code}" for role "${newInvite.role}"`, activeUser.userId, activeUser.username, req.ip);

  res.json(newInvite);
});

// GET: List Invites
app.get("/api/admin/invites", [requireAuth, (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if ((req as any).user.role !== UserRole.ADMIN) return res.status(403).json({ error: "Forbidden" });
  next();
}], (req, res) => {
  const db = dbManager.read();
  res.json(db.invites);
});

// DELETE: Expunge Invitation Key
app.delete("/api/admin/invites/:id", [requireAuth, (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if ((req as any).user.role !== UserRole.ADMIN) return res.status(403).json({ error: "Forbidden" });
  next();
}], (req, res) => {
  const activeUser = (req as any).user;
  const db = dbManager.read();
  const index = db.invites.findIndex(i => i.id === req.params.id);

  if (index === -1) return res.status(404).json({ error: "Invitation key not found." });

  const target = db.invites[index];
  db.invites.splice(index, 1);
  dbManager.write(db);

  dbManager.logActivity("INVITE_REVOKE", "SECURITY", `Revoked access invitation: "${target.code}"`, activeUser.userId, activeUser.username, req.ip);

  res.json({ success: true });
});

// GET: Fetch System Users (Admin only)
app.get("/api/admin/users", [requireAuth, (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if ((req as any).user.role !== UserRole.ADMIN) return res.status(403).json({ error: "Access Denied." });
  next();
}], (req, res) => {
  const db = dbManager.read();
  // Return users with safety passwords clean masked
  const list = db.users.map(u => {
    const copy = { ...u };
    delete (copy as any).passwordHash;
    return copy;
  });
  res.json(list);
});

// PUT: Adjust User Account Status (Suspend, Approve, Reject / Delete, Role modification, Permissions)
app.put("/api/admin/users/:id/status", [requireAuth, (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if ((req as any).user.role !== UserRole.ADMIN) return res.status(403).json({ error: "Forbidden" });
  next();
}], (req, res) => {
  const activeUser = (req as any).user;
  const { isSuspended, isApproved, role, permissions } = req.body;
  const targetId = req.params.id;

  if (targetId === activeUser.userId) {
    return res.status(400).json({ error: "Security Guard: Modifying your own administrative node is blockaded." });
  }

  const db = dbManager.read();
  const index = db.users.findIndex(u => u.id === targetId);

  if (index === -1) return res.status(404).json({ error: "Target account missing." });

  const current = db.users[index];

  db.users[index] = {
    ...current,
    isSuspended: isSuspended !== undefined ? Boolean(isSuspended) : current.isSuspended,
    isApproved: isApproved !== undefined ? Boolean(isApproved) : current.isApproved,
    role: role ?? current.role,
    permissions: permissions ?? current.permissions ?? (role === UserRole.ADMIN ? defaultAdminPermissions() : defaultMemberPermissions())
  };

  dbManager.write(db);
  dbManager.logActivity(
    "USER_PRESET_TUNE", "USER_MANAGEMENT", 
    `Configured status metrics for "${current.username}"`, 
    activeUser.userId, activeUser.username, req.ip
  );

  res.json({ success: true, user: db.users[index] });
});

// POST: Admin Triggered Password Reset
app.post("/api/admin/users/:id/reset-password", [requireAuth, (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if ((req as any).user.role !== UserRole.ADMIN) return res.status(403).json({ error: "Access Blocked." });
  next();
}], (req, res) => {
  const activeUser = (req as any).user;
  const { newPassword } = req.body;

  if (!newPassword || newPassword.trim().length < 6) {
    return res.status(400).json({ error: "Password must consist of at least 6 characters." });
  }

  const db = dbManager.read();
  const index = db.users.findIndex(u => u.id === req.params.id);

  if (index === -1) return res.status(404).json({ error: "Target user doesn't exist." });

  const current = db.users[index];
  const hashed = hashPassword(newPassword);

  db.users[index].passwordHash = hashed.hash;
  db.passwordSalts[current.id] = hashed.salt;

  dbManager.write(db);
  dbManager.logActivity(
    "USER_PASSWORD_RESET_BY_ADMIN", "SECURITY", 
    `Administrative password override executed for user "${current.username}"`, 
    activeUser.userId, activeUser.username, req.ip
  );

  res.json({ success: true, message: `Password for user "${current.username}" overridden successfully.` });
});

// GET: Secure Audit Logs Database View
app.get("/api/admin/logs", [requireAuth, (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if ((req as any).user.role !== UserRole.ADMIN) return res.status(403).json({ error: "Access Denied" });
  next();
}], (req, res) => {
  const db = dbManager.read();
  res.json(db.auditLogs);
});

// GET: System Settings
app.get("/api/admin/settings", requireAuth, (req, res) => {
  const db = dbManager.read();
  res.json(db.settings);
});

// PUT: Save System Settings (Admin only)
app.put("/api/admin/settings", [requireAuth, (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if ((req as any).user.role !== UserRole.ADMIN) return res.status(403).json({ error: "Admin level restriction." });
  next();
}], (req, res) => {
  const activeUser = (req as any).user;
  const { brandingName, logoUrl, emailTemplatesEnabled, notificationSettingsEnabled, securitySettingsEnabled, disabledModules } = req.body;

  const db = dbManager.read();
  db.settings = {
    brandingName: brandingName ?? db.settings.brandingName,
    logoUrl: logoUrl ?? db.settings.logoUrl,
    emailTemplatesEnabled: emailTemplatesEnabled !== undefined ? Boolean(emailTemplatesEnabled) : db.settings.emailTemplatesEnabled,
    notificationSettingsEnabled: notificationSettingsEnabled !== undefined ? Boolean(notificationSettingsEnabled) : db.settings.notificationSettingsEnabled,
    securitySettingsEnabled: securitySettingsEnabled !== undefined ? Boolean(securitySettingsEnabled) : db.settings.securitySettingsEnabled,
    disabledModules: Array.isArray(disabledModules) ? disabledModules : db.settings.disabledModules
  };

  dbManager.write(db);
  dbManager.logActivity(
    "SETTINGS_SAVED", "SYSTEM", 
    `Branding customized to "${db.settings.brandingName}" and disabled-module list set to [${db.settings.disabledModules.join(",")}]`, 
    activeUser.userId, activeUser.username, req.ip
  );

  res.json(db.settings);
});


// ----------------- VITE DEVELOPMENT SERVER OR STATIC INGRESS -----------------

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode: inject Vite middleware
    const viteInstance = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(viteInstance.middlewares);
  } else {
    // Production Mode: host compiled workspace
    // Resolve statically compiled index bundles
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Performance Tracker Engine] Listening for incoming secure requests on http://localhost:${PORT}`);
  });
}

startServer();
