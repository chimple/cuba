import { parsePath } from 'history';
import type { RefObject } from 'react';

import { CONTINUE, LIVE_QUIZ, PAGES, SOURCE } from '../common/constants';
import { Util } from '../utility/util';
import { savePathwayReturnScene } from '../components/pathwayReturnScene';

type NavigationArgs = Parameters<typeof navigateToPathwayLesson>[0];

export function createPathwayLessonClickHandler(
  history: NavigationArgs['history'],
  containerRef: RefObject<HTMLDivElement | null>,
) {
  return (
    lesson: NavigationArgs['lesson'],
    course: NavigationArgs['course'],
    skillId?: string,
    isAssessment?: boolean,
    assessmentId?: string,
    source: SOURCE = SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
  ) => {
    const studentId = Util.getCurrentStudent()?.id;
    const visibleScene = containerRef.current?.querySelector<SVGSVGElement>(
      'svg[data-pathway-ready="true"]',
    );
    if (studentId && visibleScene) {
      savePathwayReturnScene('learning', studentId, visibleScene);
    }
    navigateToPathwayLesson({
      assessmentId,
      course,
      history,
      isAssessment,
      lesson,
      skillId,
      source,
    });
  };
}

export function navigateToPathwayLesson({
  assessmentId,
  course,
  history,
  isAssessment,
  lesson,
  skillId,
  source = SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
}: {
  assessmentId?: string;
  course: any;
  history: any;
  isAssessment?: boolean;
  lesson: any;
  skillId?: string;
  source?: SOURCE;
}) {
  if (!history) return;

  const currentCourse = (window as any).__currentCourseForPathway__;
  const currentChapter = (window as any).__currentChapterForPathway__;

  if (lesson.plugin_type === LIVE_QUIZ) {
    history.replace({
      ...parsePath(
        PAGES.LIVE_QUIZ_GAME + `?lessonId=${lesson.cocos_lesson_id}`,
      ),
      state: {
        courseId: course.course_id,
        lesson: JSON.stringify(lesson),
        from: history.location.pathname + `?${CONTINUE}=true`,
        learning_path: true,
        skillId: skillId,
        is_assessment: isAssessment,
        source: source,
      },
    });
    return;
  }

  const playableLessonId = Util.getLessonBundleId(lesson);
  if (!playableLessonId) {
    return;
  }

  const p = `?courseid=${lesson.cocos_subject_code}&chapterid=${lesson.cocos_chapter_code}&lessonid=${playableLessonId}`;
  history.replace({
    ...parsePath(PAGES.LIDO_PLAYER + p),
    state: {
      lessonId: playableLessonId,
      courseDocId: course.course_id,
      course: JSON.stringify(currentCourse),
      lesson: JSON.stringify(lesson),
      chapter: JSON.stringify(currentChapter),
      from: history.location.pathname + `?${CONTINUE}=true`,
      learning_path: true,
      skillId: skillId,
      is_assessment: isAssessment,
      assessmentId: assessmentId,
      // Keep local assignment IDs so reassigned assessments and campaigns count against this path.
      pathwayAssignments: course.path?.flatMap(
        (node: { assignment_id?: string; lesson_id?: string }) =>
          node.assignment_id
            ? [{ assignmentId: node.assignment_id, lessonId: node.lesson_id }]
            : [],
      ),
      source: source,
    },
  });
}
