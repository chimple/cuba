import React from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from '@testing-library/react';
import DropdownMenu from './DropdownMenu';
import { ServiceConfig } from '../../services/ServiceConfig';
import { Util } from '../../utility/util';
import {
  COURSE_CHANGED,
  EVENTS,
  LIVE_QUIZ,
  PATHWAY_COURSE_CHANGE_STARTED,
} from '../../common/constants';
import logger from '../../utility/logger';

jest.mock('../displaySubjects/SelectIconImage', () => (props: any) => (
  <img
    alt="select-icon"
    src={props.defaultSrc || 'default.png'}
    style={{ width: props.imageWidth, height: props.imageHeight }}
    data-disable-loader={props.disableLoader}
  />
));

jest.mock('../../utility/util');

const mockApi = {
  getPendingAssignments: jest.fn(),
  getLesson: jest.fn(),
  getLessonsBylessonIds: jest.fn(),
  getCoursesForClassStudent: jest.fn(),
  getCourse: jest.fn(),
  getGradeById: jest.fn(),
  getCurriculumById: jest.fn(),
  updateLearningPath: jest.fn(),
};

describe('DropdownMenu', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    if (!Element.prototype.scrollIntoView) {
      Object.defineProperty(Element.prototype, 'scrollIntoView', {
        value: jest.fn(),
        writable: true,
      });
    }
    jest
      .spyOn(ServiceConfig, 'getI')
      .mockReturnValue({ apiHandler: mockApi } as any);
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'stu-1',
      learning_path: JSON.stringify({
        courses: {
          currentCourseIndex: 0,
          courseList: [
            {
              course_id: 'c1',
              path_id: 'p1',
              path: [{ lesson_id: 'l1', chapter_id: 'ch1', isPlayed: false }],
            },
            {
              course_id: 'c2',
              path_id: 'p2',
              path: [{ lesson_id: 'l2', chapter_id: 'ch2', isPlayed: false }],
            },
          ],
        },
      }),
    });
    (Util.getLatestLearningPathByUpdatedAt as jest.Mock).mockImplementation(
      (student: any) => student?.learning_path,
    );
    (Util.getCurrentClass as jest.Mock).mockReturnValue({ id: 'class-1' });
    (Util.setCurrentStudent as jest.Mock).mockResolvedValue(undefined);
    (Util.logEvent as jest.Mock).mockImplementation(() => {});
    mockApi.getCoursesForClassStudent.mockResolvedValue([]);
    mockApi.getLesson.mockImplementation((lessonId: string) =>
      Promise.resolve({ id: lessonId, subject_id: 'subject-1' }),
    );
    mockApi.getLessonsBylessonIds.mockImplementation(
      async (lessonIds: string[]) => {
        const lessons = await Promise.all(
          lessonIds.map((lessonId) => mockApi.getLesson(lessonId)),
        );
        return lessons.filter(Boolean);
      },
    );
    mockApi.getGradeById.mockResolvedValue({ id: 'g1', name: 'Grade 1' });
    mockApi.getCurriculumById.mockResolvedValue({ id: 'cur-1', name: 'CBSE' });
    mockApi.updateLearningPath.mockResolvedValue(undefined);
  });

  const primeHomeworkCourses = () => {
    mockApi.getPendingAssignments.mockResolvedValue([
      { course_id: 'c1', type: 'assignment', lesson_id: 'les-1' },
      { course_id: 'c2', type: 'assignment', lesson_id: 'les-2' },
      { course_id: 'quiz-course', type: LIVE_QUIZ, lesson_id: 'les-3' },
    ]);
    mockApi.getCoursesForClassStudent.mockResolvedValue([
      { id: 'c1', name: 'Grade Math', code: 'MTH' },
      { id: 'c2', name: 'Grade Science', code: 'SCI' },
    ]);
    mockApi.getCourse.mockImplementation((id: string) => {
      if (id === 'c1')
        return Promise.resolve({ id, name: 'Grade Math', code: 'MTH' });
      if (id === 'c2')
        return Promise.resolve({ id, name: 'Grade Science', code: 'SCI' });
      return Promise.resolve(null);
    });
  };

  test('loads homework courses and shows selected label', async () => {
    primeHomeworkCourses();
    render(<DropdownMenu syncWithLearningPath={false} />);

    await waitFor(() => {
      expect(screen.getByText('Grade Math')).toBeInTheDocument();
    });
  });

  test('keeps the selected homework course visible while refreshing on return', async () => {
    primeHomeworkCourses();
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'dropdown-return',
    });

    const first = render(<DropdownMenu syncWithLearningPath={false} />);
    await first.findByText('Grade Math');
    first.unmount();

    let finishRefresh!: (assignments: Record<string, unknown>[]) => void;
    mockApi.getPendingAssignments.mockReturnValue(
      new Promise<Record<string, unknown>[]>((resolve) => {
        finishRefresh = resolve;
      }),
    );

    const second = render(<DropdownMenu syncWithLearningPath={false} />);
    expect(second.getByText('Grade Math')).toBeInTheDocument();
    finishRefresh([
      { course_id: 'c1', type: 'assignment', lesson_id: 'les-1' },
    ]);
    await waitFor(() => {
      expect(second.getByText('Grade Math')).toBeInTheDocument();
    });
  });

  test('calls onSubjectChange when selecting course in homework mode', async () => {
    primeHomeworkCourses();
    const onSubjectChange = jest.fn();
    const { container } = render(
      <DropdownMenu
        syncWithLearningPath={false}
        onSubjectChange={onSubjectChange}
      />,
    );

    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    expect(dropdown).toBeTruthy();
    if (dropdown) fireEvent.click(dropdown);

    await waitFor(() => {
      expect(screen.getByText('Science')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Science'));
    expect(onSubjectChange).toHaveBeenCalledWith('c2');
  });

  test('accepts a newer Homework selection while the previous one is loading', async () => {
    primeHomeworkCourses();
    const finishRequests: Array<() => void> = [];
    const onSubjectChange = jest.fn<Promise<void>, [string]>(
      () =>
        new Promise<void>((resolve) => {
          finishRequests.push(resolve);
        }),
    );
    const { container } = render(
      <DropdownMenu
        syncWithLearningPath={false}
        onSubjectChange={onSubjectChange}
      />,
    );
    await screen.findByText('Grade Math');
    fireEvent.click(
      container.querySelector('.dropdownmenu-dropdown-container')!,
    );
    fireEvent.click(screen.getByText('Science'));
    fireEvent.click(screen.getByText('Math'));
    expect(onSubjectChange.mock.calls.map(([courseId]) => courseId)).toEqual([
      'c2',
      'c1',
    ]);
    await act(async () => finishRequests.forEach((finish) => finish()));
  });

  test('supports externally selected subject in homework mode', async () => {
    primeHomeworkCourses();
    render(<DropdownMenu syncWithLearningPath={false} selectedSubject="c2" />);

    await waitFor(() => {
      expect(screen.getByText('Grade Science')).toBeInTheDocument();
    });
  });

  test('course change updates learning path and emits events in learning-path mode', async () => {
    const dispatchSpy = jest.spyOn(window, 'dispatchEvent');
    mockApi.getCourse.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        name: id === 'c1' ? 'Grade Math' : 'Grade Science',
        code: id,
      }),
    );

    const onSubjectChange = jest.fn();
    const onCourseChange = jest.fn();
    const { container } = render(
      <DropdownMenu
        syncWithLearningPath={true}
        onSubjectChange={onSubjectChange}
        onCourseChange={onCourseChange}
      />,
    );

    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    if (dropdown) fireEvent.click(dropdown);

    await waitFor(() => {
      expect(screen.getByText('Science')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Science'));

    await waitFor(() => {
      expect(Util.setCurrentStudent).toHaveBeenCalled();
      expect(mockApi.updateLearningPath).toHaveBeenCalled();
      expect(onSubjectChange).toHaveBeenCalledWith('c2');
      expect(onCourseChange).toHaveBeenCalled();
      expect(Util.logEvent).toHaveBeenCalledWith(
        EVENTS.PATHWAY_COURSE_CHANGED,
        expect.any(Object),
      );
      expect(dispatchSpy).toHaveBeenCalled();
    });

    const call = (Util.setCurrentStudent as jest.Mock).mock.calls[0][0];
    const parsed = JSON.parse(call.learning_path);
    expect(parsed.courses.currentCourseIndex).toBe(1);
    dispatchSpy.mockRestore();
  });

  test('keeps the last Learning course when an earlier selection finishes late', async () => {
    mockApi.getCourse.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        name: id === 'c1' ? 'Grade Math' : 'Grade Science',
      }),
    );
    let finishFirst!: () => void;
    (Util.setCurrentStudent as jest.Mock)
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishFirst = resolve;
          }),
      )
      .mockResolvedValue(undefined);
    const onSubjectChange = jest.fn();
    const { container } = render(
      <DropdownMenu onSubjectChange={onSubjectChange} />,
    );
    await screen.findByText('Grade Math');
    fireEvent.click(
      container.querySelector('.dropdownmenu-dropdown-container')!,
    );
    fireEvent.click(await screen.findByText('Science'));
    await waitFor(() =>
      expect(Util.setCurrentStudent).toHaveBeenCalledTimes(1),
    );
    fireEvent.click(container.querySelectorAll('.dropdownmenu-menu-item')[0]);
    await act(async () => finishFirst());

    await waitFor(() =>
      expect(mockApi.updateLearningPath).toHaveBeenCalledTimes(1),
    );
    const savedPath = JSON.parse(mockApi.updateLearningPath.mock.calls[0][1]);
    expect(savedPath.courses.currentCourseIndex).toBe(0);
    expect(onSubjectChange).toHaveBeenLastCalledWith('c1');
  });

  test('persists the last Learning course after an older save finishes', async () => {
    mockApi.getCourse.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        name: id === 'c1' ? 'Grade Math' : 'Grade Science',
      }),
    );
    let finishFirstSave!: () => void;
    mockApi.updateLearningPath
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishFirstSave = resolve;
          }),
      )
      .mockResolvedValue(undefined);
    const { container } = render(<DropdownMenu />);
    await screen.findByText('Grade Math');
    fireEvent.click(
      container.querySelector('.dropdownmenu-dropdown-container')!,
    );
    fireEvent.click(await screen.findByText('Science'));
    await waitFor(() =>
      expect(mockApi.updateLearningPath).toHaveBeenCalledTimes(1),
    );
    fireEvent.click(
      container.querySelector('.dropdownmenu-dropdown-container')!,
    );
    fireEvent.click(container.querySelector('#dropdownmenu-menu-item-c1')!);
    expect(mockApi.updateLearningPath).toHaveBeenCalledTimes(1);
    await act(async () => finishFirstSave());

    await waitFor(() =>
      expect(mockApi.updateLearningPath).toHaveBeenCalledTimes(2),
    );
    const lastPath = JSON.parse(mockApi.updateLearningPath.mock.calls[1][1]);
    expect(lastPath.courses.currentCourseIndex).toBe(0);
  });

  test('does not reload the Learning pathway when selecting its active course', async () => {
    mockApi.getCourse.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        name: id === 'c1' ? 'Grade Math' : 'Grade Science',
      }),
    );
    const onSubjectChange = jest.fn();
    const dispatchSpy = jest.spyOn(window, 'dispatchEvent');
    const { container } = render(
      <DropdownMenu onSubjectChange={onSubjectChange} />,
    );
    await screen.findByText('Grade Math');

    fireEvent.click(
      container.querySelector('.dropdownmenu-dropdown-container')!,
    );
    fireEvent.click(container.querySelector('#dropdownmenu-menu-item-c1')!);

    expect(mockApi.updateLearningPath).not.toHaveBeenCalled();
    expect(onSubjectChange).not.toHaveBeenCalled();
    expect(dispatchSpy).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: COURSE_CHANGED }),
    );
    dispatchSpy.mockRestore();
  });

  test('does not toggle when hideArrow is true', async () => {
    primeHomeworkCourses();
    const { container } = render(
      <DropdownMenu syncWithLearningPath={false} hideArrow={true} />,
    );
    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    expect(dropdown?.className).not.toContain('dropdownmenu-expanded');
    if (dropdown) fireEvent.click(dropdown);

    expect(dropdown?.className).not.toContain('dropdownmenu-expanded');
    expect(container.querySelector('.dropdownmenu-dropdown-arrow')).toBeNull();
  });

  test('disabled mode prevents selection callbacks', async () => {
    primeHomeworkCourses();
    const onSubjectChange = jest.fn();
    const { container } = render(
      <DropdownMenu
        syncWithLearningPath={false}
        disabled={true}
        onSubjectChange={onSubjectChange}
      />,
    );
    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    if (dropdown) fireEvent.click(dropdown);

    await waitFor(() => {
      expect(screen.getByText('Science')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Science'));
    expect(onSubjectChange).not.toHaveBeenCalled();
  });

  test('returns empty list when student or class is missing in homework mode', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue(null);
    render(<DropdownMenu syncWithLearningPath={false} />);

    await waitFor(() => {
      expect(mockApi.getPendingAssignments).not.toHaveBeenCalled();
      expect(screen.queryByText('Grade Math')).not.toBeInTheDocument();
    });
  });

  test('handles per-course API failure gracefully in homework mode', async () => {
    const spy = jest.spyOn(logger, 'error').mockImplementation(() => {});
    mockApi.getPendingAssignments.mockResolvedValue([
      { course_id: 'c1', type: 'assignment', lesson_id: 'l1' },
      { course_id: 'c2', type: 'assignment', lesson_id: 'l2' },
    ]);
    mockApi.getCourse.mockImplementation((id: string) => {
      if (id === 'c1') return Promise.reject(new Error('course fetch failed'));
      return Promise.resolve({ id: 'c2', name: 'Grade Science', code: 'SCI' });
    });

    render(<DropdownMenu syncWithLearningPath={false} />);
    await waitFor(() => {
      expect(spy).toHaveBeenCalled();
      expect(screen.getByText('Grade Science')).toBeInTheDocument();
    });
    spy.mockRestore();
  });

  test('handles top-level fetch errors without crashing', async () => {
    const spy = jest.spyOn(logger, 'error').mockImplementation(() => {});
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'dropdown-error',
    });
    mockApi.getPendingAssignments.mockRejectedValue(new Error('network fail'));
    render(<DropdownMenu syncWithLearningPath={false} />);

    await waitFor(() => {
      expect(spy).toHaveBeenCalled();
      expect(screen.queryByText('Grade Science')).not.toBeInTheDocument();
    });
    spy.mockRestore();
  });

  test('shows disabled CSS class when disabled prop is set', async () => {
    primeHomeworkCourses();
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'dropdown-disabled',
    });
    const { container } = render(
      <DropdownMenu syncWithLearningPath={false} disabled={true} />,
    );
    await screen.findByText('Grade Math');
    const root = container.querySelector('.dropdownmenu-dropdown-main');
    expect(root?.className).toContain('dropdownmenu-dropdown-disabled');
  });

  test('emits COURSE_CHANGED custom event on learning-path course switch', async () => {
    mockApi.getCourse.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        name: id === 'c1' ? 'Grade Math' : 'Grade Science',
        code: id,
      }),
    );
    const dispatchSpy = jest.spyOn(window, 'dispatchEvent');
    const { container } = render(<DropdownMenu />);

    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    if (dropdown) fireEvent.click(dropdown);
    fireEvent.click(await screen.findByText('Science'));

    await waitFor(() =>
      expect(dispatchSpy.mock.calls.map(([event]) => event.type)).toContain(
        COURSE_CHANGED,
      ),
    );
    const eventTypes = dispatchSpy.mock.calls.map(([event]) => event.type);
    expect(eventTypes.indexOf(PATHWAY_COURSE_CHANGE_STARTED)).toBeLessThan(
      eventTypes.indexOf(COURSE_CHANGED),
    );
    dispatchSpy.mockRestore();
  });

  test('shows the saved learning course before course metadata refreshes', () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'learning-preview-student',
      learning_path: JSON.stringify({
        courses: {
          currentCourseIndex: 0,
          courseList: [{ course_id: 'c1', display_name: 'Maths' }],
        },
      }),
    });
    mockApi.getCourse.mockReturnValue(new Promise(() => {}));

    render(<DropdownMenu />);
    expect(screen.getAllByText('Maths')).toHaveLength(2);
  });

  test('loads only the course fields used by the learning-path dropdown', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'dropdown-fetch-student',
      learning_path: JSON.stringify({
        courses: {
          currentCourseIndex: 0,
          courseList: [{ course_id: 'c1', display_name: 'Maths' }],
        },
      }),
    });
    mockApi.getCourse.mockResolvedValue({
      id: 'c1',
      name: 'Grade Math',
      grade_id: 'g1',
      curriculum_id: 'cur-1',
    });

    render(<DropdownMenu />);

    await waitFor(() => expect(mockApi.getCourse).toHaveBeenCalledWith('c1'));
    expect(mockApi.getGradeById).not.toHaveBeenCalled();
    expect(mockApi.getCurriculumById).not.toHaveBeenCalled();
  });

  test('reserves icon space before opening and expands on the click', async () => {
    primeHomeworkCourses();
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'dropdown-fixed-icons-student',
    });
    const { container } = render(<DropdownMenu syncWithLearningPath={false} />);
    await screen.findByText('Grade Math');

    const rowIcon = container.querySelector<HTMLImageElement>(
      '.dropdownmenu-menu-item img',
    );
    const selectedIcon = container.querySelector<HTMLImageElement>(
      '.dropdownmenu-menu-selected img',
    );
    expect(rowIcon).toHaveStyle({ width: '30px', height: '30px' });
    expect(rowIcon).toHaveAttribute('data-disable-loader', 'true');
    expect(selectedIcon).toHaveStyle({ width: '10vh', height: '10vh' });

    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    )!;
    fireEvent.click(dropdown);
    expect(dropdown).toHaveClass('dropdownmenu-expanded');
  });

  test('filters out live quiz assignments in homework mode', async () => {
    mockApi.getPendingAssignments.mockResolvedValue([
      { course_id: 'c1', type: LIVE_QUIZ },
      { course_id: 'c2', type: LIVE_QUIZ },
    ]);
    mockApi.getCourse.mockResolvedValue(null);
    const { container } = render(<DropdownMenu syncWithLearningPath={false} />);

    await waitFor(() => {
      expect(
        container.querySelector('.dropdownmenu-dropdown-label'),
      ).toBeNull();
      expect(mockApi.getCourse).not.toHaveBeenCalled();
    });
  });

  test('homework mode with no pending assignments renders empty dropdown state', async () => {
    mockApi.getPendingAssignments.mockResolvedValue([]);
    mockApi.getCoursesForClassStudent.mockResolvedValue([]);
    const { container } = render(<DropdownMenu syncWithLearningPath={false} />);
    await waitFor(() => {
      expect(
        container.querySelector('.dropdownmenu-dropdown-label'),
      ).toBeNull();
    });
  });

  test('homework mode falls back to class courses when no pending assignments remain', async () => {
    mockApi.getPendingAssignments.mockResolvedValue([]);
    mockApi.getCoursesForClassStudent.mockResolvedValue([
      { id: 'c1', name: 'Grade Math', code: 'MTH' },
      { id: 'c2', name: 'Grade Science', code: 'SCI' },
    ]);
    mockApi.getCourse.mockImplementation((id: string) => {
      if (id === 'c1')
        return Promise.resolve({ id, name: 'Grade Math', code: 'MTH' });
      if (id === 'c2')
        return Promise.resolve({ id, name: 'Grade Science', code: 'SCI' });
      return Promise.resolve(null);
    });

    render(<DropdownMenu syncWithLearningPath={false} />);

    await waitFor(() => {
      expect(screen.getByText('Grade Math')).toBeInTheDocument();
    });
  });

  test('homework mode excludes courses that only have stale pending assignments', async () => {
    mockApi.getPendingAssignments.mockResolvedValue([
      {
        id: 'a-kannada',
        course_id: 'kannada',
        type: 'assignment',
        lesson_id: 'stale-lesson',
      },
      {
        id: 'a-math',
        course_id: 'math',
        type: 'assignment',
        lesson_id: 'math-lesson',
      },
    ]);
    mockApi.getLesson.mockImplementation((lessonId: string) => {
      if (lessonId === 'stale-lesson') return Promise.resolve(undefined);
      return Promise.resolve({ id: lessonId, subject_id: 'math' });
    });
    mockApi.getCourse.mockImplementation((id: string) => {
      if (id === 'math')
        return Promise.resolve({ id, name: 'Grade Math', code: 'MTH' });
      if (id === 'kannada')
        return Promise.resolve({ id, name: 'Kannada', code: 'KAN' });
      return Promise.resolve(null);
    });

    render(<DropdownMenu syncWithLearningPath={false} />);

    await waitFor(() => {
      expect(screen.getByText('Grade Math')).toBeInTheDocument();
      expect(screen.queryByText('Kannada')).not.toBeInTheDocument();
    });
  });

  test('does not select another course when selectedSubject has no match', async () => {
    primeHomeworkCourses();
    const { container } = render(
      <DropdownMenu syncWithLearningPath={false} selectedSubject="unknown" />,
    );
    await screen.findByText('Math');
    expect(container.querySelector('.dropdownmenu-menu-selected')).toBeNull();
  });

  test('learning-path mode without learning_path does not crash', async () => {
    const spy = jest.spyOn(logger, 'error').mockImplementation(() => {});
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'stu-1',
      learning_path: null,
    });
    render(<DropdownMenu syncWithLearningPath={true} />);

    await waitFor(() => {
      expect(spy).toHaveBeenCalled();
    });
    spy.mockRestore();
  });

  test('homework mode selection does not update learning path', async () => {
    primeHomeworkCourses();
    const { container } = render(<DropdownMenu syncWithLearningPath={false} />);
    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    if (dropdown) fireEvent.click(dropdown);
    fireEvent.click(await screen.findByText('Science'));

    expect(mockApi.updateLearningPath).not.toHaveBeenCalled();
    expect(Util.setCurrentStudent).not.toHaveBeenCalled();
  });

  test('calls onCourseChange only in learning-path mode', async () => {
    primeHomeworkCourses();
    const onCourseChange = jest.fn();
    const { container } = render(
      <DropdownMenu
        syncWithLearningPath={false}
        onCourseChange={onCourseChange}
      />,
    );
    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    if (dropdown) fireEvent.click(dropdown);
    fireEvent.click(await screen.findByText('Science'));
    expect(onCourseChange).not.toHaveBeenCalled();
  });

  test('learning-path mode logs pathway event payload with course ids', async () => {
    mockApi.getCourse.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        name: id === 'c1' ? 'Grade Math' : 'Grade Science',
        code: id,
      }),
    );
    const { container } = render(<DropdownMenu />);
    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    if (dropdown) fireEvent.click(dropdown);
    fireEvent.click(await screen.findByText('Science'));

    await waitFor(() => {
      expect(Util.logEvent).toHaveBeenCalledWith(
        EVENTS.PATHWAY_COURSE_CHANGED,
        expect.objectContaining({
          prev_course_id: 'c1',
          current_course_id: 'c2',
        }),
      );
    });
  });

  test('gracefully handles handleSelect errors', async () => {
    const spy = jest.spyOn(logger, 'error').mockImplementation(() => {});
    mockApi.getCourse.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        name: id === 'c1' ? 'Grade Math' : 'Grade Science',
        code: id,
      }),
    );
    mockApi.updateLearningPath.mockRejectedValue(new Error('save-fail'));
    const { container } = render(<DropdownMenu />);
    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    if (dropdown) fireEvent.click(dropdown);
    fireEvent.click(await screen.findByText('Science'));
    await waitFor(() => {
      expect(spy).toHaveBeenCalled();
    });
    spy.mockRestore();
  });

  test('dropdown expands when hideArrow is false', async () => {
    primeHomeworkCourses();
    const { container } = render(<DropdownMenu syncWithLearningPath={false} />);
    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    expect(dropdown?.className).not.toContain('dropdownmenu-expanded');
    if (dropdown) fireEvent.click(dropdown);
    await waitFor(() => {
      expect(dropdown?.className).toContain('dropdownmenu-expanded');
    });
  });

  test('shows truncated second word of course names in expanded list', async () => {
    primeHomeworkCourses();
    const { container } = render(<DropdownMenu syncWithLearningPath={false} />);
    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    if (dropdown) fireEvent.click(dropdown);
    await waitFor(() => {
      expect(screen.getByText('Math')).toBeInTheDocument();
      expect(screen.getByText('Science')).toBeInTheDocument();
    });
  });

  test('learning-path mode preselects course from currentCourseIndex (post-completion switch)', async () => {
    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'stu-1',
      learning_path: JSON.stringify({
        courses: {
          currentCourseIndex: 1,
          courseList: [
            {
              course_id: 'c1',
              path_id: 'p1',
              path: [{ lesson_id: 'l1', isPlayed: true }],
            },
            {
              course_id: 'c2',
              path_id: 'p2',
              path: [{ lesson_id: 'l2', isPlayed: false }],
            },
          ],
        },
      }),
    });
    mockApi.getCourse.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        name: id === 'c1' ? 'Grade Math' : 'Grade Science',
        code: id,
      }),
    );

    render(<DropdownMenu syncWithLearningPath={true} />);
    await waitFor(() => {
      expect(screen.getByText('Grade Science')).toBeInTheDocument();
    });
  });

  test('learning-path mode resyncs selected course when COURSE_CHANGED fires', async () => {
    mockApi.getCourse.mockImplementation((id: string) =>
      Promise.resolve({
        id,
        name: id === 'c1' ? 'Grade Math' : 'Grade Science',
        code: id,
      }),
    );

    render(<DropdownMenu syncWithLearningPath={true} />);

    await screen.findByText('Grade Math');

    (Util.getCurrentStudent as jest.Mock).mockReturnValue({
      id: 'stu-1',
      learning_path: JSON.stringify({
        courses: {
          currentCourseIndex: 1,
          courseList: [
            {
              course_id: 'c1',
              path_id: 'p1',
              path: [{ lesson_id: 'l1', isPlayed: true }],
            },
            {
              course_id: 'c2',
              path_id: 'p2',
              path: [{ lesson_id: 'l2', isPlayed: false }],
            },
          ],
        },
      }),
    });

    fireEvent(window, new Event(COURSE_CHANGED));

    await waitFor(() => {
      expect(screen.getByText('Grade Science')).toBeInTheDocument();
    });
  });

  test('dropdown options enter open/scrollable state when expanded', async () => {
    primeHomeworkCourses();
    const { container } = render(<DropdownMenu syncWithLearningPath={false} />);
    await screen.findByText('Grade Math');
    const dropdown = container.querySelector(
      '.dropdownmenu-dropdown-container',
    );
    if (dropdown) fireEvent.click(dropdown);

    await waitFor(() => {
      const options = container.querySelector('.dropdownmenu-dropdown-items');
      expect(options?.className).toContain('dropdownmenu-open');
      expect(options?.getAttribute('aria-hidden')).toBe('false');
    });
  });
});
