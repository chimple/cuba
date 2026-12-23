import { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { TableTypes } from '../common/constants';
import { getHomeActivationEligibility } from './getHomeActivationEligibility';
import { prepareActivationLesson } from '../utility/activationLessonPreparation';
import type { ApiHandler } from '../services/api/ApiHandler';

export const useActivationLesson = (
  initialStudentId: string | null,
  cachedActivationEligibility: boolean | undefined,
  api: ApiHandler,
) => {
  const [activationStudentId, setActivationStudentId] = useState<string | null>(
    cachedActivationEligibility === undefined ||
      (Capacitor.isNativePlatform() && cachedActivationEligibility === true)
      ? null
      : initialStudentId,
  );
  const [showActivationLessonBanner, setShowActivationLessonBanner] =
    useState<boolean>(
      Capacitor.isNativePlatform()
        ? false
        : (cachedActivationEligibility ?? false),
    );
  const [activationLesson, setActivationLesson] = useState<
    TableTypes<'lesson'> | undefined
  >();
  const activationPreparationRequestRef = useRef(0);

  const resolveActivationEligibility = async (student: TableTypes<'user'>) => {
    const requestId = ++activationPreparationRequestRef.current;
    const eligible = await getHomeActivationEligibility(student.id, api);
    if (!eligible) {
      setActivationLesson(undefined);
      setShowActivationLessonBanner(false);
      setActivationStudentId(student.id);
      return;
    }
    if (!Capacitor.isNativePlatform()) {
      setActivationLesson(undefined);
      setShowActivationLessonBanner(true);
      setActivationStudentId(student.id);
      return;
    }
    const preparedLesson = await prepareActivationLesson(student.id);
    if (requestId !== activationPreparationRequestRef.current) return;
    setActivationLesson(preparedLesson);
    setShowActivationLessonBanner(Boolean(preparedLesson));
    setActivationStudentId(student.id);
  };

  return {
    activationLesson,
    activationStudentId,
    resolveActivationEligibility,
    setShowActivationLessonBanner,
    showActivationLessonBanner,
  };
};
