import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Grid,
  Typography,
  CircularProgress,
  IconButton,
} from '@mui/material';
import { useHistory } from 'react-router-dom';
import './ProgramDetailsPage.css';
import Breadcrumb from '../components/Breadcrumb';
import { ServiceConfig } from '../../services/ServiceConfig';
import logger from '../../utility/logger';
import { t } from 'i18next';
import { PROGRAM_TAB_LABELS } from '../../common/constants';
import { BsFillBellFill } from 'react-icons/bs';
import { RoleType } from '../../interface/modelInterfaces';
import { useAppSelector } from '../../redux/hooks';
import EditProgramFieldCoordinatorsDialog from '../components/EditProgramFieldCoordinatorsDialog';
import EditProgramStudentsCountDialog from '../components/EditProgramStudentsCountDialog';
import ProgramConnectedSchoolPage from './ProgramConnectedSchoolPageOps';
import {
  ProgramContactsColumn,
  ProgramContact,
  ProgramData,
  ProgramInfoColumn,
  ProgramStatisticsColumn,
  ProgramStats,
} from './ProgramDetailsSections';

interface ProgramDetailComponentProps {
  id: string;
}

const formatProgramModel = (value: string) => {
  try {
    return JSON.parse(value)
      .map(
        (k: string) => PROGRAM_TAB_LABELS[k as keyof typeof PROGRAM_TAB_LABELS],
      )
      .filter(Boolean)
      .join(', ');
  } catch {
    return '';
  }
};

const formatProgramDate = (value: string) => {
  const [start, end] = value.split(/\s+/);
  if (!start || !end) return value;
  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  return `${formatDate(start)} - ${formatDate(end)}`;
};

const ProgramDetailsPage: React.FC<ProgramDetailComponentProps> = ({ id }) => {
  const api = ServiceConfig.getI().apiHandler;
  const history = useHistory();
  const roles = useAppSelector((state) => state.auth.roles) ?? [];
  const canEditFieldCoordinators = roles.some((role) =>
    [
      RoleType.PROGRAM_MANAGER,
      RoleType.OPERATIONAL_DIRECTOR,
      RoleType.SUPER_ADMIN,
    ].includes(role as RoleType),
  );
  const canEditStudentsCount = roles.some((role) =>
    [RoleType.OPERATIONAL_DIRECTOR, RoleType.SUPER_ADMIN].includes(
      role as RoleType,
    ),
  );

  const [isEditFieldCoordinatorsOpen, setIsEditFieldCoordinatorsOpen] =
    useState(false);
  const [isEditStudentsCountOpen, setIsEditStudentsCountOpen] = useState(false);
  const [fieldCoordinators, setFieldCoordinators] = useState<ProgramContact[]>(
    [],
  );
  const [data, setData] = useState<ProgramData | null>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<ProgramStats>({
    total_students: 0,
    total_teachers: 0,
    total_schools: 0,
    active_student_percentage: 0,
    active_teacher_percentage: 0,
    avg_weekly_time_minutes: 0,
  });
  const [renderDetails, setRenderDetails] = useState(false);

  const loadFieldCoordinators = useCallback(async () => {
    const response = await api.getFieldCoordinatorsByProgram(id);
    setFieldCoordinators(
      response.data.map((coordinator) => ({
        id: coordinator.id,
        name:
          coordinator.name ||
          coordinator.email ||
          coordinator.phone ||
          coordinator.id,
        role: t('Field Coordinator'),
        phone: coordinator.phone || '',
        email: coordinator.email || '',
      })),
    );
  }, [api, id]);

  useEffect(() => {
    if (!id) return;

    const fetchData = async () => {
      setLoading(true);
      const programData = await api.getProgramData(id);
      if (!programData) {
        setLoading(false);
        return;
      }
      const result = await api.program_activity_stats(id);
      await loadFieldCoordinators();
      const countStats = Array.isArray(result) ? result[0] : result;

      setStats({
        total_students: countStats.total_students ?? 0,
        total_teachers: countStats.total_teachers ?? 0,
        total_schools: countStats.total_schools ?? 0,
        active_student_percentage: countStats.active_student_percentage ?? 0,
        active_teacher_percentage: countStats.active_teacher_percentage ?? 0,
        avg_weekly_time_minutes: countStats.avg_weekly_time_minutes ?? 0,
      });

      const updatedProgramDetails = programData.programDetails.map((item) => {
        if (item.id === 'program_model')
          return { ...item, value: formatProgramModel(item.value) };
        if (item.id === 'program_date')
          return { ...item, value: formatProgramDate(item.value) };
        return item;
      });
      setData({ ...programData, programDetails: updatedProgramDetails });
      setLoading(false);
    };

    fetchData().catch((error) => {
      logger.error('Error loading program details:', error);
      setData(null);
      setLoading(false);
    });
  }, [api, id, loadFieldCoordinators]);

  if (renderDetails) {
    return <ProgramConnectedSchoolPage id={id} />;
  }

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        height="100vh"
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!data) {
    return (
      <Box className="program-detail-page-error-container">
        <Typography variant="h6">Failed to load program data.</Typography>
      </Box>
    );
  }

  return (
    <div className="program-detail-page">
      <div className="program-detail-page-header">
        <div className="program-detail-page-header-title">
          {data.programDetails.find((d) => d.label === 'Program Name')?.value}
        </div>
        <IconButton
          className="program-detail-page-header-icon"
          sx={{ color: 'black' }}
        >
          <BsFillBellFill />
        </IconButton>
      </div>

      <Box className="program-detail-page-Breadcrumb-padding">
        <Breadcrumb
          crumbs={[
            { label: t('Programs'), onClick: () => history.goBack() },
            {
              label:
                data?.programDetails.find((d) => d.label === 'Program Name')
                  ?.value ?? '',
            },
          ]}
        />

        <Grid container spacing={2}>
          <ProgramInfoColumn
            data={data}
            canEditStudentsCount={canEditStudentsCount}
            onEditStudentsCount={() => setIsEditStudentsCountOpen(true)}
          />
          <ProgramContactsColumn
            data={data}
            fieldCoordinators={fieldCoordinators}
            canEditFieldCoordinators={canEditFieldCoordinators}
            onEditFieldCoordinators={() => setIsEditFieldCoordinatorsOpen(true)}
          />
          <ProgramStatisticsColumn history={history} id={id} stats={stats} />
        </Grid>
      </Box>

      {canEditFieldCoordinators && (
        <EditProgramFieldCoordinatorsDialog
          open={isEditFieldCoordinatorsOpen}
          programId={id}
          onClose={() => setIsEditFieldCoordinatorsOpen(false)}
          onSaved={loadFieldCoordinators}
        />
      )}
      {canEditStudentsCount && (
        <EditProgramStudentsCountDialog
          open={isEditStudentsCountOpen}
          programId={id}
          programDetails={data.programDetails}
          onClose={() => setIsEditStudentsCountOpen(false)}
          onSaved={async () => {
            const refreshed = await api.getProgramData(id);
            if (!refreshed) return;
            const refreshedDetails = refreshed.programDetails.map((item) => {
              if (item.id === 'program_model')
                return { ...item, value: formatProgramModel(item.value) };
              if (item.id === 'program_date')
                return { ...item, value: formatProgramDate(item.value) };
              return item;
            });
            setData({ ...refreshed, programDetails: refreshedDetails });
          }}
        />
      )}
    </div>
  );
};

export default ProgramDetailsPage;
