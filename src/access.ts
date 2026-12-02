import type { CommunityState, OrgArea, User, WorkspaceAccess } from "./types";

export function blankAccess(): WorkspaceAccess {
  return { approverUserIds: [], kbEditorUserIds: [], itUserIds: [] };
}

export function getAccess(state: CommunityState | null | undefined): WorkspaceAccess {
  const access = state?.access;
  return {
    approverUserIds: [...(access?.approverUserIds || [])],
    kbEditorUserIds: [...(access?.kbEditorUserIds || [])],
    itUserIds: [...(access?.itUserIds || [])],
  };
}

/** CEO / admin / director — same heuristic as vault & fichajes. */
export function isCeo(user: User | undefined | null): boolean {
  if (!user) return false;
  return /owner|admin/i.test(String(user.role || ""))
    || /administrador|maestro|director|ceo|cto/i.test(String(user.title || ""));
}

export function canSeeApprovals(user: User | undefined | null, state: CommunityState | null | undefined): boolean {
  if (!user) return false;
  if (isCeo(user)) return true;
  return getAccess(state).approverUserIds.includes(user.id);
}

export function canDecideApprovals(user: User | undefined | null, state: CommunityState | null | undefined): boolean {
  return canSeeApprovals(user, state);
}

export function canEditKb(user: User | undefined | null, state: CommunityState | null | undefined): boolean {
  if (!user) return false;
  if (isCeo(user)) return true;
  return getAccess(state).kbEditorUserIds.includes(user.id);
}

export function isItMember(user: User | undefined | null, state: CommunityState | null | undefined): boolean {
  if (!user) return false;
  return getAccess(state).itUserIds.includes(user.id);
}

export function canSeeIncidents(user: User | undefined | null, state: CommunityState | null | undefined): boolean {
  if (!user) return false;
  return isCeo(user) || isItMember(user, state);
}

export function canCreateIncident(user: User | undefined | null): boolean {
  return isCeo(user);
}

export function canResolveIncident(user: User | undefined | null, state: CommunityState | null | undefined): boolean {
  return isItMember(user, state);
}

export function canPublishRelease(user: User | undefined | null, state: CommunityState | null | undefined): boolean {
  if (!user) return false;
  return isCeo(user) || isItMember(user, state);
}

export function canApproveAbsence(user: User | undefined | null, state: CommunityState | null | undefined, targetUserId: string): boolean {
  if (!user) return false;
  if (isCeo(user)) return true;
  const areas = state?.areas || [];
  return areas.some((area) => area.leadUserId === user.id && userInArea(state, area, targetUserId));
}

export function canEditOkr(user: User | undefined | null, state: CommunityState | null | undefined): boolean {
  if (!user) return false;
  if (isCeo(user)) return true;
  return (state?.areas || []).some((area) => area.leadUserId === user.id);
}

function userInArea(state: CommunityState | null | undefined, area: OrgArea, userId: string): boolean {
  if (!state) return false;
  const channelIds = new Set(area.channelIds || []);
  return state.channels.some((channel) => channelIds.has(channel.id) && channel.memberIds.includes(userId));
}

export function defaultIncidentAssigneeId(state: CommunityState | null | undefined): string | null {
  const ids = getAccess(state).itUserIds;
  if (!ids.length) return null;
  const pablo = (state?.users || []).find((user) => {
    if (!ids.includes(user.id)) return false;
    return /pablo\s*puch/i.test(user.name) || /pablo\.?puch/i.test(String(user.email || ""));
  });
  return pablo?.id || ids[0] || null;
}

export function peopleOnly(users: User[]): User[] {
  return users.filter((user) => user.role !== "system");
}
