import { useState, useRef } from 'react';
import { Keyboard } from '@capacitor/keyboard';
import { t } from 'i18next';
import { ServiceConfig } from '../services/ServiceConfig';
import { JoinClassInviteLookupResult } from '../services/api/ServiceApi';
import { TableTypes } from '../common/constants';
import logger from '../utility/logger';
import { Util } from '../utility/util';
import { schoolUtil } from '../utility/schoolUtil';
import { applyStudentSchoolLanguage } from '../utility/studentSchoolLanguage';

export const useProfileClassCode = () => {
  const api = ServiceConfig.getI().apiHandler;
  const [classCode, setClassCode] = useState('');
  const [classCodeResult, setClassCodeResult] = useState<
    JoinClassInviteLookupResult | undefined
  >();
  const [classCodeError, setClassCodeError] = useState('');
  const [invalidClassCode, setInvalidClassCode] = useState('');
  const [classCodeLoading, setClassCodeLoading] = useState(false);
  const classCodeRequestRef = useRef(0);

  const blurClassCodeInput = () => {
    document.getElementById('click_on_profile_details_class_code')?.blur();
  };

  const lookupClassCode = async (value: string) => {
    if (value.length !== 6) {
      setClassCodeResult(undefined);
      setClassCodeError('');
      setClassCodeLoading(false);
      return;
    }

    const requestId = ++classCodeRequestRef.current;
    setClassCodeLoading(true);
    setClassCodeResult(undefined);
    setClassCodeError('');
    try {
      const result = await api.getDataByInviteCodeNew(Number(value));
      if (requestId !== classCodeRequestRef.current) return;
      if (!result || !result.inviteData) {
        setInvalidClassCode(value);
        setClassCode('');
        setClassCodeError(String(t('is invalid. Check & try again!')));
        blurClassCodeInput();
        return;
      }
      setInvalidClassCode('');
      setClassCodeResult(result);
    } catch (error) {
      if (requestId !== classCodeRequestRef.current) return;
      logger.error('Error validating profile class code:', error);
      setInvalidClassCode(value);
      setClassCode('');
      setClassCodeError(String(t('is invalid. Check & try again!')));
      blurClassCodeInput();
    } finally {
      if (requestId === classCodeRequestRef.current) setClassCodeLoading(false);
    }
  };

  const handleClassCodeChange = (value: string) => {
    if (!/^\d*$/.test(value)) return;
    const nextValue = value.slice(0, 6);
    setClassCode(nextValue);
    setClassCodeResult(undefined);
    setClassCodeError('');
    setInvalidClassCode('');
    if (nextValue.length === 6) {
      void Keyboard.hide().catch(() => undefined);
      void lookupClassCode(nextValue);
    }
  };

  const linkStudentToClass = async (
    result: JoinClassInviteLookupResult,
    student: TableTypes<'user'>,
  ) => {
    const inviteCode = Number(classCode);
    await api.linkStudent(inviteCode, student.id);
    const { inviteData, classData, schoolData } = result;
    if (!classData || !schoolData) {
      throw new Error('Class data could not be fetched.');
    }
    Util.subscribeToClassTopic(inviteData['class_id'], inviteData['school_id']);
    await api.storeJoinClassLookupDataLocally(classData, schoolData);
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
  };

  return {
    classCode,
    classCodeError,
    classCodeLoading,
    classCodeResult,
    handleClassCodeChange,
    invalidClassCode,
    linkStudentToClass,
  };
};
