import { useEffect, useRef, useState } from 'react';
import { t } from 'i18next';
import { getClassesLosingAllCourses } from '../../utility/schoolCourseRemoval';
import type { TableTypes } from '../../common/constants';
import type { ServiceApi } from '../../services/api/ServiceApi';
import logger from '../../utility/logger';
import type { SchoolCourseOption } from '../components/addSchool/SchoolCourseSelector';

type SchoolEditData = {
  schoolData?: { id?: string };
};

type UseSchoolCourseSelectionProps = {
  api: ServiceApi;
  editData?: SchoolEditData;
};

export const useSchoolCourseSelection = ({
  api,
  editData,
}: UseSchoolCourseSelectionProps) => {
  const schoolId = editData?.schoolData?.id;
  const [courses, setCourses] = useState<SchoolCourseOption[]>([]);
  const [grades, setGrades] = useState<TableTypes<'grade'>[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [selectedGradeIds, setSelectedGradeIds] = useState<string[]>([]);
  const [curriculums, setCurriculums] = useState<
    { id: string; name: string }[]
  >([]);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedCurriculumIds, setSelectedCurriculumIds] = useState<string[]>(
    [],
  );
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [isCoursesLoading, setCoursesLoading] = useState(true);
  const [courseLoadError, setCourseLoadError] = useState(false);
  const [courseRemovalError, setCourseRemovalError] = useState('');
  const [courseRemovalWarning, setCourseRemovalWarning] = useState('');
  const selectedCourseIdsRef = useRef<string[]>([]);
  const selectedGradeIdsRef = useRef<string[]>([]);
  // Retain choices from unchecked grades until this form is closed or reloaded.
  const rememberedCourseIds = useRef<string[]>([]);
  const removalContext = useRef<{
    classes: TableTypes<'class'>[];
    links: TableTypes<'class_course'>[];
    assignedCourseIds: string[];
  }>({ classes: [], links: [], assignedCourseIds: [] });
  const [initialSelectedCourseIds, setInitialSelectedCourseIds] = useState<
    string[] | null
  >(null);

  useEffect(() => {
    let cancelled = false;

    async function loadCourses() {
      setCoursesLoading(true);
      setCourseLoadError(false);
      setInitialSelectedCourseIds(null);
      try {
        const [allCourses, allGrades, schoolCourses, schoolClasses] =
          await Promise.all([
            api.getAllCourses(),
            api.getAllGrades(),
            schoolId ? api.getCoursesBySchoolId(schoolId) : Promise.resolve([]),
            schoolId ? api.getClassesBySchoolId(schoolId) : Promise.resolve([]),
          ]);
        if (cancelled) return;
        const availableCourses = allCourses.filter(
          (course) => !course.is_deleted,
        );
        const availableCourseIds = new Set(
          availableCourses.map((course) => course.id),
        );
        const curriculumIds = Array.from(
          new Set(
            availableCourses
              .map((course) => course.curriculum_id)
              .filter((id): id is string => Boolean(id)),
          ),
        );
        const classes = schoolClasses.filter((row) => !row.is_deleted);
        const [curriculumRows, subjectRows, linksByClass] = await Promise.all([
          api.getCurriculumsByIds(curriculumIds),
          typeof api.getSubjectsByIds === 'function'
            ? api.getSubjectsByIds(
                Array.from(
                  new Set(
                    availableCourses
                      .map((course) => course.subject_id)
                      .filter((id): id is string => Boolean(id)),
                  ),
                ),
              )
            : Promise.resolve([]),
          Promise.all(classes.map((row) => api.getCoursesByClassId(row.id))),
        ]);
        const links = linksByClass.flat();
        const curriculumNames = new Map(
          curriculumRows.map((curriculum) => [
            curriculum.id,
            curriculum.name ?? '',
          ]),
        );
        const subjectNames = new Map(
          subjectRows.map((subject) => [subject.id, subject.name ?? '']),
        );
        const gradeNames = new Map(
          allGrades.map((grade) => [grade.id, grade.name ?? '']),
        );
        const assignedCourseIds = [
          ...new Set(
            schoolCourses
              .filter((row) => !row.is_deleted)
              .map((row) => row.course_id)
              .filter((id): id is string => Boolean(id)),
          ),
        ];
        const selectedIds = assignedCourseIds.filter((id) =>
          availableCourseIds.has(id),
        );

        if (!cancelled) {
          setCourses(
            availableCourses.map((course) => ({
              ...course,
              grade_name: gradeNames.get(course.grade_id ?? '') ?? '',
              curriculum_name:
                curriculumNames.get(course.curriculum_id ?? '') ?? '',
              subject_name: subjectNames.get(course.subject_id ?? '') ?? '',
            })),
          );
          setGrades(allGrades ?? []);
          setCurriculums(
            curriculumRows.map((curriculum) => ({
              id: curriculum.id,
              name: curriculum.name ?? '',
            })),
          );
          setSubjects(
            subjectRows.map((subject) => ({
              id: subject.id,
              name: subject.name ?? '',
            })),
          );
          const selectedGrades = [
            ...new Set(
              availableCourses
                .filter((course) => selectedIds.includes(course.id))
                .map((course) => course.grade_id)
                .filter((id): id is string => Boolean(id)),
            ),
          ];
          selectedGradeIdsRef.current = selectedGrades;
          setSelectedGradeIds(selectedGrades);
          const selectedCurriculums = [
            ...new Set(
              availableCourses
                .filter((course) => selectedIds.includes(course.id))
                .map((course) => course.curriculum_id)
                .filter((id): id is string => Boolean(id)),
            ),
          ];
          const selectedSubjects = [
            ...new Set(
              availableCourses
                .filter((course) => selectedIds.includes(course.id))
                .map((course) => course.subject_id)
                .filter((id): id is string => Boolean(id)),
            ),
          ];
          setSelectedCurriculumIds(selectedCurriculums);
          setSelectedSubjectIds(selectedSubjects);
          rememberedCourseIds.current = [...selectedIds];
          selectedCourseIdsRef.current = selectedIds;
          setInitialSelectedCourseIds(
            schoolId ? [...selectedIds].sort() : null,
          );
          removalContext.current = { classes, links, assignedCourseIds };
          setSelectedCourseIds(selectedCourseIdsRef.current);
          setCourseRemovalWarning('');
          setCourseRemovalError('');
        }
      } catch (error) {
        logger.error('Error loading school courses:', error);
        if (!cancelled) {
          setCourseLoadError(true);
          setCourses([]);
          setGrades([]);
          setCurriculums([]);
          setSubjects([]);
          setSelectedCurriculumIds([]);
          setSelectedSubjectIds([]);
        }
      } finally {
        if (!cancelled) setCoursesLoading(false);
      }
    }

    void loadCourses();
    return () => {
      cancelled = true;
    };
  }, [api, schoolId]);

  const canRemoveCourses = (next: string[], message: string) => {
    const { classes, links, assignedCourseIds } = removalContext.current;
    const selectedIds = new Set(next);
    const blockedClasses = getClassesLosingAllCourses(
      classes,
      links,
      assignedCourseIds.filter((id) => !selectedIds.has(id)),
    );
    if (blockedClasses.length) {
      setCourseRemovalWarning(
        t(message, {
          classes: blockedClasses.map((row) => row.name || row.id).join(', '),
        }) ?? '',
      );
      return false;
    }
    return true;
  };

  const updateFilteredCourses = (next: string[], message: string) => {
    if (!canRemoveCourses(next, message)) return false;
    rememberedCourseIds.current = next;
    selectedCourseIdsRef.current = next;
    setSelectedCourseIds(next);
    setCourseRemovalWarning('');
    setCourseRemovalError('');
    return true;
  };

  return {
    courseLoadError,
    courseRemovalError,
    courseRemovalWarning,
    setCourseRemovalError,
    courses,
    grades,
    initialSelectedCourseIds,
    isCoursesLoading,
    selectedCourseIds,
    selectedGradeIds,
    curriculums,
    subjects,
    selectedCurriculumIds,
    selectedSubjectIds,
    setSelectedCurriculumIds: (curriculumIds: string[]) => {
      if (isCoursesLoading || courseLoadError) return;
      const nextCurriculumIds = [...new Set(curriculumIds)].filter((id) =>
        curriculums.some((curriculum) => curriculum.id === id),
      );
      const validSubjectIds = new Set(
        courses
          .filter((course) =>
            nextCurriculumIds.includes(course.curriculum_id ?? ''),
          )
          .map((course) => course.subject_id)
          .filter((id): id is string => Boolean(id)),
      );
      const nextSubjectIds = selectedSubjectIds.filter((id) =>
        validSubjectIds.has(id),
      );
      const nextCourses = selectedCourseIdsRef.current.filter((id) =>
        courses.some(
          (course) =>
            course.id === id &&
            nextCurriculumIds.includes(course.curriculum_id ?? '') &&
            nextSubjectIds.includes(course.subject_id ?? ''),
        ),
      );
      if (
        !updateFilteredCourses(
          nextCourses,
          'Cannot remove these curriculum courses. These classes have no other courses: {{classes}}.',
        )
      )
        return;
      setSelectedCurriculumIds(nextCurriculumIds);
      setSelectedSubjectIds(nextSubjectIds);
    },
    setSelectedSubjectIds: (subjectIds: string[]) => {
      if (isCoursesLoading || courseLoadError) return;
      const validSubjectIds = new Set(
        courses
          .filter((course) =>
            selectedCurriculumIds.includes(course.curriculum_id ?? ''),
          )
          .map((course) => course.subject_id)
          .filter((id): id is string => Boolean(id)),
      );
      const nextSubjectIds = [...new Set(subjectIds)].filter((id) =>
        validSubjectIds.has(id),
      );
      const nextCourses = selectedCourseIdsRef.current.filter((id) =>
        courses.some(
          (course) =>
            course.id === id &&
            selectedCurriculumIds.includes(course.curriculum_id ?? '') &&
            nextSubjectIds.includes(course.subject_id ?? ''),
        ),
      );
      if (
        !updateFilteredCourses(
          nextCourses,
          'Cannot remove these subject courses. These classes have no other courses: {{classes}}.',
        )
      )
        return;
      setSelectedSubjectIds(nextSubjectIds);
    },
    setSelectedGradeIds: (gradeIds: string[]) => {
      if (isCoursesLoading || courseLoadError) return;
      const nextGrades = [...new Set(gradeIds)].filter((id) =>
        grades.some((grade) => grade.id === id),
      );
      const next = rememberedCourseIds.current.filter((id) =>
        courses.some(
          (course) =>
            course.id === id && nextGrades.includes(course.grade_id ?? ''),
        ),
      );
      if (
        !canRemoveCourses(
          next,
          'Cannot remove these grades. These classes have no other courses: {{classes}}.',
        )
      )
        return;
      selectedGradeIdsRef.current = nextGrades;
      setSelectedGradeIds(nextGrades);
      selectedCourseIdsRef.current = next;
      setSelectedCourseIds(next);
      setCourseRemovalWarning('');
      setCourseRemovalError('');
    },
    toggleCourse: (courseId: string) => {
      if (isCoursesLoading || courseLoadError) return;
      const course = courses.find((row) => row.id === courseId);
      if (
        !course ||
        !selectedGradeIdsRef.current.includes(course.grade_id ?? '')
      )
        return;
      const previous = selectedCourseIdsRef.current;
      const removing = previous.includes(courseId);
      const next = removing
        ? previous.filter((id) => id !== courseId)
        : [...previous, courseId];
      if (removing) {
        if (
          !canRemoveCourses(
            next,
            'Cannot remove this course. These classes have no other courses: {{classes}}.',
          )
        )
          return;
      }
      rememberedCourseIds.current = removing
        ? rememberedCourseIds.current.filter((id) => id !== courseId)
        : [...rememberedCourseIds.current, courseId];
      setCourseRemovalWarning('');
      setCourseRemovalError('');
      selectedCourseIdsRef.current = next;
      setSelectedCourseIds(next);
    },
  };
};
