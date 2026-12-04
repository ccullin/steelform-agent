// src/lib/types/workflowTypes.ts


export interface NotifyAdminInput {
  needsAdminReview: boolean;
  documentId: string;
  title: string;
  sourceMessageId: string;
  newSolutionName?: string;
  newMachineBrandName?: string;
}
