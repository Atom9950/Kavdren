export interface SiteInfoDraft {
  name: string;
  code: string;
  phaseLabel: string;
  projectType: string;
  location: string;
  sitePhone: string;
  startDate: string;
  endDate: string;
  workersRecruited: string;
  workerBatchName: string;
  managerId: string;
  storeManagerId: string;
  photoUrls: string[];
}

let currentDraft: SiteInfoDraft | null = null;

export function setSiteDraft(draft: SiteInfoDraft) {
  currentDraft = draft;
}

export function getSiteDraft(): SiteInfoDraft | null {
  return currentDraft;
}

export function clearSiteDraft() {
  currentDraft = null;
}

