import { Util } from '../../utility/util';
import { getHomeworkPathVisualSignature } from './homeworkPathwayCacheStore';
import type { HomeworkPathLessonItem } from './homeworkPathwayStructureTypes';

export const stampHomeworkPathwayScene = (
  svg: SVGSVGElement,
  items: HomeworkPathLessonItem[],
  currentIndex: number,
  visualCurrentIndex: number,
  courseId?: string,
) => {
  svg.setAttribute('data-homework-class-id', Util.getCurrentClass()?.id ?? '');
  svg.setAttribute(
    'data-homework-course-id',
    String(items[0]?.course_id ?? courseId ?? ''),
  );
  svg.setAttribute(
    'data-homework-path-signature',
    getHomeworkPathVisualSignature({ currentIndex, lessons: items }),
  );
  const activeItem = items[visualCurrentIndex];
  svg.setAttribute(
    'data-pathway-scene-key',
    JSON.stringify([
      courseId,
      currentIndex,
      activeItem?.assignment_id ?? activeItem?.raw_assignment?.id,
      activeItem?.lesson?.id,
    ]),
  );
};
