import { t } from 'i18next';
import { useEffect, useRef, useState } from 'react';
import type { TableTypes } from '../common/constants';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from '../utility/util';
import type { InputWithIconsValue } from '../components/common/InputWithIcons';
import {
  applyStudentSchoolLanguage,
  getStudentLanguagePreference,
} from '../utility/studentSchoolLanguage';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { useLocation } from 'react-router';
import { useOnlineOfflineErrorMessageHandler } from '../common/onlineOfflineErrorMessageHandler';
import { schoolUtil } from '../utility/schoolUtil';
import InputWithIcons from '../components/common/InputWithIcons';
import Loading from '../components/Loading';
import logger from '../utility/logger';
import { JoinClassInviteLookupResult } from '../services/api/ServiceApi';
import {
  CLASS_JOINED_EVENT,
  EVENTS,
  STUDENT_RESULT,
} from '../common/constants';
import {
  CLASS_ENROLLMENT_ANALYTICS_REASON,
  CLASS_ENROLLMENT_ANALYTICS_SOURCE,
} from '../common/constants/rewardsPathway';

export const useJoinClass = ({
  onClassJoin,
  prompt = false,
  notificationPrompt = false,
}: {
  onClassJoin: () => void;
  prompt?: boolean;
  notificationPrompt?: boolean;
}) => {
  const [loading, setLoading] = useState(false);
  const [joiningClass, setJoiningClass] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const lookupSequence = useRef(0);
  const [codeResult, setCodeResult] = useState<
    JoinClassInviteLookupResult | undefined
  >();
  const [error, setError] = useState('');
  const { online, presentToast } = useOnlineOfflineErrorMessageHandler();
  const [fullName, setFullName] = useState('');
  const [currStudent] = useState<TableTypes<'user'> | undefined>(
    Util.getCurrentStudent(),
  );
  const setFullNameFromInput = (value: InputWithIconsValue): void => {
    setFullName(typeof value === 'string' ? value : '');
  };
  const currentStudentName = currStudent?.name?.trim?.() ?? '';
  const hasExistingStudentName = currentStudentName.length > 0;

  const api = ServiceConfig.getI().apiHandler;
  const containerRef = useRef<HTMLDivElement>(null);
  const logJoinDebug = (
    message: string,
    functionName: string,
    context?: Record<string, string | number | boolean | undefined>,
  ) => {
    logger.warn(message, {
      file_name: 'JoinClass.tsx',
      function_name: functionName,
      ...(context ?? {}),
    });
  };
  const getTranslatedText = (key: string) => {
    const translatedText = t(key);
    return typeof translatedText === 'string' ? translatedText : key;
  };
  const getInvalidCodeText = () => {
    return getTranslatedText('Invalid Code. Please check & try again!');
  };
  const logEnrollmentEvent = (
    event: EVENTS,
    params: Record<string, unknown> = {},
  ) => {
    if (!prompt) return;
    void Util.logEvent(event, {
      ...params,
      student_id: currStudent?.id ?? 'null',
      source: CLASS_ENROLLMENT_ANALYTICS_SOURCE.POST_LESSON_GOALS,
    });
  };

  const getClassData = async (codeToVerify: string) => {
    const request = ++lookupSequence.current;
    setCodeResult(undefined);
    setError('');
    if (!online) {
      presentToast({
        message: t(`Device is offline. Cannot join a class`),
        color: 'danger',
        duration: 3000,
        position: 'bottom',
        buttons: [
          {
            text: 'Dismiss',
            role: 'cancel',
          },
        ],
      });
      return;
    } else {
      logEnrollmentEvent(EVENTS.CLASS_ENROLLMENT_CODE_LOOKUP_STARTED, {
        code_length: codeToVerify.length,
      });
      setLoading(true);
      try {
        logJoinDebug('Join class lookup started', 'getClassData', {
          inviteCode: codeToVerify,
          currentStudentId: currStudent?.id,
          currentStudentNamePresent: !!currStudent?.name,
          syncInProgress: api.isSyncInProgress(),
        });
        const result = await api.getDataByInviteCodeNew(
          parseInt(codeToVerify, 10),
        );
        logJoinDebug('Join class lookup succeeded', 'getClassData', {
          inviteCode: codeToVerify,
          classId: result?.inviteData?.['class_id'],
          schoolId: result?.inviteData?.['school_id'],
          className: result?.inviteData?.['class_name'],
          schoolName: result?.inviteData?.['school_name'],
        });
        if (request === lookupSequence.current) {
          setCodeResult(result);
          logEnrollmentEvent(EVENTS.CLASS_ENROLLMENT_CODE_LOOKUP_SUCCEEDED, {
            class_id: result?.inviteData?.['class_id'],
            school_id: result?.inviteData?.['school_id'],
          });
        }
      } catch (error) {
        if (error instanceof Object) {
          const rawMessage =
            error instanceof Error ? error.message : String(error);
          logJoinDebug('Join class lookup failed', 'getClassData', {
            inviteCode: codeToVerify,
            currentStudentId: currStudent?.id,
            syncInProgress: api.isSyncInProgress(),
            rawMessage,
          });
          logger.error('Error fetching class data:', error);
          let eMsg: string =
            rawMessage === 'Invalid inviteCode'
              ? getInvalidCodeText()
              : getTranslatedText('Something went wrong. Please try again.');
          if (request === lookupSequence.current) setError(eMsg);
          logEnrollmentEvent(EVENTS.CLASS_ENROLLMENT_CODE_LOOKUP_FAILED, {
            reason:
              rawMessage === 'Invalid inviteCode'
                ? CLASS_ENROLLMENT_ANALYTICS_REASON.INVALID_CODE
                : CLASS_ENROLLMENT_ANALYTICS_REASON.LOOKUP_ERROR,
          });
        }
      }
      if (request === lookupSequence.current) setLoading(false);
    }
  };

  const waitForJoinSyncToSettle = async () => {
    const pollIntervalMs = 100;
    const settleDurationMs = 400;
    const timeoutMs = 180000;
    const startedAt = Date.now();
    let syncIdleSince: number | null = null;
    let sawSyncingState = false;
    let sawIdleState = false;

    logJoinDebug('Waiting for join sync to settle', 'waitForJoinSyncToSettle', {
      timeoutMs,
      pollIntervalMs,
      settleDurationMs,
      initialSyncInProgress: api.isSyncInProgress(),
    });

    while (Date.now() - startedAt < timeoutMs) {
      const syncing = api.isSyncInProgress();

      if (syncing) {
        if (!sawSyncingState) {
          sawSyncingState = true;
          logJoinDebug(
            'Join sync wait observed sync in progress',
            'waitForJoinSyncToSettle',
            {
              elapsedMs: Date.now() - startedAt,
            },
          );
        }
        syncIdleSince = null;
      } else if (syncIdleSince === null) {
        syncIdleSince = Date.now();
        if (!sawIdleState) {
          sawIdleState = true;
          logJoinDebug(
            'Join sync wait observed idle state',
            'waitForJoinSyncToSettle',
            {
              elapsedMs: Date.now() - startedAt,
            },
          );
        }
      } else if (Date.now() - syncIdleSince >= settleDurationMs) {
        logJoinDebug(
          'Join sync settled successfully',
          'waitForJoinSyncToSettle',
          {
            elapsedMs: Date.now() - startedAt,
            sawSyncingState,
            sawIdleState,
          },
        );
        return;
      }

      await new Promise((resolve) =>
        window.setTimeout(resolve, pollIntervalMs),
      );
    }

    logger.warn(
      'Join class timed out while waiting for sync to settle. Continuing anyway.',
    );
    logJoinDebug('Join sync wait timed out', 'waitForJoinSyncToSettle', {
      elapsedMs: Date.now() - startedAt,
      sawSyncingState,
      sawIdleState,
      finalSyncInProgress: api.isSyncInProgress(),
    });
  };

  const onJoin = async () => {
    if (loading || joiningClass) return;
    if (!isFormValid) {
      logEnrollmentEvent(EVENTS.CLASS_ENROLLMENT_SUBMIT_FAILED, {
        reason: error
          ? CLASS_ENROLLMENT_ANALYTICS_REASON.INVALID_CODE
          : CLASS_ENROLLMENT_ANALYTICS_REASON.REQUIRED_FIELDS_MISSING,
      });
      return;
    }
    logEnrollmentEvent(EVENTS.CLASS_ENROLLMENT_SUBMIT_STARTED, {
      code_length: inviteCode.length,
    });
    setJoiningClass(true);

    try {
      const student = Util.getCurrentStudent();
      logJoinDebug('Join class flow started', 'onJoin', {
        inviteCode,
        studentId: student?.id,
        studentNamePresent: !!student?.name,
        currentStudentNamePresent: !!currStudent?.name,
        codeLookupReady: !!codeResult,
        syncInProgress: api.isSyncInProgress(),
      });

      if (!student || inviteCode.length !== 6) {
        throw new Error('Student or invite code is missing.');
      }
      if (!student.name?.trim()) {
        logJoinDebug('Updating blank student profile before join', 'onJoin', {
          studentId: student.id,
          fullName,
        });
        await api.updateStudent(
          student,
          fullName,
          student.age!,
          student.gender!,
          student.avatar!,
          student.image!,
          student.curriculum_id!,
          student.grade_id!,
          getStudentLanguagePreference(student)!,
        );
        logJoinDebug('Student profile update completed before join', 'onJoin', {
          studentId: student.id,
        });
      }
      const parsedInviteCode = parseInt(inviteCode, 10);
      logJoinDebug('Calling linkStudent RPC', 'onJoin', {
        inviteCode: parsedInviteCode,
        studentId: student.id,
      });
      const linkStudentResponse = await api.linkStudent(
        parsedInviteCode,
        student.id,
      );
      logJoinDebug('linkStudent RPC completed', 'onJoin', {
        inviteCode: parsedInviteCode,
        studentId: student.id,
        responseCount: Array.isArray(linkStudentResponse)
          ? linkStudentResponse.length
          : undefined,
        responseType: Array.isArray(linkStudentResponse)
          ? 'array'
          : typeof linkStudentResponse,
      });
      await waitForJoinSyncToSettle();
      const RESET_ON_JOIN_KEY = `reset_on_join_${student.id}`;
      localStorage.setItem(RESET_ON_JOIN_KEY, 'true');
      if (!!codeResult) {
        const { inviteData, classData, schoolData } = codeResult;
        logJoinDebug('Preparing local post-join updates', 'onJoin', {
          inviteCode: parsedInviteCode,
          studentId: student.id,
          classId: inviteData['class_id'],
          schoolId: inviteData['school_id'],
        });
        Util.subscribeToClassTopic(
          inviteData['class_id'],
          inviteData['school_id'],
        );
        if (!classData || !schoolData) {
          logger.error('Class data not found.');
          throw new Error('Class data could not be fetched.');
        }
        await api.storeJoinClassLookupDataLocally(classData, schoolData);
        logJoinDebug('Stored join lookup data locally', 'onJoin', {
          classId: classData.id,
          schoolId: schoolData.id,
        });
        await schoolUtil.setCurrentSchool(schoolData);
        await schoolUtil.setCurrentClass(classData);
        await applyStudentSchoolLanguage(
          api,
          Util.getCurrentStudent() ?? student,
          schoolData,
          Util.setCurrentStudent,
        );
        await api.updateSchoolLastModified(inviteData['school_id']);
        await api.updateClassLastModified(inviteData['class_id']);
        await api.updateUserLastModified(student.id);
        logJoinDebug('Completed post-join updates', 'onJoin', {
          classId: classData.id,
          schoolId: schoolData.id,
          studentId: student.id,
        });
      }
      onClassJoin();
      logEnrollmentEvent(EVENTS.CLASS_ENROLLMENT_SUBMIT_SUCCEEDED, {
        class_id: codeResult?.inviteData?.['class_id'],
        school_id: codeResult?.inviteData?.['school_id'],
      });
      logJoinDebug('Join class flow completed successfully', 'onJoin', {
        inviteCode: parsedInviteCode,
        studentId: student.id,
      });

      try {
        const studentResultStr = sessionStorage.getItem(STUDENT_RESULT);
        const studentResultObj = studentResultStr
          ? JSON.parse(studentResultStr)
          : {};
        studentResultObj[student.id] = false;
        sessionStorage.setItem(
          STUDENT_RESULT,
          JSON.stringify(studentResultObj),
        );
      } catch (e) {
        logger.error('Failed to reset studentResult in sessionStorage', e);
      }

      const event = new CustomEvent(CLASS_JOINED_EVENT, { detail: 'Joined' });
      window.dispatchEvent(event);
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : String(error);
      logJoinDebug('Join class flow failed', 'onJoin', {
        inviteCode,
        currentStudentId: Util.getCurrentStudent()?.id,
        codeLookupReady: !!codeResult,
        syncInProgress: api.isSyncInProgress(),
        rawMessage,
      });
      logger.error('Join class failed:', error);
      logEnrollmentEvent(EVENTS.CLASS_ENROLLMENT_SUBMIT_FAILED, {
        reason: CLASS_ENROLLMENT_ANALYTICS_REASON.ENROLLMENT_ERROR,
      });
      if (error instanceof Object)
        setError(getTranslatedText('Something went wrong. Please try again.'));
    } finally {
      setJoiningClass(false);
    }
  };
  const location = useLocation();

  useEffect(() => {
    setFullName(currStudent?.name || '');

    const urlParams = new URLSearchParams(location.search);
    const classCode = urlParams.get('classCode');

    if (classCode && /^\d{1,6}$/.test(classCode)) {
      setInviteCode(classCode);
    }
  }, []);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      const isEnrollmentPrompt = prompt || notificationPrompt;
      void Keyboard.setScroll({ isDisabled: !isEnrollmentPrompt });

      const handleKeyboardHide = () => {
        if (isEnrollmentPrompt) return;
        window.scrollTo({
          top: 0,
          behavior: 'smooth',
        });
      };

      let hideSub: PluginListenerHandle;

      // Use an async IIFE to await the subscriptions
      (async () => {
        hideSub = await Keyboard.addListener(
          'keyboardWillHide',
          handleKeyboardHide,
        );
      })();

      return () => {
        hideSub?.remove();
        if (isEnrollmentPrompt) {
          void Keyboard.setScroll({ isDisabled: true });
        }
      };
    }
  }, [notificationPrompt, prompt]);

  useEffect(() => {
    if (inviteCode?.length === 6) void getClassData(inviteCode);
    else {
      lookupSequence.current += 1;
      setCodeResult(undefined);
      setError('');
      setLoading(false);
    }
  }, [inviteCode]);

  const isFormValid =
    !!codeResult &&
    !error &&
    (fullName.trim().length >= 3 ||
      (hasExistingStudentName && fullName === currentStudentName)) &&
    inviteCode?.length === 6;
  return {
    InputWithIcons,
    Loading,
    codeResult,
    containerRef,
    currentStudentName,
    error,
    fullName,
    hasExistingStudentName,
    inviteCode,
    isFormValid,
    joiningClass,
    loading,
    onJoin,
    setFullName: setFullNameFromInput,
    setInviteCode,
    t,
  };
};
