import { t } from 'i18next';
import { FC, useEffect, useRef, useState } from 'react';
import { ServiceConfig } from '../services/ServiceConfig';
import { Util } from '../utility/util';
import type { InputWithIconsValue } from '../components/common/InputWithIcons';
import {
  applyStudentSchoolLanguage,
  getStudentLanguagePreference,
} from '../utility/studentSchoolLanguage';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { useHistory, useLocation } from 'react-router';
import { useOnlineOfflineErrorMessageHandler } from '../common/onlineOfflineErrorMessageHandler';
import { schoolUtil } from '../utility/schoolUtil';
import InputWithIcons from '../components/common/InputWithIcons';
import Loading from '../components/Loading';
import logger from '../utility/logger';
import { JoinClassInviteLookupResult } from '../services/api/ServiceApi';
import { CLASS_JOINED_EVENT, STUDENT_RESULT } from '../common/constants';
const urlClassCode: { inviteCode?: string } = {};

export const useJoinClass = ({ onClassJoin }: { onClassJoin: () => void }) => {
  const [loading, setLoading] = useState(false);
  const [joiningClass, setJoiningClass] = useState(false);
  const [showDialogBox, setShowDialogBox] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [codeResult, setCodeResult] = useState<
    JoinClassInviteLookupResult | undefined
  >();
  const [error, setError] = useState('');
  const [schoolName, setSchoolName] = useState<string>();
  const scrollToRef = useRef<null | HTMLDivElement>(null);
  const history = useHistory();
  const { online, presentToast } = useOnlineOfflineErrorMessageHandler();
  const [fullName, setFullName] = useState('');
  const [currStudent] = useState<ReturnType<typeof Util.getCurrentStudent>>(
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

  const isNextButtonEnabled = () => {
    let tempInviteCode = urlClassCode.inviteCode
      ? urlClassCode.inviteCode
      : inviteCode;
    return !!tempInviteCode && tempInviteCode.toString().length === 6;
  };

  const getClassData = async () => {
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
      if (!!error) setError('');
      // if (!isNextButtonEnabled()) return;
      setLoading(true);
      try {
        const codeToVerify = urlClassCode.inviteCode || inviteCode;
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
        setCodeResult(result);
        setShowDialogBox(true);
      } catch (error) {
        if (error instanceof Object) {
          const rawMessage =
            error instanceof Error ? error.message : String(error);
          logJoinDebug('Join class lookup failed', 'getClassData', {
            inviteCode: urlClassCode.inviteCode || inviteCode,
            currentStudentId: currStudent?.id,
            syncInProgress: api.isSyncInProgress(),
            rawMessage,
          });
          logger.error('Error fetching class data:', error);
          let eMsg: string =
            rawMessage === 'Invalid inviteCode'
              ? getTranslatedText('Invalid Code. Please check & try again!')
              : getTranslatedText('Something went wrong. Please try again.');
          setError(eMsg);
        }
      }
      setLoading(false);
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
    // setShowDialogBox(false);
    if (loading || joiningClass) return;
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
      if (student.name == null || student.name === '') {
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
      // history.replace("/");
      // window.location.reload();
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
    const joinClassParam = urlParams.get('join-class');
    const classCode = urlParams.get('classCode');

    if (classCode && /^\d{1,6}$/.test(classCode)) {
      setInviteCode(classCode);
      urlClassCode.inviteCode = classCode;
      if (classCode.length === 6) {
        getClassData();
      }
    }
  }, []);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      Keyboard.setScroll({ isDisabled: true });

      const handleKeyboardHide = () => {
        window.scrollTo({
          top: 0,
          behavior: 'smooth',
        });
      };

      let showSub: PluginListenerHandle;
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
      };
    }
  }, []);

  useEffect(() => {
    if (inviteCode && inviteCode.length === 6) {
      getClassData();
    }
  }, [inviteCode]);

  const isFormValid =
    !!codeResult &&
    !error &&
    (fullName.trim().length >= 3 || fullName === currentStudentName) &&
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
