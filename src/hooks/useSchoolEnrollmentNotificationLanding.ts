import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { EVENTS, HOMEHEADERLIST } from '../common/constants';
import { Util } from '../utility/util';
import {
  SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_STATUS,
  SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_TIMEOUT_MS,
  SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_INTERACTION_EVENT,
} from '../services/notifications/schoolEnrollmentHomeworkNotificationsConfig';
import {
  getPendingSchoolEnrollmentInteractions,
  removePendingSchoolEnrollmentInteraction,
} from '../services/notifications/schoolEnrollmentHomeworkAnalytics';

type EnrollmentVisit = { clickId: string; studentId: string };

export const useSchoolEnrollmentNotificationLanding = (
  currentHeader: string,
  locationKey: string | undefined,
  locationSearch: string,
): EnrollmentVisit | null => {
  const [visit, setVisit] = useState<EnrollmentVisit | null>(null);

  useEffect(() => {
    const recordPendingInteractions = () => {
      if (currentHeader !== HOMEHEADERLIST.ASSIGNMENT) {
        setVisit(null);
        return;
      }
      for (const {
        storageKey,
        interaction,
      } of getPendingSchoolEnrollmentInteractions()) {
        const elapsed = Date.now() - new Date(interaction.clicked_at).getTime();
        const homeworkPageLanded =
          Number.isFinite(elapsed) &&
          elapsed <= SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_TIMEOUT_MS;
        if (
          homeworkPageLanded &&
          interaction.target_student_id === Util.getCurrentStudent()?.id
        ) {
          setVisit({
            clickId: interaction.click_id,
            studentId: interaction.target_student_id,
          });
        }
        removePendingSchoolEnrollmentInteraction(storageKey);
        void Util.logEvent(EVENTS.SCHOOL_ENROLLMENT_NOTIFICATION_INTERACTION, {
          click_id: interaction.click_id,
          notification_id: interaction.notification_id,
          parent_user_id: interaction.parent_user_id,
          target_student_id: interaction.target_student_id,
          template_id: interaction.template_id,
          campaign_id: interaction.campaign_id,
          language: interaction.language,
          scheduled_at: interaction.scheduled_at,
          clicked_at: interaction.clicked_at,
          landed_at: homeworkPageLanded ? new Date().toISOString() : '',
          notification_clicked: true,
          homework_page_landed: homeworkPageLanded,
          landing_status: homeworkPageLanded
            ? SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_STATUS.LANDED
            : SCHOOL_ENROLLMENT_NOTIFICATION_LANDING_STATUS.NOT_LANDED,
          platform: Capacitor.getPlatform(),
        });
      }
    };
    recordPendingInteractions();
    window.addEventListener(
      SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_INTERACTION_EVENT,
      recordPendingInteractions,
    );
    return () => {
      window.removeEventListener(
        SCHOOL_ENROLLMENT_NOTIFICATION_PENDING_INTERACTION_EVENT,
        recordPendingInteractions,
      );
    };
  }, [currentHeader, locationKey, locationSearch]);

  return visit;
};
