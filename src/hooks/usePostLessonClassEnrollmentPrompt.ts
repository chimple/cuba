import { useEffect, useRef, useState } from 'react';
import { useFeatureValue } from '@growthbook/growthbook-react';
import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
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

const getEnrollmentLayout = (
  expandedHeight = window.innerHeight,
  keyboardOverride?: boolean,
) => {
  const viewportWidth = Math.max(window.innerWidth, 1);
  const visualViewport = window.visualViewport;
  const viewportHeight = Math.max(
    Math.min(window.innerHeight, visualViewport?.height ?? window.innerHeight),
    1,
  );
  const keyboardOpen =
    keyboardOverride ?? expandedHeight - viewportHeight > 100;
  const layoutHeight = keyboardOpen ? expandedHeight : viewportHeight;
  const viewportScale = Math.min(viewportWidth / 800, layoutHeight / 360);
  const scale =
    viewportScale <= 1
      ? viewportScale
      : Math.min(
          (viewportWidth - VIEWPORT_MARGIN) / 800,
          (layoutHeight - VIEWPORT_MARGIN) / 360,
        );

  // Keep the close button near the viewport top while the form stays centered.
  const closeTop = keyboardOpen ? 16 : 16 - (viewportHeight / scale - 360) / 2;
  return {
    scale,
    closeTop,
    keyboardOpen,
    viewportHeight,
    viewportTop: visualViewport?.offsetTop ?? 0,
  };
};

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
  const [enrollmentLayout, setEnrollmentLayout] = useState(getEnrollmentLayout);
  const expandedHeightRef = useRef(window.innerHeight);
  const viewportWidthRef = useRef(window.innerWidth);
  const nativeKeyboardRef = useRef<boolean | null>(null);
  const dispatch = useAppDispatch();
  const promptState = useAppSelector((state) => state.classEnrollmentPrompt);
  const classEnrollmentPromptConfig =
    useFeatureValue<ClassEnrollmentPromptConfig>(
      POST_LESSON_CLASS_ENROLLMENT_PROMPT,
      DEFAULT_CLASS_ENROLLMENT_PROMPT_CONFIG,
    );
  const continuingRef = useRef(false);

  useEffect(() => {
    const updateLayout = () => {
      // Reset the keyboard baseline after rotation so the normal layout returns.
      if (Math.abs(window.innerWidth - viewportWidthRef.current) > 40) {
        viewportWidthRef.current = window.innerWidth;
        expandedHeightRef.current = window.innerHeight;
        nativeKeyboardRef.current = null;
      }
      const visibleHeight = Math.min(
        window.innerHeight,
        window.visualViewport?.height ?? window.innerHeight,
      );
      const keyboardOpen =
        nativeKeyboardRef.current ??
        expandedHeightRef.current - visibleHeight > 100;
      if (!keyboardOpen) {
        expandedHeightRef.current = Math.max(
          expandedHeightRef.current,
          visibleHeight,
        );
      }
      setEnrollmentLayout(
        getEnrollmentLayout(expandedHeightRef.current, keyboardOpen),
      );
    };
    window.addEventListener('resize', updateLayout);
    window.visualViewport?.addEventListener('resize', updateLayout);
    window.visualViewport?.addEventListener('scroll', updateLayout);
    const showListener = Capacitor.isNativePlatform()
      ? Keyboard.addListener('keyboardWillShow', () => {
          nativeKeyboardRef.current = true;
          updateLayout();
        })
      : undefined;
    const hideListener = Capacitor.isNativePlatform()
      ? Keyboard.addListener('keyboardWillHide', () => {
          nativeKeyboardRef.current = false;
          updateLayout();
        })
      : undefined;
    return () => {
      window.removeEventListener('resize', updateLayout);
      window.visualViewport?.removeEventListener('resize', updateLayout);
      window.visualViewport?.removeEventListener('scroll', updateLayout);
      void Promise.resolve(showListener).then((listener) => listener?.remove());
      void Promise.resolve(hideListener).then((listener) => listener?.remove());
    };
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
    enrollmentLayout,
    finishEnrollmentPrompt,
    handleGoalsContinue,
    showEnrollmentPrompt,
  };
};
