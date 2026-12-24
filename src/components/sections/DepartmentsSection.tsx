"use client";

import React from "react";
import { Building2, Check, ChevronRight, ClipboardList, Crown, UserCheck, UserX, X } from "lucide-react";
import { useDashboard } from "@/context/DashboardContext";
import { Avatar } from "@/components/ui/Avatar";
import { cn } from "@/lib/cn";
import type { DepartmentMember } from "@/types";

const PENDING = "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30";
const notice = "inline-flex flex-wrap items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold";

export function DepartmentsSection() {
  const { departments, myMembership, myPendingDeptRequest, selectedDept, handleOpenDept, handleLeaveDept, isDataLoading } = useDashboard();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-edge bg-surface p-6 shadow-sm">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-semibold text-fg"><Building2 className="h-6 w-6 text-primary-600" aria-hidden /> Departments</h2>
          <p className="mt-1 text-sm text-muted">
            {myMembership ? (
              <>You are in <strong>{myMembership.department?.name}</strong> · <button type="button" onClick={handleLeaveDept} className="font-semibold text-red-500 hover:underline">Leave department</button></>
            ) : myPendingDeptRequest ? (
              <>Your request to join <strong>{myPendingDeptRequest.department?.name}</strong> is waiting for approval · <button type="button" onClick={handleLeaveDept} className="font-semibold text-red-500 hover:underline">Withdraw request</button></>
            ) : (
              "Browse the departments and ask to join yours."
            )}
          </p>
        </div>
        {selectedDept && (
          <button type="button" onClick={() => handleOpenDept(null)} className="shrink-0 rounded-lg border border-edge px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:text-primary-600">← All departments</button>
        )}
      </div>

      {selectedDept ? <DepartmentDetail /> : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {departments.length === 0 && !isDataLoading && (
            <div className="col-span-full rounded-2xl border-2 border-dashed border-edge bg-surface py-16 text-center text-muted">
              <Building2 className="mx-auto mb-3 h-10 w-10 text-faint" aria-hidden />
              <p className="text-xs font-medium">No departments yet.</p>
              <p className="mt-1 text-xs">An admin can create them in the Admin Panel.</p>
            </div>
          )}
          {departments.map((dept) => {
            const isMine = myMembership?.department_id === dept.id;
            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => handleOpenDept(dept.id)}
                className={cn("overflow-hidden rounded-2xl border-2 bg-surface text-left shadow-sm transition-all hover:shadow-md", isMine ? "border-primary-300" : "border-edge hover:border-primary-200")}
              >
                <span className="block h-2 w-full" style={{ backgroundColor: dept.color || "#3b82f6" }} />
                <span className="block p-5">
                  <span className="mb-3 flex items-start justify-between">
                    <span>
                      <span className="flex items-center gap-2 text-base font-semibold text-fg">
                        {dept.name}
                        {isMine && <span className="rounded bg-primary-100 px-1.5 py-0.5 text-xs font-medium text-primary-700">Yours</span>}
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-xs text-muted">{dept.description || "No description."}</span>
                    </span>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-faint" aria-hidden />
                  </span>
                  <span className="flex items-center justify-between border-t border-edge-soft pt-3 text-xs font-medium text-fg-2">
                    <span className="flex items-center gap-1.5"><Crown className="h-3 w-3 text-amber-500" aria-hidden /> {dept.head?.full_name || "No head yet"}</span>
                    {myPendingDeptRequest?.department_id === dept.id && <span className={cn("rounded border px-1.5 py-0.5", PENDING)}>Pending</span>}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DepartmentDetail() {
  const { user, isAdmin, myMembership, myPendingDeptRequest, selectedDept, deptMembers, isDeptLoading, handleJoinRequest, handleApproveMember, handleRemoveMember } = useDashboard();
  if (!selectedDept) return null;
  const dept = selectedDept;
  const members = deptMembers.filter((m) => m.status === "accepted");
  const requests = deptMembers.filter((m) => m.status === "pending");
  const isHere = myMembership?.department_id === dept.id;
  const canManage = isAdmin || (isHere && myMembership?.role === "head");

  return (
    <div className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-sm">
      <div className="h-3 w-full" style={{ backgroundColor: dept.color || "#3b82f6" }} />
      <div className="border-b border-edge-soft p-6">
        <h3 className="text-xl font-semibold text-fg">{dept.name}</h3>
        <p className="mt-1 text-sm text-muted">{dept.description}</p>
        <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-fg-2">
          <Crown className="h-3.5 w-3.5 text-amber-500" aria-hidden /> Head: {dept.head?.full_name || "none yet"}
          {dept.head?.job_title && <span className="font-normal text-muted">· {dept.head.job_title}</span>}
        </p>
        <div className="mt-4">
          {!myMembership && !myPendingDeptRequest && (
            <button type="button" onClick={() => handleJoinRequest(dept.id)} className="flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2 text-sm font-semibold text-white shadow transition-all hover:bg-primary-700"><UserCheck className="h-4 w-4" aria-hidden /> Request to join</button>
          )}
          {myPendingDeptRequest?.department_id === dept.id && <p className={cn(notice, PENDING)}>Your request is waiting for approval</p>}
          {isHere && <p className={cn(notice, "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400")}><Check className="h-3.5 w-3.5" aria-hidden /> You are a member of this department</p>}
        </div>
      </div>

      <div className="space-y-6 p-6">
        {canManage && requests.length > 0 && (
          <div>
            <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-600 dark:text-amber-400"><ClipboardList className="h-4 w-4" aria-hidden /> Requests to join ({requests.length})</h4>
            <div className="space-y-2">
              {requests.map((m) => (
                <MemberRow key={m.id} member={m} className={PENDING}>
                  <button type="button" onClick={() => handleApproveMember(m.id)} className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"><Check className="h-3.5 w-3.5" aria-hidden /> Approve</button>
                  <button type="button" onClick={() => handleRemoveMember(m)} className="flex items-center gap-1 rounded-lg bg-surface-3 px-3 py-1.5 text-xs font-semibold text-fg-2 transition-colors hover:bg-edge"><X className="h-3.5 w-3.5" aria-hidden /> Decline</button>
                </MemberRow>
              ))}
            </div>
          </div>
        )}

        <div>
          <h4 className="mb-3 text-sm font-semibold text-fg-2">Members ({members.length})</h4>
          {isDeptLoading && <div className="flex justify-center py-8" role="status" aria-label="Loading members"><div className="h-6 w-6 animate-spin rounded-full border-b-2 border-primary-600" /></div>}
          {!isDeptLoading && members.length === 0 && <p className="py-6 text-center text-xs font-medium text-muted">No members yet.</p>}
          <div className="space-y-2">
            {members.map((m) => (
              <MemberRow key={m.id} member={m} className="border-edge-soft bg-canvas">
                {canManage && m.user_id !== user?.id && (
                  <button type="button" onClick={() => handleRemoveMember(m)} aria-label={`Remove ${m.user?.full_name}`} title="Remove from department" className="rounded-lg p-2 text-muted transition-colors hover:text-red-600 dark:hover:text-red-400"><UserX className="h-4 w-4" aria-hidden /></button>
                )}
              </MemberRow>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MemberRow({ member, className, children }: { member: DepartmentMember; className?: string; children?: React.ReactNode }) {
  const { setSelectedProfile } = useDashboard();
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3", className)}>
      <button type="button" onClick={() => member.user && setSelectedProfile(member.user)} className="flex min-w-0 items-center gap-3 text-left">
        <Avatar src={member.user?.avatar_url} name={member.user?.full_name} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-fg">{member.user?.full_name}{member.role === "head" && <Crown className="h-3 w-3 text-amber-500" aria-label="Head" />}</span>
          <span className="block text-xs font-medium text-muted">{member.user?.job_title || member.user?.role}</span>
        </span>
      </button>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}
