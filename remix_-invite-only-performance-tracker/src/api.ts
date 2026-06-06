import { 
  User, UserProfile, Project, Product, 
  InventoryComponent, ToolItem, TaskItem, DocumentItem, 
  Invitation, AuditLog, SystemSettings, ModulePermissions,
  InviteCode, AppSettings
} from "./types";

const getHeaders = () => {
  const token = localStorage.getItem("auth_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { "Authorization": `Bearer ${token}` } : {})
  };
};

export const clientApi = {
  // Authentication
  login: async (identifier: string, password: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Login failed");
    localStorage.setItem("auth_token", data.token);
    return data as { token: string; user: User };
  },

  register: async (payload: any) => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Registration failed");
    return data;
  },

  logout: async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: getHeaders()
      });
    } catch (e) {
      // safe fallback
    }
    localStorage.removeItem("auth_token");
  },

  getSession: async () => {
    const token = localStorage.getItem("auth_token");
    if (!token) return null;
    const res = await fetch("/api/auth/session", {
      headers: getHeaders()
    });
    if (!res.ok) {
      localStorage.removeItem("auth_token");
      return null;
    }
    const data = await res.json();
    return data.user as User;
  },

  // Profiles
  getProfile: async (userId: string) => {
    const res = await fetch(`/api/profile/${userId}`, { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to load profile");
    return data as { profile: UserProfile; username: string; name: string; email: string; role: string };
  },

  updateProfile: async (payload: Partial<UserProfile>) => {
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update profile");
    return data.profile as UserProfile;
  },

  // Projects
  getProjects: async () => {
    const res = await fetch("/api/projects", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed key load");
    return data as Project[];
  },

  createProject: async (payload: any) => {
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to create project");
    return data as Project;
  },

  updateProject: async (id: string, payload: any) => {
    const res = await fetch(`/api/projects/${id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update project");
    return data as Project;
  },

  deleteProject: async (id: string) => {
    const res = await fetch(`/api/projects/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed to delete project");
    }
    return true;
  },

  addProjectComment: async (projectId: string, content: string) => {
    const res = await fetch(`/api/projects/${projectId}/comments`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ content })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to add comment");
    return data;
  },

  // Products
  getProducts: async () => {
    const res = await fetch("/api/products", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed");
    return data as Product[];
  },

  createProduct: async (payload: any) => {
    const res = await fetch("/api/products", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to create product");
    return data as Product;
  },

  updateProduct: async (id: string, payload: any) => {
    const res = await fetch(`/api/products/${id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update product");
    return data as Product;
  },

  deleteProduct: async (id: string) => {
    const res = await fetch(`/api/products/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed to delete product");
    }
    return true;
  },

  // Components Inventory (Excel Spreadsheet)
  getComponents: async () => {
    const res = await fetch("/api/components", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed components list");
    return data as InventoryComponent[];
  },

  bulkUpdateComponents: async (list: InventoryComponent[]) => {
    const res = await fetch("/api/components/bulk-update", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ components: list })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed bulk update");
    return data.list as InventoryComponent[];
  },

  importComponentsCSV: async (csvText: string, mode: "overwrite" | "append") => {
    const res = await fetch("/api/components/import", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ csvText, mode })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed CSV import");
    return data.list as InventoryComponent[];
  },

  // Tools
  getTools: async () => {
    const res = await fetch("/api/tools", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed tool loading");
    return data as ToolItem[];
  },

  createTool: async (payload: any) => {
    const res = await fetch("/api/tools", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed tool creation");
    return data as ToolItem;
  },

  updateTool: async (id: string, payload: any) => {
    const res = await fetch(`/api/tools/${id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed tool override");
    return data as ToolItem;
  },

  deleteTool: async (id: string) => {
    const res = await fetch(`/api/tools/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed tool deletion");
    }
    return true;
  },

  // Tasks (To-Do List)
  getTasks: async () => {
    const res = await fetch("/api/tasks", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed tasks payload");
    return data as TaskItem[];
  },

  createTask: async (payload: any) => {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed task allocation");
    return data as TaskItem;
  },

  updateTask: async (id: string, payload: any) => {
    const res = await fetch(`/api/tasks/${id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed task override");
    return data as TaskItem;
  },

  deleteTask: async (id: string) => {
    const res = await fetch(`/api/tasks/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed task deletion");
    }
    return true;
  },

  addTaskComment: async (taskId: string, content: string) => {
    const res = await fetch(`/api/tasks/${taskId}/comments`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ content })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed task comment");
    return data;
  },

  // Documents Crypt Vault
  getDocuments: async () => {
    const res = await fetch("/api/documents", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed document files load");
    return data as DocumentItem[];
  },

  uploadDocument: async (payload: any) => {
    const res = await fetch("/api/documents", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed file upload");
    return data as DocumentItem;
  },

  toggleFavoriteDocument: async (id: string) => {
    const res = await fetch(`/api/documents/${id}/favorite`, {
      method: "PUT",
      headers: getHeaders()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed favorite check");
    return data as DocumentItem;
  },

  deleteDocument: async (id: string) => {
    const res = await fetch(`/api/documents/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed asset purge");
    }
    return true;
  },

  // Admin Panels
  getInvites: async () => {
    const res = await fetch("/api/admin/invites", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed invites grab");
    // map Invitation response array to InviteCode[] compatibility interface
    return (data as Invitation[]).map(inv => ({
      code: inv.code,
      role: inv.role,
      isActive: !inv.isUsed,
      createdAt: inv.createdAt
    })) as InviteCode[];
  },

  createInvite: async (payload: any) => {
    const res = await fetch("/api/admin/invites", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed invite link generation");
    return data as Invitation;
  },

  generateInvite: async () => {
    const res = await clientApi.createInvite({ role: "MEMBER" });
    return { code: res.code } as { code: string };
  },

  revokeInvite: async (id: string) => {
    const res = await fetch(`/api/admin/invites/${id}`, {
      method: "DELETE",
      headers: getHeaders()
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Failed invite revoke");
    }
    return true;
  },

  getAdminUsers: async () => {
    const res = await fetch("/api/admin/users", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed admin panel users load");
    return (data as User[]).map(u => ({
      ...u,
      isActive: !u.isSuspended && u.isApproved
    }));
  },

  getUsers: async () => {
    return clientApi.getAdminUsers();
  },

  updateUserAdminPreset: async (userId: string, payload: any) => {
    const res = await fetch(`/api/admin/users/${userId}/status`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed admin tuning operation");
    return data;
  },

  updateUserStatus: async (userId: string, payload: any) => {
    return clientApi.updateUserAdminPreset(userId, payload);
  },

  adminResetPassword: async (userId: string, newPass: string) => {
    const res = await fetch(`/api/admin/users/${userId}/reset-password`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ newPassword: newPass })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed password override");
    return data;
  },

  getAuditLogs: async () => {
    const res = await fetch("/api/admin/logs", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed logs retrieve");
    return (data as AuditLog[]).map(l => ({
      ...l,
      userName: l.username
    })) as AuditLog[];
  },

  getSystemSettings: async () => {
    const res = await fetch("/api/admin/settings", { headers: getHeaders() });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed settings retrieve");
    return data as SystemSettings;
  },

  getAppSettings: async () => {
    const settings = await clientApi.getSystemSettings();
    const disabled = settings.disabledModules || [];
    return {
      enforceMFA: disabled.includes("mfa"),
      modulePermissions: {
        components: !disabled.includes("components"),
        tools: !disabled.includes("tools"),
        documents: !disabled.includes("documents")
      }
    } as AppSettings;
  },

  updateSystemSettings: async (payload: any) => {
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed settings update");
    return data as SystemSettings;
  },

  updateAppSettings: async (payload: Partial<AppSettings>) => {
    // Read current settings
    const current = await clientApi.getSystemSettings();
    let list = [...(current.disabledModules || [])];

    if (payload.enforceMFA !== undefined) {
      if (payload.enforceMFA) {
        if (!list.includes("mfa")) list.push("mfa");
      } else {
        list = list.filter(m => m !== "mfa");
      }
    }

    if (payload.modulePermissions) {
      const pm = payload.modulePermissions;
      if (pm.components === false) { if (!list.includes("components")) list.push("components"); }
      else { list = list.filter(m => m !== "components"); }

      if (pm.tools === false) { if (!list.includes("tools")) list.push("tools"); }
      else { list = list.filter(m => m !== "tools"); }

      if (pm.documents === false) { if (!list.includes("documents")) list.push("documents"); }
      else { list = list.filter(m => m !== "documents"); }
    }

    const nextSettings = await clientApi.updateSystemSettings({
      disabledModules: list
    });

    return {
      enforceMFA: list.includes("mfa"),
      modulePermissions: {
        components: !list.includes("components"),
        tools: !list.includes("tools"),
        documents: !list.includes("documents")
      }
    } as AppSettings;
  },

  // Auth additions
  verifySession: async () => {
    const user = await clientApi.getSession();
    return { user };
  },

  verifyMFA: async (username: string, mfaCode: string) => {
    const res = await fetch("/api/auth/verify-mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, mfaCode })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "MFA validation failed");
    localStorage.setItem("auth_token", data.token);
    return data as { token: string; user: User };
  },

  createDocument: async (payload: any) => {
    return clientApi.uploadDocument(payload);
  },

  updateDocument: async (id: string, payload: any) => {
    const res = await fetch(`/api/documents/${id}`, {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed update");
    return data;
  },

  addDocumentComment: async (docId: string, content: string) => {
    const res = await fetch(`/api/documents/${docId}/comments`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ content })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed document comment");
    return data;
  }
};
