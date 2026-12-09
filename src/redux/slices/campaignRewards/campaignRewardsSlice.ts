import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { CampaignCertificateData } from '../../../components/campaignCertificate/campaignCertificate.types';

export const CURRENT_STUDENT_CERTIFICATE_KEY = '__current_student__';

type CampaignRewardsState = {
  studentId: string | null;
  hasUnseenCertificate: boolean;
  isProfileSelectionInProgress: boolean;
  pendingCertificates: Record<string, CampaignCertificateData[]>;
};

const initialState: CampaignRewardsState = {
  studentId: null,
  hasUnseenCertificate: false,
  isProfileSelectionInProgress: false,
  pendingCertificates: {},
};

export const campaignRewardsSlice = createSlice({
  name: 'campaignRewards',
  initialState,
  reducers: {
    setCampaignRewardsState: (
      state,
      action: PayloadAction<{
        studentId: string;
        hasUnseenCertificate: boolean;
      }>,
    ) => {
      state.studentId = action.payload.studentId;
      state.hasUnseenCertificate = action.payload.hasUnseenCertificate;
    },
    clearUnseenCertificate: (state, action: PayloadAction<string>) => {
      if (state.studentId === action.payload)
        state.hasUnseenCertificate = false;
    },
    setCertificateProfileSelectionInProgress: (
      state,
      action: PayloadAction<boolean>,
    ) => {
      state.isProfileSelectionInProgress = action.payload;
    },
    queueCampaignCertificate: (
      state,
      action: PayloadAction<CampaignCertificateData>,
    ) => {
      const certificate = action.payload;
      const studentKey =
        certificate.studentId ?? CURRENT_STUDENT_CERTIFICATE_KEY;
      const queue = state.pendingCertificates[studentKey] ?? [];
      // Avoid duplicate entries if the same result sync is replayed.
      if (!queue.some((item) => item.campaignId === certificate.campaignId)) {
        queue.push(certificate);
      }
      state.pendingCertificates[studentKey] = queue;
    },
    clearPendingCampaignCertificate: (state, action: PayloadAction<string>) => {
      delete state.pendingCertificates[action.payload];
    },
    dequeuePendingCampaignCertificate: (
      state,
      action: PayloadAction<string>,
    ) => {
      const queue = state.pendingCertificates[action.payload];
      if (!queue?.length) return;
      queue.shift();
      if (!queue.length) delete state.pendingCertificates[action.payload];
    },
  },
});

export const {
  clearPendingCampaignCertificate,
  dequeuePendingCampaignCertificate,
  clearUnseenCertificate,
  queueCampaignCertificate,
  setCertificateProfileSelectionInProgress,
  setCampaignRewardsState,
} = campaignRewardsSlice.actions;
export default campaignRewardsSlice.reducer;
