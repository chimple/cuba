# Superseded learning pathway loader

This local loader is retained for reference and is not part of the current flow.

```tsx
const fetchLearningPathway = async (student: any) => {
  let currClass;
  const isLinked = await api.isStudentLinked(student.id);
  if (isLinked) {
    currClass = schoolUtil.getCurrentClass();
  }
  try {
    const userCourses = currClass
      ? await api.getCoursesForClassStudent(currClass.id)
      : await api.getCoursesForPathway(student.id);

    let learningPath = student.learning_path
      ? JSON.parse(student.learning_path)
      : null;

    if (!learningPath || !learningPath.courses?.courseList?.length) {
      learningPath = await buildInitialLearningPath(userCourses);
      await saveLearningPath(student, learningPath);
      if (Util.isRespectMode) setPathwayReady(true);
    } else {
      const updated = await updateLearningPathIfNeeded(
        learningPath,
        userCourses,
      );

      let learning_path_completed: { [key: string]: number } = {};
      learningPath.courses.courseList.forEach(
        (course: { subject_id: string | null; currentIndex?: number }) => {
          const { subject_id, currentIndex } = course;
          if (subject_id && currentIndex !== undefined) {
            learning_path_completed[`${subject_id}_path_completed`] =
              currentIndex;
          }
        },
      );
      updateLocalAttributes({ learning_path_completed });
      setGbUpdated(true);

      if (updated) {
        learningPath = await buildInitialLearningPath(userCourses);
        await saveLearningPath(student, learningPath);
      }
      if (Util.isRespectMode) setPathwayReady(true);
    }
  } catch (error) {
    logger.error('Error in Learning Pathway', error);
  }
};

const buildInitialLearningPath = async (courses: TableTypes<'course'>[]) => {
  const courseList = await Promise.all(
    courses.map(async (course) => ({
      path_id: uuidv4(),
      course_id: course.id,
      subject_id: course.subject_id,
      path: await buildLessonPath(course.id),
      startIndex: 0,
      currentIndex: 0,
      pathEndIndex: 4,
    })),
  );

  return {
    courses: {
      courseList,
      currentCourseIndex: 0,
    },
  };
};

const updateLearningPathIfNeeded = async (
  learningPath: any,
  userCourses: TableTypes<'course'>[],
) => {
  const oldCourseList = learningPath.courses?.courseList || [];

  // Check if lengths and course IDs/order match
  const isSameLengthAndOrder =
    oldCourseList.length === userCourses.length &&
    userCourses.every(
      (course, index) => course.id === oldCourseList[index]?.course_id,
    );

  // Check if any course is missing path_id
  const isPathIdMissing = oldCourseList.some(
    (course: { path_id?: string }) => !course.path_id,
  );

  if (isSameLengthAndOrder && !isPathIdMissing) {
    return false; // No need to rebuild
  }

  // If path_id is missing or courses mismatch, rebuild everything
  const newLearningPath = await buildInitialLearningPath(userCourses);
  learningPath.courses.courseList = newLearningPath.courses.courseList;

  // Dispatch event to notify that course has changed
  const event = new CustomEvent('courseChanged', {
    detail: { currentStudent: student },
  });
  window.dispatchEvent(event);

  return true;
};

const buildLessonPath = async (courseId: string) => {
  const chapters = await api.getChaptersForCourse(courseId);
  const lessons = await Promise.all(
    chapters.map(async (chapter) => {
      const lessons = await api.getLessonsForChapter(chapter.id);
      return lessons.map((lesson: any) => ({
        lesson_id: lesson.id,
        chapter_id: chapter.id,
      }));
    }),
  );
  return lessons.flat();
};

const saveLearningPath = async (student: any, path: any) => {
  const pathStr = JSON.stringify(path);
  await api.updateLearningPath(student, pathStr);
  await Util.setCurrentStudent(
    { ...student, learning_path: pathStr },
    undefined,
  );

  const currentCourse =
    path.courses.courseList[path.courses.currentCourseIndex];
  const currentPath = currentCourse.path;

  const LessonSlice = currentPath.slice(
    currentCourse.startIndex,
    currentCourse.pathEndIndex + 1,
  );

  // Extract lesson IDs
  const LessonIds = LessonSlice.map((item: any) => item.lesson_id);

  const eventData = {
    user_id: student.id,
    path_id: path.courses.courseList[path.courses.currentCourseIndex].path_id,
    current_course_id:
      path.courses.courseList[path.courses.currentCourseIndex].course_id,
    current_lesson_id:
      path.courses.courseList[path.courses.currentCourseIndex].path[
        path.courses.courseList[path.courses.currentCourseIndex].currentIndex
      ].lesson_id,
    current_chapter_id:
      path.courses.courseList[path.courses.currentCourseIndex].path[
        path.courses.courseList[path.courses.currentCourseIndex].currentIndex
      ].chapter_id,
    path_lesson_one: LessonIds[0],
    path_lesson_two: LessonIds[1],
    path_lesson_three: LessonIds[2],
    path_lesson_four: LessonIds[3],
    path_lesson_five: LessonIds[4],
  };
  await Util.logEvent(EVENTS.PATHWAY_CREATED, eventData);
};
```
