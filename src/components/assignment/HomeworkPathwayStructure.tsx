import './HomeworkPathwayStructure.css';
import '../PathwayNodeTransition.css';
import '../learningPathway/PathwayStructure.css';
import React, { useEffect, useState } from 'react';

import PathwayModal from '../learningPathway/PathwayModal';
import SkeltonLoading, {
  HOMEWORK_PATHWAY_SKELETON_HEADER,
} from '../SkeltonLoading';
import { Util } from '../../utility/util';
import {
  getPathwayReturnScene,
  savePathwayReturnScene,
  showOptimisticPathwayCompletion,
} from '../pathwayReturnScene';
import { usePathwayReturnHandoff } from '../usePathwayReturnHandoff';
import { usePathwaySceneOverlay } from '../usePathwaySceneOverlay';
import { getHomeworkPathVisualSignature } from './homeworkPathwayCacheStore';
import { getCachedHomeworkCourseState } from './homeworkPathwayLocalCache';

import { HomeworkPathwayStructureProps } from './homeworkPathwayStructureTypes';
import { useHomeworkPathwayStructureController } from './useHomeworkPathwayStructureController';
import { HomeworkPathwayExtras } from './HomeworkPathwayExtras';

const HomeworkPathwayStructure: React.FC<HomeworkPathwayStructureProps> = (
  props,
) => {
  const controller = useHomeworkPathwayStructureController(props);
  const {
    containerRef,
    inactiveText,
    isModalOpen,
    modalText,
    rewardText,
    setModalOpen,
    shouldAnimate,
  } = controller;
  const [readySvg, setReadySvg] = useState<SVGSVGElement | null>(null);
  const previousPathRefreshKeyRef = React.useRef(props.pathRefreshKey ?? 0);
  React.useLayoutEffect(() => {
    const nextRefreshKey = props.pathRefreshKey ?? 0;
    if (previousPathRefreshKeyRef.current === nextRefreshKey) return;
    previousPathRefreshKeyRef.current = nextRefreshKey;
    setReadySvg(null);
  }, [props.pathRefreshKey]);
  const studentId = Util.getCurrentStudent()?.id;
  const returnSceneRefData = React.useRef<{
    studentId: string;
    scene?: SVGSVGElement;
  } | null>(null);
  const leftReturnCourseRef = React.useRef(false);
  if (!studentId) {
    returnSceneRefData.current = null;
    leftReturnCourseRef.current = false;
  } else if (
    props.isLessonReturn &&
    returnSceneRefData.current?.studentId !== studentId
  ) {
    leftReturnCourseRef.current = false;
    returnSceneRefData.current = {
      studentId,
      scene: getPathwayReturnScene('homework', studentId),
    };
  }
  const returnScene = returnSceneRefData.current?.scene;
  const returnSceneCourseId =
    returnScene?.getAttribute('data-homework-course-id') ?? null;
  if (
    props.selectedSubject &&
    returnSceneCourseId &&
    String(props.selectedSubject) !== returnSceneCourseId
  ) {
    leftReturnCourseRef.current = true;
  }
  const selectedCourseId =
    props.selectedSubject && String(props.selectedSubject);
  const currentClassId = Util.getCurrentClass()?.id;
  const selectedCourseState =
    studentId && selectedCourseId && currentClassId
      ? getCachedHomeworkCourseState(
          studentId,
          currentClassId,
          selectedCourseId,
        )
      : undefined;
  const savedCourseScene =
    studentId && selectedCourseId
      ? getPathwayReturnScene('homework', studentId, selectedCourseId)
      : undefined;
  const selectedCourseScene =
    selectedCourseState?.isCurrent &&
    selectedCourseState.path &&
    savedCourseScene?.getAttribute('data-homework-path-signature') ===
      getHomeworkPathVisualSignature(selectedCourseState.path)
      ? savedCourseScene
      : undefined;
  const selectedCourseSceneRef = React.useRef<HTMLDivElement>(null);
  const isReturnSceneForSelectedCourse =
    !leftReturnCourseRef.current &&
    (!props.selectedSubject ||
      returnSceneCourseId === String(props.selectedSubject));
  const returnSceneRef = React.useRef<HTMLDivElement>(null);
  const canShowRefreshedScene = usePathwayReturnHandoff({
    hasSvg: Boolean(readySvg),
    isDataLoading: Boolean(props.showPathwaySkeleton),
    readySceneKey: readySvg?.getAttribute('data-pathway-scene-key') ?? null,
    returnScene,
    showUnlockPending: Boolean(props.showUnlockPending),
  });
  const pathwayReady =
    Boolean(readySvg) &&
    (!props.selectedSubject ||
      readySvg?.getAttribute('data-homework-course-id') ===
        String(props.selectedSubject)) &&
    !props.isCourseChanging &&
    (props.isLessonReturn || !props.showPathwaySkeleton) &&
    canShowRefreshedScene;
  const sawReturnRefreshRef = React.useRef(false);
  if (!props.showUnlockPending) sawReturnRefreshRef.current = false;
  else if (props.showPathwaySkeleton) sawReturnRefreshRef.current = true;
  const showReturnScene = usePathwaySceneOverlay(
    pathwayReady,
    Boolean(returnScene) &&
      isReturnSceneForSelectedCourse &&
      !props.isCourseChanging,
    returnSceneRef,
  );
  const showSelectedCourseScene = usePathwaySceneOverlay(
    pathwayReady,
    Boolean(selectedCourseScene) && !props.isCourseChanging,
    selectedCourseSceneRef,
    true,
  );
  const isSceneVisible =
    pathwayReady || showReturnScene || showSelectedCourseScene;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let lastSavedSvg: SVGSVGElement | null = null;
    const checkSvg = () => {
      const svg = container.querySelector<SVGSVGElement>(
        'svg[data-pathway-ready="true"]',
      );
      if (svg && studentId && svg !== lastSavedSvg) {
        savePathwayReturnScene('homework', studentId, svg);
        lastSavedSvg = svg;
      }
      setReadySvg(svg);
    };
    const observer = new MutationObserver(checkSvg);
    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-pathway-ready'],
    });
    checkSvg();
    return () => observer.disconnect();
  }, [containerRef, studentId]);

  React.useLayoutEffect(() => {
    if (!showReturnScene || !returnSceneRef.current || !returnScene) return;
    const svg = returnScene.cloneNode(true) as SVGSVGElement;
    if (props.showUnlockPending) {
      showOptimisticPathwayCompletion(svg, 'homework');
    }
    returnSceneRef.current.replaceChildren(svg);
  }, [showReturnScene, returnScene, props.showUnlockPending]);

  React.useLayoutEffect(() => {
    if (
      !showSelectedCourseScene ||
      !selectedCourseSceneRef.current ||
      !selectedCourseScene
    )
      return;
    selectedCourseSceneRef.current.replaceChildren(
      selectedCourseScene.cloneNode(true),
    );
  }, [showSelectedCourseScene, selectedCourseScene]);

  return (
    <>
      {isModalOpen && (
        <PathwayModal
          text={modalText}
          onClose={() => setModalOpen(false)}
          onConfirm={() => setModalOpen(false)}
          animate={shouldAnimate}
          audioFolder={
            modalText === inactiveText
              ? 'lessonLocked'
              : modalText === rewardText
                ? 'completeLesson'
                : undefined
          }
          audioClipName={
            modalText === inactiveText
              ? 'lesson_locked'
              : modalText === rewardText
                ? 'complete_lesson_to_get_reward'
                : undefined
          }
        />
      )}
      <div
        className="homeworkpathway-structure-div"
        ref={containerRef}
        data-pathway-kind="homework"
        data-pathway-usable={
          pathwayReady && !props.showPathwaySkeleton && !props.isCourseChanging
        }
        data-pathway-refresh-complete={
          sawReturnRefreshRef.current &&
          !props.showPathwaySkeleton &&
          !props.isCourseChanging
        }
        style={{
          opacity: pathwayReady ? 1 : 0,
          pointerEvents: pathwayReady ? 'auto' : 'none',
        }}
      />
      {showReturnScene && (
        <div
          className="homeworkpathway-structure-div"
          ref={returnSceneRef}
          aria-hidden="true"
          style={{ pointerEvents: 'none' }}
        />
      )}
      {showSelectedCourseScene && (
        <div
          className="homeworkpathway-structure-div"
          ref={selectedCourseSceneRef}
          aria-hidden="true"
          style={{ pointerEvents: 'none' }}
        />
      )}
      <SkeltonLoading
        isLoading={!isSceneVisible}
        header={HOMEWORK_PATHWAY_SKELETON_HEADER}
      />
      <HomeworkPathwayExtras controller={controller} />
    </>
  );
};

export default HomeworkPathwayStructure;
