import { useEffect, useRef, useState } from 'react';
import { useFeatureValue } from '@growthbook/growthbook-react';
import { EVENTS } from '../common/constants';
import {
  CLASS_ENROLLMENT_ANALYTICS_REASON,
  CLASS_ENROLLMENT_ANALYTICS_SOURCE,
  POST_LESSON_CLASS_ENROLLMENT_PROMPT,
} from '../common/constants/rewardsPathway';
import {
  canShowClassEnrollmentPrompt,
  classEnrollmentPromptShown,
  DEFAULT_CLASS_ENROLLMENT_PROMPT_CONFIG,
  type ClassEnrollmentPromptConfig,
} from '../redux/slices/classEnrollmentPrompt/classEnrollmentPromptSlice';
import { useAppDispatch, useAppSelector } from '../redux/hooks';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from '../utility/util';

const VIEWPORT_MARGIN = 16;

const getEnrollmentScale = () =>
  Math.min(
    Math.max(window.innerWidth - VIEWPORT_MARGIN, 1) / 800,
    Math.max(window.innerHeight - VIEWPORT_MARGIN, 1) / 360,
  );

type UsePostLessonClassEnrollmentPromptOptions = {
  isRespectLidoLaunch: boolean;
  scoreCardProgressState: {
    isAborted: boolean;
    isFullPathwayTerminated: boolean;
  };
  push: (completedLesson?: boolean) => void;
  setIsLoading: (isLoading: boolean) => void;
  setShowDialogBox: (show: boolean) => void;
};

export const usePostLessonClassEnrollmentPrompt = ({
  isRespectLidoLaunch,
  scoreCardProgressState,
  push,
  setIsLoading,
  setShowDialogBox,
}: UsePostLessonClassEnrollmentPromptOptions) => {
  const [showEnrollmentPrompt, setShowEnrollmentPrompt] = useState(false);
  const [enrollmentScale, setEnrollmentScale] = useState(getEnrollmentScale);
  const dispatch = useAppDispatch();
  const promptState = useAppSelector((state) => state.classEnrollmentPrompt);
  const classEnrollmentPromptConfig =
    useFeatureValue<ClassEnrollmentPromptConfig>(
      POST_LESSON_CLASS_ENROLLMENT_PROMPT,
      DEFAULT_CLASS_ENROLLMENT_PROMPT_CONFIG,
    );
  const continuingRef = useRef(false);

  useEffect(() => {
    const updateScale = () => setEnrollmentScale(getEnrollmentScale());
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const continueAfterLesson = () => {
    setShowEnrollmentPrompt(false);
    setIsLoading(true);
    push(
      !scoreCardProgressState.isAborted &&
        !scoreCardProgressState.isFullPathwayTerminated,
    );
  };

  const finishEnrollmentPrompt = (action: 'dismissed' | 'joined') => {
    if (action === 'dismissed') {
      void Util.logEvent(EVENTS.CLASS_ENROLLMENT_PROMPT_DISMISSED, {
        student_id: Util.getCurrentStudent()?.id ?? 'null',
        source: CLASS_ENROLLMENT_ANALYTICS_SOURCE.POST_LESSON_GOALS,
      });
    }
    continueAfterLesson();
  };

  const handleGoalsContinue = async () => {
    if (continuingRef.current) return;
    continuingRef.current = true;
    const studentId = Util.getCurrentStudent()?.id;
    const canShowPrompt = canShowClassEnrollmentPrompt(
      promptState,
      studentId ?? '',
      new Date(),
      undefined,
      classEnrollmentPromptConfig,
    );

    if (
      !studentId ||
      isRespectLidoLaunch ||
      scoreCardProgressState.isAborted ||
      !classEnrollmentPromptConfig.enabled ||
      !canShowPrompt
    ) {
      if (studentId) {
        void Util.logEvent(EVENTS.CLASS_ENROLLMENT_PROMPT_BLOCKED, {
          student_id: studentId,
          reason: !classEnrollmentPromptConfig.enabled
            ? CLASS_ENROLLMENT_ANALYTICS_REASON.FEATURE_DISABLED
            : canShowPrompt
              ? CLASS_ENROLLMENT_ANALYTICS_REASON.NOT_ELIGIBLE
              : CLASS_ENROLLMENT_ANALYTICS_REASON.DISPLAY_LIMIT_OR_FREQUENCY_LIMIT,
          source: CLASS_ENROLLMENT_ANALYTICS_SOURCE.POST_LESSON_GOALS,
        });
      }
      continueAfterLesson();
      return;
    }

    void Util.logEvent(EVENTS.CLASS_ENROLLMENT_ELIGIBILITY_CHECKED, {
      student_id: studentId,
      eligible: 'true',
      source: CLASS_ENROLLMENT_ANALYTICS_SOURCE.POST_LESSON_GOALS,
    });
    setIsLoading(true);

    try {
      const linkedData =
        await ServiceConfig.getI().apiHandler.getStudentClassesAndSchools(
          studentId,
        );
      if (linkedData.classes.length) {
        void Util.logEvent(EVENTS.CLASS_ENROLLMENT_ELIGIBILITY_CHECKED, {
          student_id: studentId,
          eligible: 'false',
          reason:
            CLASS_ENROLLMENT_ANALYTICS_REASON.ALREADY_ASSOCIATED_WITH_SCHOOL,
          source: CLASS_ENROLLMENT_ANALYTICS_SOURCE.POST_LESSON_GOALS,
        });
        continueAfterLesson();
        return;
      }

      dispatch(classEnrollmentPromptShown(studentId));
      void Util.logEvent(EVENTS.CLASS_ENROLLMENT_PROMPT_SHOWN, {
        student_id: studentId,
        source: CLASS_ENROLLMENT_ANALYTICS_SOURCE.POST_LESSON_GOALS,
      });
      setShowDialogBox(false);
      setShowEnrollmentPrompt(true);
      setIsLoading(false);
    } catch {
      continueAfterLesson();
    }
  };

  return {
    enrollmentScale,
    finishEnrollmentPrompt,
    handleGoalsContinue,
    showEnrollmentPrompt,
  };
};
