"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { 
  Users, 
  Settings, 
  Film, 
  Gamepad2, 
  ShieldAlert,
  Search,
  CheckCircle2,
  XCircle,
  Plus,
  RefreshCcw,
  Edit,
  Building2,
  Crown,
  Trash2,
  ArrowRightLeft,
  UserCheck,
  Save,
  LayoutList,
  ToggleLeft,
  ToggleRight,
  Award
} from "lucide-react";
import { contentTypeIcon } from "@/lib/contentType";

export default function AdminDashboard() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("users");
  const [loading, setLoading] = useState(true);

  // Data
  const [users, setUsers] = useState<any[]>([]);
  const [perks, setPerks] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [navFeatures, setNavFeatures] = useState<any[]>([]);

  // User search
  const [userSearchQuery, setUserSearchQuery] = useState("");

  // Modals & Forms
  const [editingUser, setEditingUser] = useState<any>(null);
  const [newPerk, setNewPerk] = useState({ title: '', description: '', price: 0, content_type: 'movie', thumbnail_url: '', content_url: '', shortcode: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingPerk, setEditingPerk] = useState<any>(null);
  const [isUploadingArt, setIsUploadingArt] = useState(false);
  const [isPerkSubmitting, setIsPerkSubmitting] = useState(false);

  // Department form
  const [newDept, setNewDept] = useState({ name: '', description: '', color: '#3b82f6', head_id: '' });
  const [editingDept, setEditingDept] = useState<any>(null);
  const [isDeptSubmitting, setIsDeptSubmitting] = useState(false);

  // Transfer modal
  const [transferUser, setTransferUser] = useState<any>(null);
  const [transferDeptId, setTransferDeptId] = useState('');

  // Badges
  const [badges, setBadges] = useState<any[]>([]);
  const [newBadge, setNewBadge] = useState({ name: '', description: '', icon: '🏆', color: '#f59e0b', tier: 'standard' });
  const [editingBadge, setEditingBadge] = useState<any>(null);
  const [isBadgeSubmitting, setIsBadgeSubmitting] = useState(false);

  // Grant/revoke badge modal
  const [badgeUser, setBadgeUser] = useState<any>(null);
  const [badgeUserGrants, setBadgeUserGrants] = useState<any[]>([]);
  const [selectedBadgeId, setSelectedBadgeId] = useState('');
  const [grantReason, setGrantReason] = useState('');
  const [isGranting, setIsGranting] = useState(false);

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .single();

      if (!profile || profile.role !== "admin") {
        router.push("/"); // Not authorized
        return;
      }

      setCurrentUser(profile);
      fetchData();
    };

    checkAdmin();
  }, [router]);

  const fetchData = async () => {
    setLoading(true);
    // Fetch users
    const { data: usersData } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    if (usersData) setUsers(usersData);

    // Fetch perks
    const { data: perksData } = await supabase.from("internal_content").select("*").order("created_at", { ascending: false });
    if (perksData) setPerks(perksData);

    // Fetch departments with head + member count
    const { data: deptsData } = await supabase
      .from("departments")
      .select("*, head:profiles!departments_head_id_fkey(id, full_name, job_title)")
      .order("name");
    if (deptsData) setDepartments(deptsData);

    // Fetch navigation features
    const { data: featuresData } = await supabase
      .from("platform_features")
      .select("*")
      .order("category")
      .order("label");
    if (featuresData) setNavFeatures(featuresData);

    // Fetch badge catalog
    const { data: badgesData } = await supabase.from("badges").select("*").order("created_at", { ascending: false });
    if (badgesData) setBadges(badgesData);

    setLoading(false);
  };

  // =====================
  // BADGE HANDLERS
  // =====================
  const handleCreateBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBadgeSubmitting(true);

    const { data, error } = await supabase.from("badges").insert([newBadge]).select().single();

    if (data && !error) {
      setBadges([data, ...badges]);
      setNewBadge({ name: '', description: '', icon: '🏆', color: '#f59e0b', tier: 'standard' });
    } else if (error) {
      alert(`Failed to create badge: ${error.message}`);
    }
    setIsBadgeSubmitting(false);
  };

  const handleUpdateBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBadgeSubmitting(true);

    const { data, error } = await supabase
      .from("badges")
      .update({
        name: editingBadge.name,
        description: editingBadge.description,
        icon: editingBadge.icon,
        color: editingBadge.color,
        tier: editingBadge.tier,
        is_active: editingBadge.is_active,
      })
      .eq("id", editingBadge.id)
      .select()
      .single();

    if (data && !error) {
      setBadges(badges.map(b => b.id === editingBadge.id ? data : b));
      setEditingBadge(null);
    } else if (error) {
      alert(`Failed to update badge: ${error.message}`);
    }
    setIsBadgeSubmitting(false);
  };

  const openBadgeModal = async (user: any) => {
    setBadgeUser(user);
    setSelectedBadgeId('');
    setGrantReason('');
    setBadgeUserGrants([]);
    const { data } = await supabase
      .from("user_badges")
      .select("*, badge:badges(*)")
      .eq("user_id", user.id)
      .is("revoked_at", null)
      .order("granted_at", { ascending: false });
    if (data) setBadgeUserGrants(data);
  };

  const handleGrantBadge = async () => {
    if (!badgeUser || !selectedBadgeId) { alert("Please select a badge to award."); return; }
    setIsGranting(true);

    // NOTE: unlike handleTransferUser, this is ADDITIVE. Do not delete existing rows here —
    // that would wipe every badge the employee holds.
    const { error } = await supabase.rpc("grant_badge", {
      p_badge_id: selectedBadgeId,
      p_user_id: badgeUser.id,
      p_reason: grantReason.trim() || null,
    });

    if (error) {
      alert(`Failed to award badge: ${error.message}`);
      setIsGranting(false);
      return;
    }

    await openBadgeModal(badgeUser);   // refresh the grant list in place
    setSelectedBadgeId('');
    setGrantReason('');
    setIsGranting(false);
  };

  const handleRevokeBadge = async (userBadgeId: string) => {
    if (!confirm("Revoke this badge? The record is kept for audit but the badge stops showing.")) return;

    const { error } = await supabase.rpc("revoke_badge", { p_user_badge_id: userBadgeId });
    if (error) {
      alert(`Failed to revoke badge: ${error.message}`);
      return;
    }
    setBadgeUserGrants(prev => prev.filter(g => g.id !== userBadgeId));
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setIsSubmitting(true);

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: editingUser.full_name,
        role: editingUser.role,
        balance: editingUser.balance,
        is_active: editingUser.is_active
      })
      .eq("id", editingUser.id);

    if (!error) {
       setUsers(users.map(u => u.id === editingUser.id ? editingUser : u));
       setEditingUser(null);
    }
    setIsSubmitting(false);
  };

  /** Mirrors the slugify_shortcode() SQL function so client and DB agree on the derived code. */
  const slugifyShortcode = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

  /**
   * Uploads sticker art to the `stickers` bucket and returns its public URL.
   * Animated GIF/WebP/APNG are supported and need no special handling — they animate natively
   * in the <img> tags the sticker components already render.
   */
  const uploadStickerArt = async (file: File): Promise<string | null> => {
    if (file.size > 524288) {
      alert(`That file is ${(file.size / 1024).toFixed(0)}KB. Sticker art must be under 512KB — animated GIFs get heavy fast, and these render at 40px in the picker.`);
      return null;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    // crypto.randomUUID keeps re-uploads from colliding and avoids stale CDN caching
    // that would otherwise serve the old art after a replacement.
    const filePath = `${crypto.randomUUID()}.${ext}`;

    const { error } = await supabase.storage.from("stickers").upload(filePath, file, {
      upsert: false,
      contentType: file.type,
      cacheControl: "31536000",
    });
    if (error) { alert(`Sticker upload failed: ${error.message}`); return null; }

    return supabase.storage.from("stickers").getPublicUrl(filePath).data.publicUrl;
  };

  const handleCreatePerk = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Stickers get a :shortcode: so they can be typed inline. Derive it from the title unless
    // the admin typed one. Non-stickers store null so they never occupy the unique index.
    const payload = {
      ...newPerk,
      shortcode: newPerk.content_type === 'sticker'
        ? (slugifyShortcode(newPerk.shortcode || newPerk.title) || null)
        : null,
    };

    const { data, error } = await supabase
      .from("internal_content")
      .insert([payload])
      .select()
      .single();

    if (data && !error) {
      setPerks([data, ...perks]);
      setNewPerk({ title: '', description: '', price: 0, content_type: 'movie', thumbnail_url: '', content_url: '', shortcode: '' });
    }
    setIsSubmitting(false);
  };

  const handleUpdatePerk = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPerkSubmitting(true);

    const { data, error } = await supabase
      .from("internal_content")
      .update({
        title: editingPerk.title,
        description: editingPerk.description,
        price: editingPerk.price,
        content_type: editingPerk.content_type,
        thumbnail_url: editingPerk.thumbnail_url || null,
        shortcode: editingPerk.content_type === 'sticker'
          ? (slugifyShortcode(editingPerk.shortcode || editingPerk.title) || null)
          : null,
        content_url: editingPerk.content_url || null,
      })
      .eq("id", editingPerk.id)
      .select()
      .single();

    if (data && !error) {
      setPerks(perks.map(p => p.id === editingPerk.id ? data : p));
      setEditingPerk(null);
    } else if (error) {
      alert(`Failed to update perk: ${error.message}`);
    }
    setIsPerkSubmitting(false);
  };

  // =====================
  // DEPARTMENT HANDLERS
  // =====================
  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsDeptSubmitting(true);

    const payload = {
      name: newDept.name,
      description: newDept.description,
      color: newDept.color || '#3b82f6',
      head_id: newDept.head_id || null
    };

    const { data, error } = await supabase.from("departments").insert([payload]).select("*, head:profiles!departments_head_id_fkey(id, full_name)").single();
    if (data && !error) {
      // If a head is set, also create them as an accepted head member
      if (payload.head_id) {
        await supabase.from("department_members").upsert({
          department_id: data.id,
          user_id: payload.head_id,
          status: 'accepted',
          role: 'head'
        }, { onConflict: 'department_id,user_id' });
      }
      setDepartments([...departments, data]);
      setNewDept({ name: '', description: '', color: '#3b82f6', head_id: '' });
      alert("Department created successfully.");
    } else if (error) {
      alert(`Error: ${error.message}`);
    }
    setIsDeptSubmitting(false);
  };

  // =====================
  // NAVIGATION HANDLERS
  // =====================
  const handleToggleNavFeature = async (featureKey: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from("platform_features")
      .update({ is_active: !currentStatus })
      .eq("key", featureKey);
      
    if (!error) {
      setNavFeatures(navFeatures.map(f => f.key === featureKey ? { ...f, is_active: !currentStatus } : f));
    }
  };

  const handleUpdateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsDeptSubmitting(true);

    const { data, error } = await supabase
      .from("departments")
      .update({
        name: editingDept.name,
        description: editingDept.description,
        color: editingDept.color,
        head_id: editingDept.head_id || null,
        is_active: editingDept.is_active
      })
      .eq("id", editingDept.id)
      .select("*, head:profiles!departments_head_id_fkey(id, full_name)")
      .single();

    if (data && !error) {
      // Update the department head member record
      if (editingDept.head_id) {
        // Remove old head role
        await supabase.from("department_members").update({ role: 'member' }).eq("department_id", editingDept.id).eq("role", "head");
        // Upsert new head
        await supabase.from("department_members").upsert({
          department_id: editingDept.id,
          user_id: editingDept.head_id,
          status: 'accepted',
          role: 'head'
        }, { onConflict: 'department_id,user_id' });
      }
      setDepartments(departments.map(d => d.id === editingDept.id ? data : d));
      setEditingDept(null);
    } else if (error) {
      alert(`Error: ${error.message}`);
    }
    setIsDeptSubmitting(false);
  };

  const handleDeleteDept = async (deptId: string) => {
    if (!confirm("Deactivate this department? All members will be removed.")) return;
    const { error } = await supabase.from("departments").update({ is_active: false }).eq("id", deptId);
    if (!error) setDepartments(departments.filter(d => d.id !== deptId));
  };

  const handleTransferUser = async () => {
    if (!transferUser || !transferDeptId) { alert("Please select a target department."); return; }
    setIsDeptSubmitting(true);

    // Remove from current dept
    await supabase.from("department_members").delete().eq("user_id", transferUser.id);

    // Add to new dept as accepted member
    const { error } = await supabase.from("department_members").insert({
      department_id: transferDeptId,
      user_id: transferUser.id,
      status: 'accepted',
      role: 'member'
    });

    if (!error) {
      // Update profile department name
      const dept = departments.find(d => d.id === transferDeptId);
      if (dept) {
        await supabase.from("profiles").update({ department: dept.name }).eq("id", transferUser.id);
        setUsers(users.map(u => u.id === transferUser.id ? { ...u, department: dept.name } : u));
      }
      setTransferUser(null);
      setTransferDeptId('');
      alert("User transferred successfully!");
    } else {
      alert(`Transfer failed: ${error.message}`);
    }
    setIsDeptSubmitting(false);
  };

  if (loading) {
     return <div className="min-h-screen flex items-center justify-center bg-slate-50"><RefreshCcw className="w-8 h-8 animate-spin text-primary-600" /></div>;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => router.push('/')}>
              <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center text-white font-black text-xl">
                T
              </div>
              <span className="font-bold text-lg tracking-tight text-slate-800">Townhall Admin Panel</span>
            </div>
            <div className="flex items-center gap-4">
               <button onClick={() => router.push('/')} className="text-sm font-medium text-slate-500 hover:text-primary-600">Back to App</button>
               <div className="h-8 w-8 bg-primary-100 text-primary-700 rounded-full flex items-center justify-center font-bold text-xs ring-2 ring-white">
                  {currentUser?.full_name?.charAt(0)}
               </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
         <aside className="lg:col-span-1 space-y-2">
            <button 
               onClick={() => setActiveTab('users')}
               className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'users' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200 bg-slate-100'}`}
            >
               <Users className="w-4 h-4" /> Employee Directory
            </button>
            <button 
               onClick={() => setActiveTab('departments')}
               className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'departments' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200 bg-slate-100'}`}
            >
               <Building2 className="w-4 h-4" /> Departments
            </button>
            <button 
               onClick={() => setActiveTab('perks')}
               className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'perks' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200 bg-slate-100'}`}
            >
               <Film className="w-4 h-4" /> Office Perks Management
            </button>
            <button
               onClick={() => setActiveTab('badges')}
               className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'badges' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200 bg-slate-100'}`}
            >
               <Award className="w-4 h-4" /> Recognition Badges
            </button>
            <button
               onClick={() => setActiveTab('nav')}
               className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === 'nav' ? 'bg-primary-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200 bg-slate-100'}`}
            >
               <LayoutList className="w-4 h-4" /> Navigation Elements
            </button>
         </aside>

         <div className="lg:col-span-3">
            {/* =========== USERS =========== */}
            {activeTab === 'users' && (
               <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                     <h2 className="text-lg font-bold text-slate-800">User Management</h2>
                     <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                           type="text"
                           placeholder="Search employees..."
                           value={userSearchQuery}
                           onChange={(e) => setUserSearchQuery(e.target.value)}
                           className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                        />
                     </div>
                  </div>
                  <div className="overflow-x-auto">
                     <table className="w-full text-left border-collapse">
                        <thead>
                           <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider font-bold">
                              <th className="p-4 border-b border-slate-200">User</th>
                              <th className="p-4 border-b border-slate-200">Role</th>
                              <th className="p-4 border-b border-slate-200">Department</th>
                              <th className="p-4 border-b border-slate-200">Balance</th>
                              <th className="p-4 border-b border-slate-200">Status</th>
                              <th className="p-4 border-b border-slate-200 text-right">Actions</th>
                           </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                           {(() => {
                              const q = userSearchQuery.trim().toLowerCase();
                              const filteredUsers = q
                                 ? users.filter(u =>
                                      u.full_name?.toLowerCase().includes(q) ||
                                      u.email?.toLowerCase().includes(q) ||
                                      u.department?.toLowerCase().includes(q) ||
                                      u.role?.toLowerCase().includes(q)
                                   )
                                 : users;

                              if (filteredUsers.length === 0) {
                                 return (
                                    <tr>
                                       <td colSpan={6} className="p-8 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">
                                          {q ? `No employees match "${userSearchQuery}"` : "No employees found."}
                                       </td>
                                    </tr>
                                 );
                              }

                              return filteredUsers.map(user => (
                                 <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="p-4">
                                       <div className="flex items-center gap-3">
                                          <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                                             {user.full_name?.charAt(0) || '?'}
                                          </div>
                                          <div>
                                             <p className="text-sm font-bold text-slate-800">{user.full_name}</p>
                                             <p className="text-xs text-slate-500 font-mono tracking-tighter">{user.id.split('-')[0]}...</p>
                                          </div>
                                       </div>
                                    </td>
                                    <td className="p-4">
                                       <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-bold uppercase tracking-widest ${user.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'}`}>
                                          {user.role}
                                       </span>
                                    </td>
                                    <td className="p-4 text-sm text-slate-600">{user.department || <span className="text-slate-300 italic text-xs">Unassigned</span>}</td>
                                    <td className="p-4 text-sm font-bold text-slate-700">{user.balance} ¢</td>
                                    <td className="p-4">
                                       {user.is_active ? (
                                          <span className="flex items-center gap-1 text-xs font-bold text-emerald-600"><CheckCircle2 className="w-3 h-3" /> Active</span>
                                       ) : (
                                          <span className="flex items-center gap-1 text-xs font-bold text-red-600"><XCircle className="w-3 h-3" /> Deactivated</span>
                                       )}
                                    </td>
                                    <td className="p-4 text-right">
                                       <div className="flex justify-end gap-1">
                                          <button onClick={() => { setTransferUser(user); setTransferDeptId(departments.find(d => d.name === user.department)?.id || ''); }} className="text-slate-400 hover:text-indigo-600 p-1 transition-colors" title="Transfer department">
                                             <ArrowRightLeft className="w-4 h-4" />
                                          </button>
                                          <button onClick={() => openBadgeModal(user)} className="text-slate-400 hover:text-amber-600 p-1 transition-colors" title="Manage badges">
                                             <Award className="w-4 h-4" />
                                          </button>
                                          <button onClick={() => setEditingUser(user)} className="text-slate-400 hover:text-primary-600 p-1 transition-colors" title="Edit user">
                                             <Edit className="w-4 h-4" />
                                          </button>
                                       </div>
                                    </td>
                                 </tr>
                              ));
                           })()}
                        </tbody>
                     </table>
                  </div>
               </div>
            )}

            {/* =========== DEPARTMENTS =========== */}
            {activeTab === 'departments' && (
               <div className="space-y-6">
                  {/* Create Department Form */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                     <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><Plus className="w-4 h-4 text-primary-600" /> Create New Department</h2>
                     <form onSubmit={handleCreateDept} className="grid grid-cols-2 gap-4">
                        <div>
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Department Name *</label>
                           <input required type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newDept.name} onChange={e => setNewDept({...newDept, name: e.target.value})} placeholder="e.g. Engineering" />
                        </div>
                        <div>
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Department Head (Optional)</label>
                           <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newDept.head_id} onChange={e => setNewDept({...newDept, head_id: e.target.value})}>
                              <option value="">— No Head Yet —</option>
                              {users.filter(u => u.is_active).map(u => (
                                 <option key={u.id} value={u.id}>{u.full_name} ({u.job_title || u.role})</option>
                              ))}
                           </select>
                        </div>
                        <div className="col-span-2">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Description</label>
                           <input type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newDept.description} onChange={e => setNewDept({...newDept, description: e.target.value})} placeholder="What does this department do?" />
                        </div>
                        <div>
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Theme Color</label>
                           <div className="flex gap-2 items-center">
                              <input type="color" className="h-9 w-12 rounded border border-slate-200 cursor-pointer" value={newDept.color} onChange={e => setNewDept({...newDept, color: e.target.value})} />
                              <span className="text-xs font-mono text-slate-500">{newDept.color}</span>
                           </div>
                        </div>
                        <div className="flex items-end">
                           <button type="submit" disabled={isDeptSubmitting} className="bg-primary-600 hover:bg-primary-700 text-white px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-50 w-full justify-center">
                              <Plus className="w-4 h-4" /> Create Department
                           </button>
                        </div>
                     </form>
                  </div>

                  {/* Department List */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                     <div className="p-6 border-b border-slate-100">
                        <h2 className="text-lg font-bold text-slate-800">Active Departments ({departments.length})</h2>
                     </div>
                     {departments.length === 0 && (
                        <div className="p-12 text-center text-slate-400">
                           <Building2 className="w-10 h-10 mx-auto mb-3 opacity-20" />
                           <p className="text-xs font-bold uppercase tracking-widest">No departments yet.</p>
                        </div>
                     )}
                     <div className="divide-y divide-slate-100">
                        {departments.map(dept => (
                           <div key={dept.id} className="p-5 flex items-center gap-4 hover:bg-slate-50/50 transition-colors">
                              <div className="w-3 h-10 rounded-full shrink-0" style={{ backgroundColor: dept.color || '#3b82f6' }} />
                              <div className="flex-1 min-w-0">
                                 <p className="font-bold text-slate-800">{dept.name}</p>
                                 <p className="text-xs text-slate-500 line-clamp-1">{dept.description}</p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                 <Crown className="w-3 h-3 text-amber-500" />
                                 <span className="text-[10px] font-bold text-slate-500 uppercase">{dept.head?.full_name || 'No Head'}</span>
                              </div>
                              <div className="flex gap-1 shrink-0">
                                 <button onClick={() => setEditingDept({ ...dept, head_id: dept.head_id || '' })} className="text-slate-400 hover:text-primary-600 p-1.5 transition-colors rounded-lg hover:bg-primary-50" title="Edit">
                                    <Edit className="w-4 h-4" />
                                 </button>
                                 <button onClick={() => handleDeleteDept(dept.id)} className="text-slate-400 hover:text-red-600 p-1.5 transition-colors rounded-lg hover:bg-red-50" title="Deactivate">
                                    <Trash2 className="w-4 h-4" />
                                 </button>
                              </div>
                           </div>
                        ))}
                     </div>
                  </div>
               </div>
            )}

            {/* =========== PERKS =========== */}
            {activeTab === 'perks' && (
               <div className="space-y-6">
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                     <h2 className="text-lg font-bold text-slate-800 mb-4">Add New Office Perk</h2>
                     <form onSubmit={handleCreatePerk} className="grid grid-cols-2 gap-4">
                        <div className="col-span-2 sm:col-span-1">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Title</label>
                           <input required type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newPerk.title} onChange={e => setNewPerk({...newPerk, title: e.target.value})} />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Price (Coins)</label>
                           <input required type="number" min="0" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newPerk.price} onChange={e => setNewPerk({...newPerk, price: parseInt(e.target.value)})} />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Type</label>
                           <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newPerk.content_type} onChange={e => setNewPerk({...newPerk, content_type: e.target.value})}>
                              <option value="movie">Movie</option>
                              <option value="game">Game</option>
                              <option value="sticker">Sticker</option>
                           </select>
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">{newPerk.content_type === 'sticker' ? 'Sticker Art' : 'Thumbnail URL'}</label>
                           {newPerk.content_type === 'sticker' ? (
                              <div className="flex items-center gap-3">
                                 <div className="w-12 h-12 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                                    {newPerk.thumbnail_url
                                       ? <img src={newPerk.thumbnail_url} alt="" className="w-full h-full object-contain" />
                                       : <span className="text-lg">✨</span>}
                                 </div>
                                 <label className={`flex-1 text-center text-xs font-bold px-3 py-2.5 rounded-lg border border-dashed transition-colors ${isUploadingArt ? 'text-slate-400 border-slate-200 cursor-wait' : 'text-primary-600 border-primary-300 hover:bg-primary-50 cursor-pointer'}`}>
                                    {isUploadingArt ? 'Uploading…' : newPerk.thumbnail_url ? 'Replace art' : 'Upload art (GIF, PNG, WebP)'}
                                    <input
                                       type="file"
                                       accept="image/gif,image/png,image/jpeg,image/webp,image/apng"
                                       className="hidden"
                                       disabled={isUploadingArt}
                                       onChange={async e => {
                                          const f = e.target.files?.[0];
                                          if (!f) return;
                                          setIsUploadingArt(true);
                                          const url = await uploadStickerArt(f);
                                          if (url) setNewPerk(p => {
                                             // Derive a Title from the filename when it's still blank,
                                             // so "party-parrot.gif" becomes "Party Parrot" -> :party_parrot:
                                             const base = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
                                             const title = p.title || base.replace(/\b\w/g, c => c.toUpperCase());
                                             return { ...p, thumbnail_url: url, title };
                                          });
                                          setIsUploadingArt(false);
                                          e.target.value = '';
                                       }}
                                    />
                                 </label>
                              </div>
                           ) : (
                              <input type="url" placeholder="https://..." className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newPerk.thumbnail_url} onChange={e => setNewPerk({...newPerk, thumbnail_url: e.target.value})} />
                           )}
                           {newPerk.content_type === 'sticker' && (
                              <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">Animated GIFs work — they play wherever the sticker appears. Max 512KB; square art looks best.</p>
                           )}
                        </div>
                        {newPerk.content_type === 'sticker' && (
                        <div className="col-span-2">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Shortcode <span className="text-slate-400 font-normal normal-case tracking-normal">(what people type in a comment)</span></label>
                           <div className="flex items-center gap-2">
                              <span className="text-slate-400 font-mono text-sm">:</span>
                              <input
                                 type="text"
                                 placeholder={slugifyShortcode(newPerk.title) || 'party_parrot'}
                                 className="flex-1 bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm font-mono"
                                 value={newPerk.shortcode}
                                 onChange={e => setNewPerk({ ...newPerk, shortcode: e.target.value })}
                              />
                              <span className="text-slate-400 font-mono text-sm">:</span>
                           </div>
                           <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                              Leave blank to derive it from the title automatically — &quot;{newPerk.title || 'Party Parrot'}&quot; becomes <span className="font-mono text-slate-500">:{slugifyShortcode(newPerk.shortcode || newPerk.title) || 'party_parrot'}:</span>
                           </p>
                        </div>
                        )}
                        {newPerk.content_type !== 'sticker' && (
                        <div className="col-span-2">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Content URL <span className="text-slate-400 font-normal normal-case tracking-normal">(Watch / Play destination)</span></label>
                           <input type="url" placeholder="https://..." className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newPerk.content_url} onChange={e => setNewPerk({...newPerk, content_url: e.target.value})} />
                        </div>
                        )}
                        <div className="col-span-2">
                           <button type="submit" disabled={isSubmitting} className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50">
                              <Plus className="w-4 h-4" /> Add Perk
                           </button>
                        </div>
                     </form>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                     <div className="p-6 border-b border-slate-100">
                        <h2 className="text-lg font-bold text-slate-800">Current Perks Inventory</h2>
                     </div>
                     <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {perks.map(perk => (
                           <div key={perk.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50 flex gap-3">
                              <div className="w-12 h-12 bg-white border border-slate-200 rounded flex items-center justify-center shrink-0 overflow-hidden">
                                 {perk.thumbnail_url ? <img src={perk.thumbnail_url} alt={perk.title} className="w-full h-full object-cover" /> : contentTypeIcon(perk.content_type, "w-5 h-5")}
                              </div>
                              <div className="flex-1 min-w-0">
                                 <p className="font-bold text-slate-800 text-sm line-clamp-1">{perk.title}</p>
                                 <div className="flex items-center gap-2 mt-1">
                                    <span className="text-[10px] font-black text-primary-600">{perk.price} ¢</span>
                                    <span className="text-[8px] bg-slate-200 text-slate-500 px-1 py-0.5 rounded uppercase font-bold">{perk.content_type}</span>
                                 </div>
                              </div>
                              <button onClick={() => setEditingPerk({ ...perk })} className="text-slate-400 hover:text-primary-600 p-1.5 h-fit transition-colors rounded-lg hover:bg-primary-50 shrink-0" title="Edit">
                                 <Edit className="w-3.5 h-3.5" />
                              </button>
                           </div>
                        ))}
                     </div>
                  </div>
               </div>
            )}

            {/* =========== RECOGNITION BADGES =========== */}
            {activeTab === 'badges' && (
               <div className="space-y-8">
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                     <h2 className="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2">
                        <Award className="w-5 h-5 text-amber-500" /> Create a Badge
                     </h2>
                     <p className="text-sm text-slate-500 mb-6">
                        Badges are awarded by admins and can never be bought, sold, or traded — that is what keeps them meaningful.
                     </p>
                     <form onSubmit={handleCreateBadge} className="grid grid-cols-2 gap-4">
                        <div className="col-span-2 sm:col-span-1">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Name</label>
                           <input required type="text" placeholder="e.g. Employee of the Month" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newBadge.name} onChange={e => setNewBadge({...newBadge, name: e.target.value})} />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Tier</label>
                           <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newBadge.tier} onChange={e => setNewBadge({...newBadge, tier: e.target.value})}>
                              <option value="standard">Standard</option>
                              <option value="silver">Silver</option>
                              <option value="gold">Gold</option>
                              <option value="platinum">Platinum</option>
                           </select>
                        </div>
                        <div className="col-span-2">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Description</label>
                           <input type="text" placeholder="What does earning this badge mean?" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newBadge.description} onChange={e => setNewBadge({...newBadge, description: e.target.value})} />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Icon (emoji)</label>
                           <input type="text" maxLength={4} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={newBadge.icon} onChange={e => setNewBadge({...newBadge, icon: e.target.value})} />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Color</label>
                           <div className="flex gap-2 items-center">
                              <input type="color" className="h-9 w-12 rounded border border-slate-200 cursor-pointer" value={newBadge.color} onChange={e => setNewBadge({...newBadge, color: e.target.value})} />
                              <span className="text-xs font-mono text-slate-500">{newBadge.color}</span>
                           </div>
                        </div>
                        <div className="col-span-2">
                           <button type="submit" disabled={isBadgeSubmitting} className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50">
                              <Plus className="w-4 h-4" /> Add Badge
                           </button>
                        </div>
                     </form>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                     <div className="p-6 border-b border-slate-100">
                        <h2 className="text-lg font-bold text-slate-800">Badge Catalog</h2>
                        <p className="text-sm text-slate-500 mt-1">Award these to employees from the Employee Directory.</p>
                     </div>
                     <div className="divide-y divide-slate-100">
                        {badges.length === 0 && (
                           <p className="p-6 text-sm text-slate-400 italic">No badges yet. Create one above.</p>
                        )}
                        {badges.map(badge => (
                           <div key={badge.id} className="p-4 flex items-center gap-4">
                              <div
                                 className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 border"
                                 style={{ backgroundColor: badge.color + '1A', borderColor: badge.color + '33' }}
                              >
                                 {badge.icon}
                              </div>
                              <div className="flex-1 min-w-0">
                                 <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-bold text-slate-800 text-sm">{badge.name}</p>
                                    <span
                                       className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border"
                                       style={{ color: badge.color, backgroundColor: badge.color + '14', borderColor: badge.color + '33' }}
                                    >
                                       {badge.tier}
                                    </span>
                                    {!badge.is_active && (
                                       <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-slate-100 text-slate-400 border border-slate-200">
                                          Inactive
                                       </span>
                                    )}
                                 </div>
                                 <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{badge.description || <span className="italic text-slate-300">No description</span>}</p>
                              </div>
                              <button onClick={() => setEditingBadge({ ...badge })} className="text-slate-400 hover:text-primary-600 p-1.5 transition-colors rounded-lg hover:bg-primary-50 shrink-0" title="Edit badge">
                                 <Edit className="w-4 h-4" />
                              </button>
                           </div>
                        ))}
                     </div>
                  </div>
               </div>
            )}

            {/* =========== NAVIGATION FEATURES =========== */}
            {activeTab === 'nav' && (
               <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                     <div>
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-3">
                          <LayoutList className="w-5 h-5 text-primary-600" /> Platform Navigation
                        </h2>
                        <p className="text-sm text-slate-500 mt-1">Toggle which items appear on the user&apos;s left sidebar. Changes apply immediately.</p>
                     </div>
                  </div>

                  <div className="p-6">
                     <div className="space-y-8">
                        {['main', 'explore', 'advertising'].map((category) => {
                           const catFeatures = navFeatures.filter(f => f.category === category);
                           if (catFeatures.length === 0) return null;

                           return (
                              <div key={category}>
                                 <h3 className="text-xs font-black text-slate-400 tracking-widest uppercase mb-4 border-b border-slate-100 pb-2">{category.toUpperCase()} GROUP</h3>
                                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {catFeatures.map(item => (
                                       <div key={item.key} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
                                          <div>
                                             <p className="font-bold text-slate-800 text-sm">{item.label}</p>
                                             <p className="text-xs text-slate-500 font-mono mt-0.5">{item.key}</p>
                                          </div>
                                          <button
                                            onClick={() => handleToggleNavFeature(item.key, item.is_active)}
                                            className={`p-1 transition-colors ${item.is_active ? 'text-primary-600' : 'text-slate-300'}`}
                                            aria-label={item.is_active ? 'Disable' : 'Enable'}
                                          >
                                            {item.is_active ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
                                          </button>
                                       </div>
                                    ))}
                                 </div>
                              </div>
                           );
                        })}
                     </div>
                  </div>
               </div>
            )}
         </div>
      </main>

      {/* Edit User Modal */}
      {editingUser && (
         <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
               <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-bold text-slate-800">Edit User Profile</h3>
                  <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-600"><XCircle className="w-5 h-5" /></button>
               </div>
               <form onSubmit={handleUpdateUser} className="p-5 space-y-4">
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Full Name</label>
                     <input type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingUser.full_name} onChange={e => setEditingUser({...editingUser, full_name: e.target.value})} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Company Role</label>
                        <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingUser.role} onChange={e => setEditingUser({...editingUser, role: e.target.value})}>
                           <option value="employee">Employee</option>
                           <option value="admin">Admin</option>
                        </select>
                     </div>
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Coin Balance</label>
                        <input type="number" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingUser.balance} onChange={e => setEditingUser({...editingUser, balance: parseInt(e.target.value)})} />
                     </div>
                  </div>
                  <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-center justify-between mt-4">
                     <div>
                        <p className="text-sm font-bold text-red-900">Account Access</p>
                        <p className="text-[10px] text-red-700 font-medium leading-tight">If deactivated, the user cannot log in, but ledger data remains.</p>
                     </div>
                     <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={editingUser.is_active} onChange={e => setEditingUser({...editingUser, is_active: e.target.checked})} />
                        <div className="w-9 h-5 bg-red-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                     </label>
                  </div>
                  <div className="flex gap-3 pt-4 border-t border-slate-100">
                     <button type="button" onClick={() => setEditingUser(null)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-bold transition-colors">Cancel</button>
                     <button type="submit" disabled={isSubmitting} className="flex-1 bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-lg text-sm font-bold transition-colors">Save Changes</button>
                  </div>
               </form>
            </div>
         </div>
      )}

      {/* Edit Department Modal */}
      {editingDept && (
         <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
               <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-bold text-slate-800">Edit Department</h3>
                  <button onClick={() => setEditingDept(null)} className="text-slate-400 hover:text-slate-600"><XCircle className="w-5 h-5" /></button>
               </div>
               <form onSubmit={handleUpdateDept} className="p-5 space-y-4">
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Name</label>
                     <input required type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingDept.name} onChange={e => setEditingDept({...editingDept, name: e.target.value})} />
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Description</label>
                     <input type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingDept.description} onChange={e => setEditingDept({...editingDept, description: e.target.value})} />
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Department Head</label>
                     <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingDept.head_id || ''} onChange={e => setEditingDept({...editingDept, head_id: e.target.value})}>
                        <option value="">— No Head —</option>
                        {users.filter(u => u.is_active).map(u => (
                           <option key={u.id} value={u.id}>{u.full_name} ({u.job_title || u.role})</option>
                        ))}
                     </select>
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Theme Color</label>
                     <div className="flex gap-2 items-center">
                        <input type="color" className="h-9 w-12 rounded border border-slate-200 cursor-pointer" value={editingDept.color || '#3b82f6'} onChange={e => setEditingDept({...editingDept, color: e.target.value})} />
                        <span className="text-xs font-mono text-slate-500">{editingDept.color}</span>
                     </div>
                  </div>
                  <div className="flex gap-3 pt-4 border-t border-slate-100">
                        <button type="button" onClick={() => setEditingDept(null)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-bold">Cancel</button>
                     <button type="submit" disabled={isDeptSubmitting} className="flex-1 bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2">
                        <Save className="w-4 h-4" /> Save Changes
                     </button>
                  </div>
               </form>
            </div>
         </div>
      )}

      {/* Edit Perk Modal */}
      {editingPerk && (
         <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
               <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-bold text-slate-800">Edit Perk</h3>
                  <button onClick={() => setEditingPerk(null)} className="text-slate-400 hover:text-slate-600"><XCircle className="w-5 h-5" /></button>
               </div>
               <form onSubmit={handleUpdatePerk} className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Title</label>
                     <input required type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingPerk.title} onChange={e => setEditingPerk({...editingPerk, title: e.target.value})} />
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Description</label>
                     <input type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingPerk.description || ''} onChange={e => setEditingPerk({...editingPerk, description: e.target.value})} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Price (Coins)</label>
                        <input required type="number" min="0" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingPerk.price} onChange={e => setEditingPerk({...editingPerk, price: parseInt(e.target.value)})} />
                     </div>
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Type</label>
                        <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingPerk.content_type} onChange={e => setEditingPerk({...editingPerk, content_type: e.target.value})}>
                           <option value="movie">Movie</option>
                           <option value="game">Game</option>
                           <option value="sticker">Sticker</option>
                        </select>
                     </div>
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">{editingPerk.content_type === 'sticker' ? 'Sticker Art' : 'Thumbnail URL'}</label>
                     {editingPerk.content_type === 'sticker' ? (
                        <>
                           <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                                 {editingPerk.thumbnail_url
                                    ? <img src={editingPerk.thumbnail_url} alt="" className="w-full h-full object-contain" />
                                    : <span className="text-lg">✨</span>}
                              </div>
                              <label className={`flex-1 text-center text-xs font-bold px-3 py-2.5 rounded-lg border border-dashed transition-colors ${isUploadingArt ? 'text-slate-400 border-slate-200 cursor-wait' : 'text-primary-600 border-primary-300 hover:bg-primary-50 cursor-pointer'}`}>
                                 {isUploadingArt ? 'Uploading…' : editingPerk.thumbnail_url ? 'Replace art' : 'Upload art (GIF, PNG, WebP)'}
                                 <input
                                    type="file"
                                    accept="image/gif,image/png,image/jpeg,image/webp,image/apng"
                                    className="hidden"
                                    disabled={isUploadingArt}
                                    onChange={async e => {
                                       const f = e.target.files?.[0];
                                       if (!f) return;
                                       setIsUploadingArt(true);
                                       const url = await uploadStickerArt(f);
                                       if (url) setEditingPerk((p: any) => ({ ...p, thumbnail_url: url }));
                                       setIsUploadingArt(false);
                                       e.target.value = '';
                                    }}
                                 />
                              </label>
                           </div>
                           <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">Animated GIFs work. Max 512KB.</p>
                           <div className="mt-3">
                              <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Shortcode</label>
                              <div className="flex items-center gap-2">
                                 <span className="text-slate-400 font-mono text-sm">:</span>
                                 <input
                                    type="text"
                                    placeholder={slugifyShortcode(editingPerk.title) || 'party_parrot'}
                                    className="flex-1 bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm font-mono"
                                    value={editingPerk.shortcode || ''}
                                    onChange={e => setEditingPerk({ ...editingPerk, shortcode: e.target.value })}
                                 />
                                 <span className="text-slate-400 font-mono text-sm">:</span>
                              </div>
                              <p className="text-[10px] text-slate-400 mt-1.5">Renders as <span className="font-mono text-slate-500">:{slugifyShortcode(editingPerk.shortcode || editingPerk.title) || 'party_parrot'}:</span> in posts and comments.</p>
                           </div>
                        </>
                     ) : (
                        <input type="url" placeholder="https://..." className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingPerk.thumbnail_url || ''} onChange={e => setEditingPerk({...editingPerk, thumbnail_url: e.target.value})} />
                     )}
                  </div>
                  {editingPerk.content_type !== 'sticker' && (
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Content URL <span className="text-slate-400 font-normal normal-case tracking-normal">(Watch / Play destination)</span></label>
                     <input type="url" placeholder="https://..." className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingPerk.content_url || ''} onChange={e => setEditingPerk({...editingPerk, content_url: e.target.value})} />
                  </div>
                  )}
                  <div className="flex gap-3 pt-4 border-t border-slate-100">
                     <button type="button" onClick={() => setEditingPerk(null)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-bold">Cancel</button>
                     <button type="submit" disabled={isPerkSubmitting} className="flex-1 bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2">
                        <Save className="w-4 h-4" /> Save Changes
                     </button>
                  </div>
               </form>
            </div>
         </div>
      )}

      {/* Transfer Department Modal */}
      {transferUser && (
         <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
               <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-bold text-slate-800 flex items-center gap-2"><ArrowRightLeft className="w-4 h-4 text-indigo-600" /> Transfer Department</h3>
                  <button onClick={() => setTransferUser(null)} className="text-slate-400 hover:text-slate-600"><XCircle className="w-5 h-5" /></button>
               </div>
               <div className="p-5 space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                     <div className="w-10 h-10 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold shrink-0">
                        {transferUser.full_name?.charAt(0)}
                     </div>
                     <div>
                        <p className="text-sm font-bold text-slate-800">{transferUser.full_name}</p>
                        <p className="text-xs text-slate-500">Currently in: <strong>{transferUser.department || 'No Department'}</strong></p>
                     </div>
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Move to Department</label>
                     <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={transferDeptId} onChange={e => setTransferDeptId(e.target.value)}>
                        <option value="">— Select Department —</option>
                        {departments.map(d => (
                           <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                     </select>
                  </div>
                  <div className="flex gap-3 pt-2">
                     <button onClick={() => setTransferUser(null)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-bold">Cancel</button>
                     <button onClick={handleTransferUser} disabled={isDeptSubmitting || !transferDeptId} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                        <ArrowRightLeft className="w-4 h-4" /> Transfer
                     </button>
                  </div>
               </div>
            </div>
         </div>
      )}

      {/* Edit Badge Modal */}
      {editingBadge && (
         <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
               <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-bold text-slate-800 flex items-center gap-2"><Award className="w-4 h-4 text-amber-500" /> Edit Badge</h3>
                  <button onClick={() => setEditingBadge(null)} className="text-slate-400 hover:text-slate-600"><XCircle className="w-5 h-5" /></button>
               </div>
               <form onSubmit={handleUpdateBadge} className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Name</label>
                     <input required type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingBadge.name} onChange={e => setEditingBadge({...editingBadge, name: e.target.value})} />
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Description</label>
                     <input type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingBadge.description || ''} onChange={e => setEditingBadge({...editingBadge, description: e.target.value})} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Icon</label>
                        <input type="text" maxLength={4} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingBadge.icon} onChange={e => setEditingBadge({...editingBadge, icon: e.target.value})} />
                     </div>
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Tier</label>
                        <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={editingBadge.tier} onChange={e => setEditingBadge({...editingBadge, tier: e.target.value})}>
                           <option value="standard">Standard</option>
                           <option value="silver">Silver</option>
                           <option value="gold">Gold</option>
                           <option value="platinum">Platinum</option>
                        </select>
                     </div>
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Color</label>
                     <div className="flex gap-2 items-center">
                        <input type="color" className="h-9 w-12 rounded border border-slate-200 cursor-pointer" value={editingBadge.color} onChange={e => setEditingBadge({...editingBadge, color: e.target.value})} />
                        <span className="text-xs font-mono text-slate-500">{editingBadge.color}</span>
                     </div>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                     <input type="checkbox" checked={editingBadge.is_active} onChange={e => setEditingBadge({...editingBadge, is_active: e.target.checked})} className="rounded border-slate-300" />
                     <span className="text-sm text-slate-700 font-medium">Active (inactive badges cannot be awarded)</span>
                  </label>
                  <div className="flex gap-3 pt-4 border-t border-slate-100">
                     <button type="button" onClick={() => setEditingBadge(null)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-bold">Cancel</button>
                     <button type="submit" disabled={isBadgeSubmitting} className="flex-1 bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2">
                        <Save className="w-4 h-4" /> Save Changes
                     </button>
                  </div>
               </form>
            </div>
         </div>
      )}

      {/* Award / Revoke Badge Modal */}
      {badgeUser && (
         <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
               <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-bold text-slate-800 flex items-center gap-2"><Award className="w-4 h-4 text-amber-500" /> Recognition</h3>
                  <button onClick={() => setBadgeUser(null)} className="text-slate-400 hover:text-slate-600"><XCircle className="w-5 h-5" /></button>
               </div>
               <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                  <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                     <div className="w-10 h-10 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold shrink-0">
                        {badgeUser.full_name?.charAt(0)}
                     </div>
                     <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-800 truncate">{badgeUser.full_name}</p>
                        <p className="text-xs text-slate-500">{badgeUserGrants.length} badge{badgeUserGrants.length === 1 ? '' : 's'} held</p>
                     </div>
                  </div>

                  {badgeUserGrants.length > 0 && (
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Currently Held</label>
                        <div className="space-y-2">
                           {badgeUserGrants.map(g => (
                              <div key={g.id} className="flex items-center gap-2 p-2 rounded-lg border" style={{ backgroundColor: (g.badge?.color || '#64748b') + '0F', borderColor: (g.badge?.color || '#64748b') + '33' }}>
                                 <span className="text-base shrink-0">{g.badge?.icon}</span>
                                 <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold text-slate-800 truncate">{g.badge?.name}</p>
                                    {g.reason && <p className="text-[10px] text-slate-500 truncate">{g.reason}</p>}
                                 </div>
                                 <button onClick={() => handleRevokeBadge(g.id)} className="text-slate-400 hover:text-red-600 p-1 shrink-0 transition-colors" title="Revoke badge">
                                    <XCircle className="w-4 h-4" />
                                 </button>
                              </div>
                           ))}
                        </div>
                     </div>
                  )}

                  <div className="pt-2 border-t border-slate-100">
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Award a Badge</label>
                     <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={selectedBadgeId} onChange={e => setSelectedBadgeId(e.target.value)}>
                        <option value="">— Select Badge —</option>
                        {badges
                           .filter(b => b.is_active && !badgeUserGrants.some(g => g.badge_id === b.id))
                           .map(b => (
                              <option key={b.id} value={b.id}>{b.icon} {b.name}</option>
                           ))}
                     </select>
                  </div>

                  <div>
                     <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Reason <span className="text-slate-400 font-normal normal-case tracking-normal">(optional, shown on their profile)</span></label>
                     <input type="text" placeholder="What did they do?" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={grantReason} onChange={e => setGrantReason(e.target.value)} />
                  </div>

                  <div className="flex gap-3 pt-2">
                     <button onClick={() => setBadgeUser(null)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-lg text-sm font-bold">Close</button>
                     <button onClick={handleGrantBadge} disabled={isGranting || !selectedBadgeId} className="flex-1 bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                        <Award className="w-4 h-4" /> Award
                     </button>
                  </div>
               </div>
            </div>
         </div>
      )}
    </div>
  );
}
