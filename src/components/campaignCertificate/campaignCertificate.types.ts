export type CampaignCertificateRank = 1 | 2 | 3 | 'progress' | 'participation';

export type CampaignCertificateData = {
  campaignId: string;
  campaignName: string;
  certificateHeading?: string;
  certificateSubheading?: string;
  studentName: string;
  rank: CampaignCertificateRank;
  campaignEndDate: string | Date;
  // IDs are retained for the required analytics base context payload.
  studentId?: string;
  schoolId?: string;
  languageCode?: string;
  isNewlyEarned?: boolean;
};

export type CampaignCertificateLabels = {
  title?: string;
  awardedTo?: string;
  congratulations?: string;
  encouragement?: string;
  share?: string;
};
