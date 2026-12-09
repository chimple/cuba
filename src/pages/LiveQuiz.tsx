import React, { useEffect, useState, useCallback, useRef } from 'react';
import { ServiceConfig } from '../services/ServiceConfig';
import {
  HOMEHEADERLIST,
  PAGES,
  TableTypes,
  LIVE_QUIZ,
} from '../common/constants';
import { useHistory } from 'react-router';
import { Util } from '../utility/util';
import { t } from 'i18next';
import LessonSlider from '../components/LessonSlider';
import './LiveQuiz.css';
import SkeltonLoading from '../components/SkeltonLoading';

interface LiveQuizProps {
  liveQuizCount: (count: number) => void;
}

type QuizSnapshot = {
  lessons: TableTypes<'lesson'>[];
  assignments: TableTypes<'assignment'>[];
  results: { [lessonDocId: string]: TableTypes<'result'> };
};
const quizSnapshots = new Map<string, QuizSnapshot>();

const LiveQuiz: React.FC<LiveQuizProps> = ({ liveQuizCount }) => {
  const history = useHistory();
  const historyRef = useRef(history);
  historyRef.current = history;
  const studentId = Util.getCurrentStudent()?.id;
  const classId = Util.getCurrentClass()?.id ?? '';
  const snapshotKey = studentId ? `${studentId}:${classId}` : null;
  const snapshot = snapshotKey ? quizSnapshots.get(snapshotKey) : undefined;
  const [loading, setLoading] = useState(!snapshot);
  const [liveQuizzes, setLiveQuizzes] = useState<TableTypes<'lesson'>[]>(
    snapshot?.lessons ?? [],
  );
  const [lessonResultMap, setLessonResultMap] = useState<
    QuizSnapshot['results'] | undefined
  >(snapshot?.results);
  const [assignments, setAssignments] = useState<TableTypes<'assignment'>[]>(
    snapshot?.assignments ?? [],
  );
  const [currentClass, setCurrentClass] = useState<TableTypes<'class'>>();
  const api = ServiceConfig.getI().apiHandler;
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);
  const hasLoadedRef = useRef(!!snapshot);

  const isMounted = useRef(true);

  const init = useCallback(async () => {
    if (!hasLoadedRef.current) setLoading(true);
    const student = Util.getCurrentStudent();
    if (!student) {
      historyRef.current.replace(PAGES.SELECT_MODE);
      return;
    }

    const studentResult = await api.getStudentResultInMap(student.id);
    if (studentResult) {
      setLessonResultMap(studentResult);
    }

    const linkedData = await api.getStudentClassesAndSchools(student.id);
    if (!linkedData?.classes?.length) {
      if (snapshotKey) {
        quizSnapshots.set(snapshotKey, {
          assignments: [],
          lessons: [],
          results: studentResult ?? {},
        });
      }
      setAssignments([]);
      setLiveQuizzes([]);
      liveQuizCount?.(0);
      hasLoadedRef.current = true;
      setLoading(false);
      return;
    }

    const classDoc = linkedData.classes[0];
    setCurrentClass((current) =>
      current?.id === classDoc.id ? current : classDoc,
    );

    const quizChunks = await Promise.all(
      linkedData.classes.map((_class) =>
        api.getLiveQuizLessons(_class.id, student.id),
      ),
    );
    const allLiveQuizzes = quizChunks.flat();
    allLiveQuizzes.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );

    const lessonPromises = allLiveQuizzes.map((assignment) =>
      api.getLesson(assignment.lesson_id),
    );
    const resolvedLessons = await Promise.all(lessonPromises);
    const _lessons = resolvedLessons.filter(
      (lesson): lesson is TableTypes<'lesson'> => lesson !== null,
    );

    if (snapshotKey) {
      quizSnapshots.set(snapshotKey, {
        assignments: allLiveQuizzes,
        lessons: _lessons,
        results: studentResult ?? {},
      });
    }
    hasLoadedRef.current = true;
    setAssignments(allLiveQuizzes);
    liveQuizCount?.(allLiveQuizzes.length);
    setLiveQuizzes(_lessons);
    setLoading(false);
  }, [api, snapshotKey]);

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    isMounted.current = true;
    const student = Util.getCurrentStudent();
    if (!currentClass || !student) return;

    const handleQuizUpdate = () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      debounceTimer.current = setTimeout(() => {
        init();
      }, 1000);
    };

    api.assignmentListner(currentClass.id, (payload) => {
      if (payload && payload.type === LIVE_QUIZ) {
        handleQuizUpdate();
      }
    });

    api.assignmentUserListner(student.id, async (assignmentUser) => {
      if (assignmentUser) {
        const assignment = await api.getAssignmentById(
          assignmentUser.assignment_id,
        );
        if (isMounted.current && assignment && assignment.type === LIVE_QUIZ) {
          handleQuizUpdate();
        }
      }
    });

    return () => {
      isMounted.current = false;
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      api.removeAssignmentChannel();
    };
  }, [currentClass, init, api]);

  return (
    <div>
      {loading ? (
        <SkeltonLoading isLoading={loading} header={HOMEHEADERLIST.LIVEQUIZ} />
      ) : (
        <div>
          {liveQuizzes.length > 0 ? (
            <div>
              <LessonSlider
                lessonData={liveQuizzes}
                isHome={true}
                course={undefined}
                lessonsScoreMap={lessonResultMap || {}}
                startIndex={0}
                showSubjectName={true}
                showChapterName={true}
                assignments={assignments}
                showDate={true}
              />
            </div>
          ) : (
            <div className="pending-live-quiz">
              {t('You do not have any live quizzes available.')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default LiveQuiz;
