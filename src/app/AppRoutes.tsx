import { Suspense, useEffect, useRef } from 'react';
import { Redirect, Route, Switch, useHistory } from 'react-router-dom';
import { HOME_SUBJECT_BUTTON_ENABLED, PAGES } from '../common/constants';
import { useFeatureValue } from '@growthbook/growthbook-react';
import ProtectedRoute from '../ProtectedRoute';
import HotUpdate from '../pages/HotUpdate';
import * as LazyPages from './AppRouteComponents';
import {
  RouteLoadingFallback,
  type RouteLocation,
} from './RouteLoadingFallback';
import RouteLoadErrorBoundary from './RouteLoadErrorBoundary';
// The shared dropdown stylesheet must load with the app shell. When it arrives
// with a lazy route, its legacy font rules can override MUI's injected styles.
import '../components/DropDown.css';

export const DisplaySubjectsRoute = () => {
  const showHomeSubjectButton = useFeatureValue<boolean>(
    HOME_SUBJECT_BUTTON_ENABLED,
    true,
  );
  return showHomeSubjectButton ? (
    <LazyPages.DisplaySubjects />
  ) : (
    <Redirect to={PAGES.HOME} />
  );
};

const RouteSwitch = () => (
  <Switch>
    <Route path={PAGES.ROOT} exact={true}>
      <HotUpdate />
    </Route>
    <Route path={PAGES.APP_UPDATE} exact={true}>
      <HotUpdate />
    </Route>
    <Route path={PAGES.RESET_PASSWORD} exact={true}>
      <LazyPages.ResetPassword />
    </Route>
    <ProtectedRoute path={PAGES.HOME} exact={true}>
      <LazyPages.Home />
    </ProtectedRoute>
    <Route path={PAGES.LOGIN} exact={true}>
      <LazyPages.LoginScreen />
    </Route>
    <ProtectedRoute path={PAGES.LIDO_PLAYER} exact={true}>
      <LazyPages.LidoPlayer />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.END} exact={true}>
      <LazyPages.End />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.PROFILE} exact={true}>
      <LazyPages.Profile />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.PARENT} exact={true}>
      <LazyPages.Parent />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.QR_ASSIGNMENTS} exact={true}>
      <LazyPages.QRAssignments />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.CREATE_STUDENT} exact={true}>
      <LazyPages.ProfileDetails />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.EDIT_STUDENT} exact={true}>
      <LazyPages.ProfileDetails />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.DISPLAY_STUDENT} exact={true}>
      <LazyPages.DisplayStudents />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.DISPLAY_SUBJECTS} exact={true}>
      <DisplaySubjectsRoute />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.ADD_SUBJECTS} exact={true}>
      <LazyPages.AddCourses />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.DISPLAY_CHAPTERS} exact={true}>
      <LazyPages.DisplayChapters />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.STUDENT_PROGRESS} exact={true}>
      <LazyPages.StudentProgress />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SEARCH} exact={true}>
      <LazyPages.SearchLesson />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.LEADERBOARD} exact={true}>
      <LazyPages.Leaderboard />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.ASSIGNMENT} exact={true}>
      <LazyPages.Home />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.LIVE_QUIZ} exact={true}>
      <LazyPages.Home />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.JOIN_CLASS} exact={true}>
      <LazyPages.Home />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.JOIN_SCHOOL} exact={true}>
      <LazyPages.JoinSchool />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.CREATE_SCHOOL} exact={true}>
      <LazyPages.CreateSchool />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SELECT_MODE} exact={true}>
      <LazyPages.SelectMode />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.STUDENT_PROFILE} exact={true}>
      <LazyPages.StudentProfile />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.ADD_STUDENT} exact={true}>
      <LazyPages.AddStudent />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.USER_PROFILE} exact={true}>
      <LazyPages.UserProfile />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.ADD_TEACHER_NAME} exact={true}>
      <LazyPages.AddTeacherName />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SUBJECTS_PAGE} exact={true}>
      <LazyPages.SubjectSelection />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.LIVE_QUIZ_JOIN} exact={true}>
      <LazyPages.LiveQuizRoom />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.LIVE_QUIZ_GAME} exact={true}>
      <LazyPages.LiveQuizGame />
    </ProtectedRoute>
    <Route path={PAGES.TERMS_AND_CONDITIONS} exact={true}>
      <LazyPages.TermsAndConditions />
    </Route>
    <ProtectedRoute path={PAGES.LIVE_QUIZ_ROOM_RESULT} exact={true}>
      <LazyPages.LiveQuizRoomResult />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.LIVE_QUIZ_LEADERBOARD} exact={true}>
      <LazyPages.LiveQuizLeaderBoard />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.DISPLAY_SCHOOLS} exact={true}>
      <LazyPages.DisplaySchools />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.KIDS_APP_LOCATION} exact={true}>
      <LazyPages.KidsAppLocation />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SEARCH_SCHOOL} exact={true}>
      <LazyPages.SearchSchool />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.STUDENT_REPORT} exact={true}>
      <LazyPages.StudentReport />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.DISPLAY_CLASSES} exact={true}>
      <LazyPages.DisplayClasses />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.MANAGE_SCHOOL} exact={true}>
      <LazyPages.ManageSchools />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SCHOOL_PROFILE} exact={true}>
      <LazyPages.SchoolProfile />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.COLORING_BOARD} exact={true}>
      <LazyPages.ColoringBoard />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.STICKER_BOOK} exact={true}>
      <LazyPages.StickerBook />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.REQ_ADD_SCHOOL} exact={true}>
      <LazyPages.ReqEditSchool />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SCAN_REDIRECT}>
      <LazyPages.ScanRedirect />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.MANAGE_CLASS} exact={true}>
      <LazyPages.ManageClass />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.REQ_EDIT_SCHOOL} exact={true}>
      <LazyPages.ReqEditSchool />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.DASHBOARD_DETAILS} exact={true}>
      <LazyPages.DashBoardDetails />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.ADD_CLASS} exact={true}>
      <LazyPages.EditClass />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.CLASS_PROFILE} exact={true}>
      <LazyPages.ClassProfile />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SHOW_CHAPTERS} exact={true}>
      <LazyPages.ShowChapters />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SEARCH_LESSON} exact={true}>
      <LazyPages.SearchLessons />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.LESSON_DETAILS} exact={true}>
      <LazyPages.LessonDetails />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.HOME_PAGE} exact={true}>
      <LazyPages.HomePage />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.STREAK_PAGE} exact={true}>
      <LazyPages.StreakPage />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.TEACHER_ASSIGNMENT} exact={true}>
      <LazyPages.TeacherLibraryAssignments />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.POST_SUCCESS} exact={true}>
      <LazyPages.PostSuccess />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.CLASS_USERS} exact={true}>
      <LazyPages.ClassUsers />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.EDIT_CLASS} exact={true}>
      <LazyPages.EditClass />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SCHOOL_LIST} exact={true}>
      <LazyPages.SchoolList />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.TEACHER_RECOMMENDED_ASSIGNMENTS} exact={true}>
      <LazyPages.TeacherRecommendedAssignments />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SHOW_STUDENTS_IN_ASSIGNED_PAGE} exact={true}>
      <LazyPages.ShowStudentsInAssignmentPage />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.ADD_TEACHER} exact={true}>
      <LazyPages.AddTeacher />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.TEACHER_PROFILE} exact={true}>
      <LazyPages.TeacherProfile />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SCHOOL_USERS} exact={true}>
      <LazyPages.SchoolUsers />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.ADD_PRINCIPAL} exact={true}>
      <LazyPages.AddSchoolUser />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.ADD_COORDINATOR} exact={true}>
      <LazyPages.AddSchoolUser />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.ADD_SPONSOR} exact={true}>
      <LazyPages.AddSchoolUser />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.UPLOAD_PAGE} exact={true}>
      <LazyPages.UploadPage />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.PROGRAM_PAGE} exact={true}>
      <LazyPages.ProgramsPage />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.REQUEST_LIST} exact={true}>
      <LazyPages.RequestList />
    </ProtectedRoute>
    <ProtectedRoute path={PAGES.SIDEBAR_PAGE}>
      <LazyPages.SidebarPage />
    </ProtectedRoute>
  </Switch>
);

const AppRoutes = () => {
  const history = useHistory();
  const previousLocation = useRef<RouteLocation | null>(null);
  const lastLocation = useRef<RouteLocation>(history.location);

  useEffect(
    () =>
      history.listen((location) => {
        previousLocation.current = lastLocation.current;
        lastLocation.current = location;
      }),
    [history],
  );

  return (
    <RouteLoadErrorBoundary previousLocation={previousLocation.current}>
      <Suspense
        fallback={
          <RouteLoadingFallback previousLocation={previousLocation.current} />
        }
      >
        <RouteSwitch />
      </Suspense>
    </RouteLoadErrorBoundary>
  );
};

export default AppRoutes;
