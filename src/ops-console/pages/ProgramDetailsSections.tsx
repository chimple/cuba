import React from 'react';
import { Box, Button, Grid, Typography } from '@mui/material';
import { t } from 'i18next';
import { PAGES } from '../../common/constants';
import ContactCard from '../components/ContactCard';
import InfoCard from '../components/InfoCard';
import { getTrackableProps, TRACKABLE_IDS } from '../../analytics/trackable';

type ProgramStats = {
  total_students: number;
  total_teachers: number;
  total_schools: number;
  active_student_percentage: number;
  active_teacher_percentage: number;
  avg_weekly_time_minutes: number;
};

type ProgramData = {
  programDetails: { id: string; label: string; value: string }[];
  locationDetails: { id: string; label: string; value: string }[];
  partnerDetails: { id: string; label: string; value: string }[];
  programManagers: {
    name: string;
    role: string;
    phone: string;
    email: string;
  }[];
};

type ProgramContact = ProgramData['programManagers'][number] & { id?: string };

export const ProgramInfoColumn = ({
  data,
  canEditStudentsCount,
  onEditStudentsCount,
}: {
  data: ProgramData;
  canEditStudentsCount: boolean;
  onEditStudentsCount: () => void;
}) => (
  <Grid size={{ xs: 12, md: 4 }} order={{ xs: 2, md: 1 }}>
    <Box className="program-detail-page-column-container">
      <InfoCard
        title={t('Program Details')}
        id="ops-program-details-card"
        className="ops-program-details-card"
        {...getTrackableProps(TRACKABLE_IDS.OPS_PROGRAM_DETAILS_CARD)}
        items={data.programDetails}
        showEditIcon={canEditStudentsCount}
        onEditClick={onEditStudentsCount}
      />
      <InfoCard title={t('Partner Details')} items={data.partnerDetails} />
    </Box>
  </Grid>
);

export const ProgramContactsColumn = ({
  data,
  fieldCoordinators,
  canEditFieldCoordinators,
  onEditFieldCoordinators,
}: {
  data: ProgramData;
  fieldCoordinators: ProgramContact[];
  canEditFieldCoordinators: boolean;
  onEditFieldCoordinators: () => void;
}) => (
  <Grid size={{ xs: 12, md: 4 }} order={{ xs: 3, md: 2 }}>
    <Box className="program-detail-page-column-container">
      <InfoCard
        title={t('Location Details')}
        children={
          <Box className="program-detail-page-location-details-grid">
            {data.locationDetails.map((item, idx) => (
              <Box
                key={idx}
                className="program-detail-page-location-details-item"
              >
                <Typography className="program-detail-page-location-details-label">
                  {item.label}
                </Typography>
                <Typography className="program-detail-page-location-details-value">
                  {item.value}
                </Typography>
              </Box>
            ))}
          </Box>
        }
      />
      <InfoCard
        title={t('Program Managers')}
        children={
          <Box className="program-detail-page-managers-list">
            {data.programManagers.map((manager, idx) => (
              <ContactCard
                key={idx}
                name={manager.name}
                role={manager.role}
                phone={manager.phone || manager.email || ''}
              />
            ))}
          </Box>
        }
      />
      <InfoCard
        title={t('Field Coordinators')}
        showEditIcon={canEditFieldCoordinators}
        onEditClick={onEditFieldCoordinators}
        children={
          <Box className="program-detail-page-managers-list">
            {fieldCoordinators.map((coordinator) => (
              <ContactCard
                key={coordinator.id || coordinator.email || coordinator.phone}
                name={coordinator.name}
                role={coordinator.role}
                phone={coordinator.phone || coordinator.email || ''}
              />
            ))}
          </Box>
        }
      />
    </Box>
  </Grid>
);

export const ProgramStatisticsColumn = ({
  history,
  id,
  stats,
}: {
  history: { push: (path: string) => void };
  id: string;
  stats: ProgramStats;
}) => (
  <Grid size={{ xs: 12, md: 4 }} order={{ xs: 1, md: 3 }}>
    <Box className="program-detail-page-column-container">
      <InfoCard title={t('Program Statistics')} items={[]}>
        <Box className="program-detail-page-stats" sx={{ p: 2, mb: 2 }}>
          <Box display="flex" justifyContent="space-between" mb={1}>
            <Typography>{t('No. of Schools')}</Typography>
            <Typography fontWeight="bold">{stats.total_schools}</Typography>
          </Box>
          <Box display="flex" justifyContent="space-between" mb={1}>
            <Typography>{t('No. of Students')}</Typography>
            <Typography fontWeight="bold">{stats.total_students}</Typography>
          </Box>
          <Box display="flex" justifyContent="space-between" mb={2}>
            <Typography>{t('No. of Teachers')}</Typography>
            <Typography fontWeight="bold">{stats.total_teachers}</Typography>
          </Box>
          <Button
            variant="contained"
            fullWidth
            onClick={() =>
              history.push(
                `${PAGES.SIDEBAR_PAGE}${PAGES.PROGRAM_PAGE}${PAGES.PROGRAM_DETAIL_PAGE}${PAGES.PROGRAM_CONNECTED_SCHOOL_LIST_PAGE_OPS}/${id}`,
              )
            }
          >
            {t('View Details')}
          </Button>
        </Box>
      </InfoCard>
    </Box>
  </Grid>
);

export type { ProgramContact, ProgramData, ProgramStats };
