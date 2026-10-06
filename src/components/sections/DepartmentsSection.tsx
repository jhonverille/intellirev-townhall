"use client";

import React from "react";
import { useDashboard } from "@/context/DashboardContext";
import {
  Building2, Crown, Check, X,
  ChevronRight, UserCheck, UserX, ClipboardList
} from "lucide-react";

export function DepartmentsSection() {
  const {
    user,
    departments,
    myMembership,
    myPendingDeptRequest,
    selectedDept,
    setSelectedDept,
    deptMembers,
    isDeptLoading,
    handleOpenDept,
    handleJoinRequest,
    handleLeaveDept,
    handleApproveMember,
    handleRemoveMember,
  } = useDashboard();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-surface rounded-2xl border border-edge p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-fg flex items-center gap-2">
              <Building2 className="w-6 h-6 text-primary-600" /> Departments
            </h2>
            <p className="text-muted text-sm mt-1">
              {myMembership ? (
                <span>
                  You are in <strong>{myMembership.department?.name}</strong> &middot;{" "}
                  <button onClick={handleLeaveDept} className="text-red-500 hover:underline font-semibold">Leave Department</button>
                </span>
              ) : myPendingDeptRequest ? (
                <span className="text-amber-600 dark:text-amber-400 font-medium">&#x23F3; Pending approval for a department request.</span>
              ) : (
                "Browse and request to join a department below."
              )}
            </p>
          </div>
          {selectedDept && (
            <button
              onClick={() => setSelectedDept(null)}
              className="text-xs font-semibold text-muted hover:text-primary-600 flex items-center gap-1 border border-edge px-3 py-1.5 rounded-lg transition-colors"
            >
              &larr; All Departments
            </button>
          )}
        </div>
      </div>

      {/* Department Grid */}
      {!selectedDept && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {departments.length === 0 && (
            <div className="col-span-full py-16 text-center border-2 border-dashed border-edge rounded-2xl bg-surface">
              <Building2 className="w-10 h-10 text-faint mx-auto mb-3" />
              <p className="text-muted font-semibold uppercase tracking-widest text-2xs">No departments configured yet.</p>
              <p className="text-muted text-xs mt-1">Ask an admin to create departments in the Admin Panel.</p>
            </div>
          )}
          {departments.map((dept: any) => {
            const isMyDept = myMembership?.department_id === dept.id;
            const isPending = myPendingDeptRequest?.department_id === dept.id;
            return (
              <div
                key={dept.id}
                className={`bg-surface rounded-2xl border-2 shadow-sm hover:shadow-md transition-all cursor-pointer overflow-hidden ${isMyDept ? "border-primary-300" : "border-edge hover:border-primary-200"}`}
                onClick={() => handleOpenDept(dept)}
              >
                <div className="h-2 w-full" style={{ backgroundColor: dept.color || "#3b82f6" }} />
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-fg text-base flex items-center gap-2">
                        {dept.name}
                        {isMyDept && <span className="text-2xs font-bold bg-primary-100 text-primary-700 px-1.5 py-0.5 rounded uppercase tracking-widest">MY DEPT</span>}
                      </h3>
                      <p className="text-xs text-muted mt-0.5 line-clamp-2">{dept.description || "No description."}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-faint shrink-0 mt-1" />
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-edge-soft">
                    <div className="flex items-center gap-1.5">
                      <Crown className="w-3 h-3 text-amber-500" />
                      <span className="text-2xs font-semibold text-fg-2 uppercase tracking-wider">{dept.head?.full_name || "No Head Assigned"}</span>
                    </div>
                    {isPending && <span className="text-2xs font-bold bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded uppercase tracking-widest">Pending</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Department Detail View */}
      {selectedDept && (
        <div className="bg-surface rounded-2xl border border-edge shadow-sm overflow-hidden">
          <div className="h-3 w-full" style={{ backgroundColor: selectedDept.color || "#3b82f6" }} />
          <div className="p-6 border-b border-edge-soft">
            <h3 className="text-xl font-semibold text-fg">{selectedDept.name}</h3>
            <p className="text-sm text-muted mt-1">{selectedDept.description}</p>
            <div className="flex items-center gap-2 mt-3">
              <Crown className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-xs font-semibold text-fg-2">Head: {selectedDept.head?.full_name || "Unassigned"}</span>
              {selectedDept.head?.job_title && <span className="text-2xs text-muted">&middot; {selectedDept.head?.job_title}</span>}
            </div>
            {!myMembership && !myPendingDeptRequest && (
              <button
                onClick={() => handleJoinRequest(selectedDept.id)}
                className="mt-4 bg-primary-600 hover:bg-primary-700 text-white px-5 py-2 rounded-xl text-sm font-semibold shadow transition-all flex items-center gap-2"
              >
                <UserCheck className="w-4 h-4" /> Request to Join
              </button>
            )}
            {myPendingDeptRequest?.department_id === selectedDept.id && (
              <div className="mt-4 px-4 py-2 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-2">
                Your request is pending approval
              </div>
            )}
            {myMembership?.department_id === selectedDept.id && (
              <div className="mt-4 px-4 py-2 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-2">
                <Check className="w-3.5 h-3.5" /> You are a member of this department
              </div>
            )}
          </div>

          <div className="p-6">
            <h4 className="text-sm font-bold uppercase tracking-widest text-muted mb-4">Members ({deptMembers.filter((m: any) => m.status === "accepted").length})</h4>
            {isDeptLoading && <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600" /></div>}
            {!isDeptLoading && deptMembers.filter((m: any) => m.status === "accepted").length === 0 && (
              <p className="text-muted text-xs font-medium text-center py-6">No accepted members yet.</p>
            )}
            <div className="space-y-2 mb-6">
              {deptMembers.filter((m: any) => m.status === "accepted").map((member: any) => (
                <div key={member.id} className="flex items-center justify-between p-3 bg-canvas rounded-xl border border-edge-soft">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${member.role === "head" ? "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30" : "bg-primary-50 text-primary-700 border border-primary-100"}`}>
                      {member.user?.full_name?.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-fg flex items-center gap-1.5">
                        {member.user?.full_name}
                        {member.role === "head" && <Crown className="w-3 h-3 text-amber-500" />}
                      </p>
                      <p className="text-2xs text-muted uppercase font-semibold tracking-wider">{member.user?.job_title || member.user?.role}</p>
                    </div>
                  </div>
                  {(myMembership?.role === "head" && myMembership?.department_id === selectedDept.id && member.user?.id !== user?.id) && (
                    <button onClick={() => handleRemoveMember(member.id)} className="text-red-400 hover:text-red-600 dark:hover:text-red-400 p-1 rounded transition-colors" title="Remove member">
                      <UserX className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {(myMembership?.role === "head" && myMembership?.department_id === selectedDept.id) && deptMembers.filter((m: any) => m.status === "pending").length > 0 && (
              <div>
                <h4 className="text-sm font-bold uppercase tracking-widest text-amber-500 mb-3 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4" /> Pending Requests ({deptMembers.filter((m: any) => m.status === "pending").length})
                </h4>
                <div className="space-y-2">
                  {deptMembers.filter((m: any) => m.status === "pending").map((member: any) => (
                    <div key={member.id} className="flex items-center justify-between p-3 bg-amber-50 dark:bg-amber-500/15 rounded-xl border border-amber-200 dark:border-amber-500/30">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center text-sm font-semibold shrink-0">
                          {member.user?.full_name?.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-fg">{member.user?.full_name}</p>
                          <p className="text-2xs text-muted uppercase font-semibold tracking-wider">{member.user?.job_title || member.user?.role}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleApproveMember(member.id)} className="bg-emerald-500 hover:bg-emerald-600 text-white p-1.5 rounded-lg transition-colors" title="Approve">
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleRemoveMember(member.id)} className="bg-red-100 dark:bg-red-500/15 hover:bg-red-200 text-red-600 dark:text-red-400 p-1.5 rounded-lg transition-colors" title="Reject">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
