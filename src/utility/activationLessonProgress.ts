import { useEffect } from 'react';
import { STUDENT_RESULT } from '../common/constants';
import logger from './logger';

// Activation lesson completion guard.
export const ACTIVATION_LESSON_COMPLETED_EVENT = 'activation-lesson-completed';

const activationLessonCompletedKey = (studentId: string) =>
  `activation_lesson_completed_${studentId}`;

export const hasCompletedActivationLesson = (studentId: string): boolean => {
  try {
    return (
      localStorage.getItem(activationLessonCompletedKey(studentId)) === 'true'
    );
  } catch {
    return false;
  }
};

export const markActivationLessonCompleted = (studentId: string): void => {
  try {
    localStorage.setItem(activationLessonCompletedKey(studentId), 'true');
  } catch {
    // The normal result save still runs if browser storage is unavailable.
  }
  window.dispatchEvent(
    new CustomEvent(ACTIVATION_LESSON_COMPLETED_EVENT, {
      detail: { studentId },
    }),
  );
};

export const useActivationLessonCompletionListener = (
  onCompleted: (studentId: string) => void,
): void => {
  useEffect(() => {
    const handleCompletion = (event: Event) => {
      const studentId = (event as CustomEvent).detail?.studentId;
      if (typeof studentId === 'string') onCompleted(studentId);
    };
    window.addEventListener(
      ACTIVATION_LESSON_COMPLETED_EVENT,
      handleCompletion,
    );
    return () =>
      window.removeEventListener(
        ACTIVATION_LESSON_COMPLETED_EVENT,
        handleCompletion,
      );
  }, [onCompleted]);
};

export const useHomeworkActivationLessonCompletion = <
  T extends { showActivationLessonBanner: boolean },
>(
  studentId: string | undefined,
  classId: string | undefined,
  snapshots: Map<string, T>,
  setBanner: (visible: boolean) => void,
): void => {
  useEffect(() => {
    const handleCompletion = (event: Event) => {
      const completedStudentId = (event as CustomEvent).detail?.studentId;
      if (!studentId || completedStudentId !== studentId) return;
      setBanner(false);
      const key = `${studentId}:${classId}`;
      const snapshot = snapshots.get(key);
      if (snapshot) {
        snapshots.set(key, { ...snapshot, showActivationLessonBanner: false });
      }
    };
    window.addEventListener(
      ACTIVATION_LESSON_COMPLETED_EVENT,
      handleCompletion,
    );
    return () =>
      window.removeEventListener(
        ACTIVATION_LESSON_COMPLETED_EVENT,
        handleCompletion,
      );
  }, [classId, setBanner, snapshots, studentId]);
};

export const hasPlayedLessonThisSession = (studentId: string): boolean => {
  try {
    const raw = sessionStorage.getItem(STUDENT_RESULT);
    return raw ? JSON.parse(raw)?.[studentId] === true : false;
  } catch (error) {
    logger.error('Failed to parse studentResult from sessionStorage', error);
    return false;
  }
};
