import React, { useEffect } from 'react';
import { IonRouterOutlet } from '@ionic/react';
import { HardwareBackButtonHandler } from '../common/backButtonRegistry';
import TermsGate from '../components/termsandconditons/TermsGate';
import { useNavigationHandler } from '../helper/navigation/NavigationHandler';
import { useGenericPopup } from '../hooks/useGenericPopup';
import { useOpsConsoleBodyClass } from '../hooks/useOpsConsoleBodyClass';
import { useRouteAudioCleanup } from '../hooks/useRouteAudioCleanup';
import { useUsageLimitModal } from '../hooks/useUsageLimitModal';
import { usePredictiveDownloads } from '../hooks/usePredictiveDownloads';
import { useAppSelector } from '../redux/hooks';
import { setCertificateProfileSelectionInProgress } from '../redux/slices/campaignRewards/campaignRewardsSlice';
import { store } from '../redux/store';
import AppRoutes from './AppRoutes';
import AppOverlays from './AppOverlays';
import { CampaignCertificateHost } from '../components/campaignCertificate';
import { SqliteApi } from '../services/api/SqliteApi';
import { Util } from '../utility/util';
import {
  CURRENT_STUDENT_CHANGED_EVENT,
  LidoLessonLoadFailedKey,
  MODES,
  SELECTED_CLASSES,
} from '../common/constants';

const AppRouteEffects = () => {
  useNavigationHandler();
  useOpsConsoleBodyClass();
  useRouteAudioCleanup();
  useEffect(() => {
    // This guard is only meaningful during one profile-selection transition.
    // Reset any persisted value left by an interrupted app session.
    store.dispatch(setCertificateProfileSelectionInProgress(false));

    let disposed = false;
    let lastSelectedStudentId = Util.getCurrentStudent()?.id;
    let syncInFlight = false;
    let profilesPreloaded = false;
    let pendingStudentId: string | undefined;
    const syncedStudentIds = new Set<string>();

    // Campaign rewards are student-scoped. Sync the selected profile as soon
    // as it is available, then warm the cache for the other profiles in the
    // background so switching profiles does not require a refresh.
    const syncProfiles = async (selectedStudentId: string) => {
      const api = await SqliteApi.getInstance();
      if (disposed) return;

      // Sync the selected student before warming other profiles.
      await api
        .syncCampaignRewards(selectedStudentId)
        .then(() => syncedStudentIds.add(selectedStudentId))
        .catch(() => undefined);
      const syncPendingSelection = async () => {
        const pendingId = pendingStudentId;
        pendingStudentId = undefined;
        if (!pendingId || syncedStudentIds.has(pendingId) || disposed) return;
        await api
          .syncCampaignRewards(pendingId)
          .then(() => syncedStudentIds.add(pendingId))
          .catch(() => undefined);
      };
      if (disposed) return;

      const studentIds = new Set<string>();
      const isSchoolMode =
        api.currentMode === MODES.SCHOOL ||
        api.currentMode === MODES.TEACHER_SCHOOL;

      if (isSchoolMode) {
        const schoolId = api.currentSchool?.id ?? Util.getCurrentSchool()?.id;
        const selectedClass = api.currentClass ?? Util.getCurrentClass();
        let classIds: string[] = [];

        if (schoolId) {
          const classes = await api
            .getClassesBySchoolId(schoolId)
            .catch(() => []);
          classIds = classes.map((classroom) => classroom.id);
        } else {
          const storedClasses = localStorage.getItem(SELECTED_CLASSES);
          if (storedClasses) {
            try {
              const parsedClasses: unknown = JSON.parse(storedClasses);
              if (Array.isArray(parsedClasses)) {
                classIds = parsedClasses.flatMap((classroom) =>
                  typeof classroom === 'object' &&
                  classroom !== null &&
                  'id' in classroom &&
                  typeof classroom.id === 'string'
                    ? [classroom.id]
                    : [],
                );
              }
            } catch {
              classIds = [];
            }
          }

          if (classIds.length === 0 && selectedClass?.id) {
            classIds = [selectedClass.id];
          }
        }

        for (const classId of new Set(classIds)) {
          if (disposed) return;
          await syncPendingSelection();
          const students = await api
            .getStudentsForClass(classId)
            .catch(() => []);
          students.forEach((student) => {
            if (student?.id) studentIds.add(student.id);
          });
        }
      } else {
        const profiles = await api.getParentStudentProfiles().catch(() => []);
        profiles.forEach((profile) => {
          if (profile?.id) studentIds.add(profile.id);
        });
      }
      await syncPendingSelection();
      for (const syncedId of syncedStudentIds) studentIds.delete(syncedId);
      const otherStudentIds = [...studentIds];
      for (const studentId of otherStudentIds) {
        if (disposed) return;
        await syncPendingSelection();
        if (syncedStudentIds.has(studentId)) continue;
        await api
          .syncCampaignRewards(studentId)
          .then(() => syncedStudentIds.add(studentId))
          .catch(() => undefined);
      }
      await syncPendingSelection();
      profilesPreloaded = true;
    };

    const startSync = (studentId: string) => {
      if (profilesPreloaded && syncedStudentIds.has(studentId)) return;
      if (syncInFlight) {
        pendingStudentId = studentId;
        return;
      }
      syncInFlight = true;
      void syncProfiles(studentId).finally(() => {
        syncInFlight = false;
        const pendingId = pendingStudentId;
        pendingStudentId = undefined;
        if (pendingId && !disposed && !syncedStudentIds.has(pendingId)) {
          startSync(pendingId);
        }
      });
    };

    const handleStudentChange = (event: Event) => {
      const studentId = (event as CustomEvent<{ id?: string }>)?.detail?.id;
      if (!studentId || studentId === lastSelectedStudentId) {
        return;
      }
      lastSelectedStudentId = studentId;
      startSync(studentId);
    };

    window.addEventListener(CURRENT_STUDENT_CHANGED_EVENT, handleStudentChange);

    const timer = window.setTimeout(() => {
      const studentId = Util.getCurrentStudent()?.id;
      if (!studentId) return;
      lastSelectedStudentId = studentId;
      startSync(studentId);
    }, 0);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      window.removeEventListener(
        CURRENT_STUDENT_CHANGED_EVENT,
        handleStudentChange,
      );
    };
  }, []);
  return null;
};

const AppContent: React.FC = () => {
  const isGlobalLoading = useAppSelector((state) => state.auth.globalLoading);
  const popup = useGenericPopup();
  const usageLimit = useUsageLimitModal();
  const [showLessonLoadError, setShowLessonLoadError] = React.useState(false);
  usePredictiveDownloads();

  useEffect(() => {
    const onLessonLoadFailed = () => setShowLessonLoadError(true);
    window.addEventListener(LidoLessonLoadFailedKey, onLessonLoadFailed);
    return () =>
      window.removeEventListener(LidoLessonLoadFailedKey, onLessonLoadFailed);
  }, []);

  return (
    <>
      <AppRouteEffects />
      <TermsGate />
      <HardwareBackButtonHandler
        popupDataRef={popup.popupDataRef}
        setPopupData={popup.setPopupData}
        popupManager={popup.popupManager}
        showModalRef={usageLimit.showModalRef}
        setShowModal={usageLimit.setShowModal}
      />
      <IonRouterOutlet>
        <AppRoutes />
      </IonRouterOutlet>
      <AppOverlays
        isGlobalLoading={isGlobalLoading}
        popupData={popup.popupData}
        onPopupClose={popup.closePopup}
        onPopupAction={popup.actOnPopup}
        showBreakModal={usageLimit.showModal}
        onContinueFromBreak={usageLimit.continueAfterBreak}
        showBreakToast={usageLimit.showToast}
        onDismissBreakToast={() => usageLimit.setShowToast(false)}
        showLessonLoadError={showLessonLoadError}
        onDismissLessonLoadError={() => setShowLessonLoadError(false)}
      />
      {/* Global host lets lesson evaluation open the certificate from any route. */}
      <CampaignCertificateHost />
    </>
  );
};

export default AppContent;
