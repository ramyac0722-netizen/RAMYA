import React, { useState, useEffect } from "react";
import { User, UserProfile } from "../types";
import { clientApi } from "../api";
import { 
  User as UserIcon, Globe, MapPin, Briefcase, Award, 
  Github, Linkedin, Mail, ExternalLink, Edit2, Check, X, Tag
} from "lucide-react";
import { motion } from "motion/react";

interface ProfilesViewProps {
  currentUser: User;
  users: User[];
  onRefreshSession: () => void;
  onRefreshLogs: () => void;
}

export default function ProfilesView({
  currentUser,
  users,
  onRefreshSession,
  onRefreshLogs
}: ProfilesViewProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>(currentUser.id);
  const [profileData, setProfileData] = useState<{
    profile: UserProfile;
    username: string;
    name: string;
    email: string;
    role: string;
  } | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<UserProfile>>({});
  const [skillInput, setSkillInput] = useState("");
  const [interestInput, setInterestInput] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Fetch target profile on user change
  const fetchProfile = async (id: string) => {
    setLoading(true);
    setError("");
    try {
      const data = await clientApi.getProfile(id);
      setProfileData(data);
      // Initialize editing buffer with fetched content
      setEditForm(data.profile);
    } catch (e: any) {
      setError(e.message || "Failed to load requested user profile");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile(selectedUserId);
  }, [selectedUserId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const updated = await clientApi.updateProfile(editForm);
      setSuccess("Profile adjustments secured in vault database successfully.");
      setIsEditing(false);
      setProfileData(prev => prev ? { ...prev, profile: updated } : null);
      onRefreshSession();
      onRefreshLogs();
    } catch (e: any) {
      setError(e.message || "Failed saving changes");
    }
  };

  // Add Dynamic Chip Tags
  const addSkill = () => {
    if (!skillInput.trim()) return;
    const currentSkills = editForm.skills || [];
    if (!currentSkills.includes(skillInput.trim())) {
      setEditForm(prev => ({
        ...prev,
        skills: [...currentSkills, skillInput.trim()]
      }));
    }
    setSkillInput("");
  };

  const removeSkill = (tag: string) => {
    setEditForm(prev => ({
      ...prev,
      skills: (prev.skills || []).filter(s => s !== tag)
    }));
  };

  const addInterest = () => {
    if (!interestInput.trim()) return;
    const currentInterests = editForm.interests || [];
    if (!currentInterests.includes(interestInput.trim())) {
      setEditForm(prev => ({
        ...prev,
        interests: [...currentInterests, interestInput.trim()]
      }));
    }
    setInterestInput("");
  };

  const removeInterest = (tag: string) => {
    setEditForm(prev => ({
      ...prev,
      interests: (prev.interests || []).filter(i => i !== tag)
    }));
  };

  return (
    <div id="profile-management-panel" className="space-y-6">
      {/* Upper header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 font-sans">
            Group Profiles & Credentials
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Audit and configure directory metrics, skills distribution, and social anchor coordinates.
          </p>
        </div>

        {/* Directory switcher popup */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-mono text-zinc-500 dark:text-zinc-400 uppercase">Directory Switcher:</label>
          <select 
            id="directory-user-picker"
            value={selectedUserId} 
            onChange={(e) => {
              setSelectedUserId(e.target.value);
              setIsEditing(false);
            }}
            className="text-xs font-sans bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            {users.map(u => (
              <option key={u.id} value={u.id}>{u.name} (@{u.username})</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-xs font-mono text-zinc-400 dark:text-zinc-500 animate-pulse">
          Decrypting profile structures from secure storage...
        </div>
      ) : profileData ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* LEFT PANEL: PROFILE SUMMARY CARD */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-xs text-center relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-20 bg-zinc-50 dark:bg-zinc-950/45 border-b border-zinc-100 dark:border-zinc-850" />
              
              <div className="relative pt-6">
                <div className="w-24 h-24 rounded-full border-4 border-white dark:border-zinc-900 shadow-sm mx-auto overflow-hidden bg-zinc-100 dark:bg-zinc-850 flex items-center justify-center">
                  {profileData.profile.avatarUrl ? (
                    <img 
                      src={profileData.profile.avatarUrl || null} 
                      alt={profileData.name} 
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover" 
                    />
                  ) : (
                    <UserIcon className="w-10 h-10 text-zinc-400" />
                  )}
                </div>

                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 mt-3 font-sans">
                  {profileData.name}
                </h3>
                <p className="text-xs text-zinc-500 font-mono mt-0.5">@{profileData.username}</p>

                <div className="mt-2.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-3xs font-mono font-semibold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-450 border border-indigo-100 dark:border-indigo-900/10">
                  Role: {profileData.role}
                </div>

                <div className="text-left mt-6 pt-5 border-t border-zinc-100 dark:border-zinc-850 text-xs space-y-3 font-sans text-zinc-600 dark:text-zinc-350">
                  {profileData.profile.location && (
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-zinc-400 shrink-0" />
                      <span>{profileData.profile.location}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-zinc-400 shrink-0" />
                    <span className="truncate">{profileData.email}</span>
                  </div>
                  {profileData.profile.expertise && (
                    <div className="flex items-center gap-2.5">
                      <Award className="w-4 h-4 text-zinc-400 shrink-0" />
                      <span>{profileData.profile.expertise}</span>
                    </div>
                  )}
                </div>

                {/* SOCIAL BUTTON COVERT LINKS */}
                <div className="flex items-center justify-center gap-3 mt-6 pt-5 border-t border-zinc-100 dark:border-zinc-850">
                  {profileData.profile.github && (
                    <a 
                      href={profileData.profile.github} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="p-2 rounded bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-850 text-zinc-650 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 transition-colors"
                      title="GitHub Profile"
                    >
                      <Github className="w-4 h-4 shrink-0" />
                    </a>
                  )}
                  {profileData.profile.linkedin && (
                    <a 
                      href={profileData.profile.linkedin} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="p-2 rounded bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-850 text-zinc-650 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 transition-colors"
                      title="LinkedIn"
                    >
                      <Linkedin className="w-4 h-4 shrink-0" />
                    </a>
                  )}
                  {profileData.profile.portfolio && (
                    <a 
                      href={profileData.profile.portfolio} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="p-2 rounded bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-850 text-zinc-650 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 transition-colors"
                      title="Portfolio Website"
                    >
                      <Globe className="w-4 h-4 shrink-0" />
                    </a>
                  )}
                </div>

                {/* Owner controls edit button */}
                {currentUser.id === selectedUserId && !isEditing && (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="w-full mt-6 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-50 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 font-sans font-medium text-xs block py-2 rounded-lg cursor-pointer transition-colors"
                  >
                    Edit Workspace Profile
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT PANEL: DETAILS OR EDIT FORM */}
          <div className="lg:col-span-8">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-xs h-full">
              
              {error && <div className="text-xs bg-red-50 dark:bg-red-950/25 border border-red-100 dark:border-red-900/35 p-3 rounded-lg text-red-700 dark:text-red-400 mb-4">{error}</div>}
              {success && <div className="text-xs bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/35 p-3 rounded-lg text-emerald-700 dark:text-emerald-400 mb-4">{success}</div>}

              {isEditing ? (
                <form id="profile-edit-form" onSubmit={handleSave} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-850 pb-3 mb-2">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Tuning Active Profile Nodes</h3>
                    <div className="flex items-center gap-2">
                      <button 
                        type="button" 
                        onClick={() => setIsEditing(false)} 
                        className="text-xs text-zinc-500 hover:text-zinc-700 flex items-center gap-1 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-2 py-1 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5 shrink-0" /> Cancel
                      </button>
                      <button 
                        type="submit" 
                        className="text-xs text-white bg-indigo-600 hover:bg-indigo-500 flex items-center gap-1 px-3 py-1 rounded shadow-xs cursor-pointer font-medium"
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" /> Push Code
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1 col-span-2 md:col-span-1">
                      <label className="text-2xs font-mono text-zinc-450 dark:text-zinc-400 uppercase">Expertise Target</label>
                      <input 
                        type="text" 
                        value={editForm.expertise || ""} 
                        onChange={e => setEditForm(prev => ({ ...prev, expertise: e.target.value }))}
                        placeholder="e.g. Full Stack & Cryptographer"
                        className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                      />
                    </div>
                    <div className="space-y-1 col-span-2 md:col-span-1">
                      <label className="text-2xs font-mono text-zinc-450 dark:text-zinc-400 uppercase">Geographical Node</label>
                      <input 
                        type="text" 
                        value={editForm.location || ""} 
                        onChange={e => setEditForm(prev => ({ ...prev, location: e.target.value }))}
                        placeholder="e.g. San Francisco, CA"
                        className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                      />
                    </div>
                    <div className="space-y-1 col-span-2">
                      <label className="text-2xs font-mono text-zinc-450 dark:text-zinc-400 uppercase">Biographical Statement</label>
                      <textarea 
                        value={editForm.bio || ""} 
                        onChange={e => setEditForm(prev => ({ ...prev, bio: e.target.value }))}
                        placeholder="Tell the group about your core focus, active targets, and priorities..."
                        rows={3}
                        className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                      />
                    </div>
                    <div className="space-y-1 col-span-2">
                      <label className="text-2xs font-mono text-zinc-450 dark:text-zinc-400 uppercase">Experience, Notes & Milestones</label>
                      <textarea 
                        value={editForm.experienceNotes || ""} 
                        onChange={e => setEditForm(prev => ({ ...prev, experienceNotes: e.target.value }))}
                        placeholder="Detail professional background, past project involvement, etc..."
                        rows={2}
                        className="w-full text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                      />
                    </div>

                    {/* Skill inputs */}
                    <div className="space-y-1.5 col-span-2">
                      <label className="text-2xs font-mono text-zinc-450 dark:text-zinc-400 uppercase block">Skill Badges</label>
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          value={skillInput} 
                          onChange={e => setSkillInput(e.target.value)}
                          onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addSkill())}
                          placeholder="Type skill and press enter"
                          className="grow text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                        />
                        <button type="button" onClick={addSkill} className="text-xs bg-zinc-150 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-755 border border-zinc-200 dark:border-zinc-700 rounded px-3 cursor-pointer">Add</button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(editForm.skills || []).map(sk => (
                          <span key={sk} className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 text-zinc-850 dark:text-zinc-200 text-3xs font-mono px-2 py-0.5 rounded">
                            {sk}
                            <button type="button" onClick={() => removeSkill(sk)} className="text-zinc-450 hover:text-red-500 font-bold ml-1">×</button>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Interests inputs */}
                    <div className="space-y-1.5 col-span-2">
                      <label className="text-2xs font-mono text-zinc-450 dark:text-zinc-400 uppercase block">Interests Node</label>
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          value={interestInput} 
                          onChange={e => setInterestInput(e.target.value)}
                          onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addInterest())}
                          placeholder="Type interest and press enter"
                          className="grow text-xs font-sans bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                        />
                        <button type="button" onClick={addInterest} className="text-xs bg-zinc-150 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-755 border border-zinc-200 dark:border-zinc-700 rounded px-3 cursor-pointer">Add</button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(editForm.interests || []).map(int => (
                          <span key={int} className="inline-flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 text-zinc-850 dark:text-zinc-200 text-3xs font-mono px-2 py-0.5 rounded">
                            {int}
                            <button type="button" onClick={() => removeInterest(int)} className="text-zinc-450 hover:text-red-500 font-bold ml-1">×</button>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5 col-span-2 font-mono text-2xs border-t border-zinc-100 dark:border-zinc-850 pt-3 mt-1 text-zinc-500">
                      SOCIAL COORDINATES CONFIG
                    </div>

                    <div className="space-y-1 col-span-2 md:col-span-1">
                      <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-400 uppercase">GitHub Link</label>
                      <input 
                        type="url" 
                        value={editForm.github || ""} 
                        onChange={e => setEditForm(prev => ({ ...prev, github: e.target.value }))}
                        placeholder="https://github.com/..."
                        className="w-full text-xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                      />
                    </div>
                    <div className="space-y-1 col-span-2 md:col-span-1">
                      <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-400 uppercase">LinkedIn Profile</label>
                      <input 
                        type="url" 
                        value={editForm.linkedin || ""} 
                        onChange={e => setEditForm(prev => ({ ...prev, linkedin: e.target.value }))}
                        placeholder="https://linkedin.com/in/..."
                        className="w-full text-xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                      />
                    </div>
                    <div className="space-y-1 col-span-2 md:col-span-1">
                      <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-400 uppercase">Portfolio Website</label>
                      <input 
                        type="url" 
                        value={editForm.portfolio || ""} 
                        onChange={e => setEditForm(prev => ({ ...prev, portfolio: e.target.value }))}
                        placeholder="https://..."
                        className="w-full text-xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                      />
                    </div>
                    <div className="space-y-1 col-span-2 md:col-span-1">
                      <label className="text-3xs font-mono text-zinc-450 dark:text-zinc-400 uppercase">Photo Avatar URL Link (secure hosted)</label>
                      <input 
                        type="url" 
                        value={editForm.avatarUrl || ""} 
                        onChange={e => setEditForm(prev => ({ ...prev, avatarUrl: e.target.value }))}
                        placeholder="e.g. Unsplash URL"
                        className="w-full text-xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-zinc-850 dark:text-zinc-100"
                      />
                    </div>
                  </div>
                </form>
              ) : (
                <div id="profile-display-view" className="space-y-6 font-sans">
                  {/* Bio block */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 border-b border-zinc-100 dark:border-zinc-850 pb-2">
                      Professional Overview
                    </h3>
                    <p className="text-zinc-700 dark:text-zinc-300 text-xs leading-relaxed capitalize-first">
                      {profileData.profile.bio || "No biography provided. Adjust this block via the Edit panel."}
                    </p>
                  </div>

                  {/* Skills lists */}
                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-mono text-zinc-450 dark:text-zinc-500 uppercase">Security Verified Skills</h4>
                    {profileData.profile.skills && profileData.profile.skills.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {profileData.profile.skills.map((skill, idx) => (
                          <div 
                            id={`skill-chip-tag-${idx}`}
                            key={skill} 
                            className="bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200 rounded px-3 py-1 text-xs border border-zinc-200 dark:border-zinc-800 font-sans tracking-wide shadow-3xs flex items-center gap-1.5 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all font-semibold"
                          >
                            <Tag className="w-3.5 h-3.5 text-indigo-500" />
                            <span>{skill}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500 italic font-mono">No skill tags listed yet.</p>
                    )}
                  </div>

                  {/* Milestones and Experience */}
                  <div className="space-y-2 mt-4">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 border-b border-zinc-100 dark:border-zinc-850 pb-2">
                      Experience Narrative & Logs
                    </h3>
                    <p className="text-xs text-zinc-650 dark:text-zinc-350 leading-relaxed font-sans whitespace-pre-wrap">
                      {profileData.profile.experienceNotes || "No historical experience details configured."}
                    </p>
                  </div>

                  {/* Interests */}
                  <div className="space-y-2 mt-4 pt-2">
                    <h4 className="text-xs font-mono text-zinc-450 dark:text-zinc-500 uppercase">Interests & Researches</h4>
                    {profileData.profile.interests && profileData.profile.interests.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {profileData.profile.interests.map((interest, idx) => (
                          <span 
                            id={`interest-tag-${idx}`}
                            key={interest} 
                            className="bg-zinc-55 dark:bg-zinc-900/60 text-zinc-650 dark:text-zinc-300 rounded-lg px-2.5 py-1 text-xs border border-zinc-100 dark:border-zinc-850 font-mono text-2xs"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500 italic font-mono">No specific interests registered.</p>
                    )}
                  </div>
                </div>
              )}

            </div>
          </div>

        </div>
      ) : (
        <div className="text-center py-12 text-xs font-mono text-red-500 dark:text-red-400">
          Target user record not found in system databases.
        </div>
      )}
    </div>
  );
}
