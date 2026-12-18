import { lazy as reactLazy } from 'react';
import { recoverRouteChunkFailure } from '../startup/webChunkRecovery';

const lazy: typeof reactLazy = (load) =>
  reactLazy(() =>
    load().catch((error) => {
      recoverRouteChunkFailure();
      throw error;
    }),
  );

export const Home = lazy(() => import('../pages/Home'));
export const End = lazy(() =>
  import('../pages/End').then(({ End }) => ({ default: End })),
);
export const Profile = lazy(() => import('../pages/Profile'));
export const Parent = lazy(() => import('../pages/Parent'));
export const DisplayStudents = lazy(() => import('../pages/DisplayStudents'));
export const DisplaySubjects = lazy(() => import('../pages/DisplaySubjects'));
export const AddCourses = lazy(() => import('../pages/AddCourses'));
export const StudentProgress = lazy(() => import('../pages/StudentProgress'));
export const SearchLesson = lazy(() => import('../pages/SearchLesson'));
export const Leaderboard = lazy(() => import('../pages/Leaderboard'));
export const SelectMode = lazy(() => import('../pages/SelectMode'));
export const TermsAndConditions = lazy(
  () => import('../pages/TermsAndConditions'),
);
export const DisplayChapters = lazy(() => import('../pages/DisplayChapters'));
export const LiveQuizRoom = lazy(() => import('../pages/LiveQuizRoom'));
export const LiveQuizGame = lazy(() => import('../pages/LiveQuizGame'));
export const LiveQuizRoomResult = lazy(
  () => import('../pages/LiveQuizRoomResult'),
);
export const LiveQuizLeaderBoard = lazy(
  () => import('../pages/LiveQuizLeaderBoard'),
);
let playerRegistration: Promise<void> | undefined;

export const ensureLidoPlayerRegistered = (): Promise<void> => {
  if (customElements.get('lido-standalone')) return Promise.resolve();
  playerRegistration ??= import('lido-standalone/loader')
    .then(async ({ defineCustomElements }) => {
      if (!customElements.get('lido-standalone')) defineCustomElements(window);
      await customElements.whenDefined('lido-standalone');
    })
    .catch((error) => {
      playerRegistration = undefined;
      throw error;
    });
  return playerRegistration;
};

export const LidoPlayer = lazy(async () => {
  const [player] = await Promise.all([
    import('../pages/LidoPlayer'),
    ensureLidoPlayerRegistered(),
  ]);
  return player;
});
export const UploadPage = lazy(() => import('../ops-console/pages/UploadPage'));
export const SidebarPage = lazy(
  () => import('../ops-console/pages/SidebarPage'),
);
export const ResetPassword = lazy(() => import('../pages/ResetPassword'));
export const DisplayClasses = lazy(
  () => import('../teachers-module/pages/DisplayClasses'),
);
export const LessonDetails = lazy(
  () => import('../teachers-module/pages/LessonDetails'),
);
export const ShowStudentsInAssignmentPage = lazy(
  () => import('../teachers-module/pages/ShowStudentsInAssignmentPage'),
);
export const ReqEditSchool = lazy(
  () => import('../teachers-module/pages/ReqEditSchool'),
);
export const StudentProfile = lazy(
  () => import('../teachers-module/pages/StudentProfile'),
);
export const AddStudent = lazy(
  () => import('../teachers-module/pages/AddStudent'),
);
export const UserProfile = lazy(
  () => import('../teachers-module/pages/UserProfile'),
);
export const SubjectSelection = lazy(
  () => import('../teachers-module/pages/SubjectSelection'),
);
export const DisplaySchools = lazy(
  () => import('../teachers-module/pages/DisplaySchools'),
);
export const StudentReport = lazy(
  () => import('../teachers-module/pages/StudentReport'),
);
export const ManageSchools = lazy(
  () => import('../teachers-module/pages/ManageSchools'),
);
export const SchoolProfile = lazy(
  () => import('../teachers-module/pages/SchoolProfile'),
);
export const ManageClass = lazy(
  () => import('../teachers-module/pages/ManageClass'),
);
export const DashBoardDetails = lazy(
  () => import('../teachers-module/pages/DashBoardDetails'),
);
export const EditClass = lazy(
  () => import('../teachers-module/pages/EditClass'),
);
export const ClassProfile = lazy(
  () => import('../teachers-module/pages/ClassProfile'),
);
export const ShowChapters = lazy(
  () => import('../teachers-module/pages/ShowChapters'),
);
export const SearchLessons = lazy(
  () => import('../teachers-module/pages/SearchLessons'),
);
export const HomePage = lazy(() => import('../teachers-module/pages/HomePage'));
export const TeacherLibraryAssignments = lazy(
  () => import('../teachers-module/pages/TeacherLibraryAssignments'),
);
export const ClassUsers = lazy(
  () => import('../teachers-module/pages/ClassUsers'),
);
export const AddTeacher = lazy(
  () => import('../teachers-module/pages/AddTeacher'),
);
export const TeacherProfile = lazy(
  () => import('../teachers-module/pages/TeacherProfile'),
);
export const SchoolUsers = lazy(
  () => import('../teachers-module/pages/SchoolUsers'),
);
export const AddSchoolUser = lazy(
  () => import('../teachers-module/pages/AddSchoolUser'),
);
export const ProgramsPage = lazy(
  () => import('../ops-console/pages/ProgramPage'),
);
export const SchoolList = lazy(() => import('../ops-console/pages/SchoolList'));
export const LoginScreen = lazy(() => import('../pages/LoginScreen'));
export const ProfileDetails = lazy(
  () => import('../components/profileDetails/ProfileDetails'),
);
export const RequestList = lazy(
  () => import('../ops-console/pages/RequestList'),
);
export const AddTeacherName = lazy(
  () => import('../teachers-module/pages/AddTeacherName'),
);
export const SearchSchool = lazy(
  () => import('../teachers-module/pages/SearchSchool'),
);
export const JoinSchool = lazy(() => import('../pages/JoinSchool'));
export const CreateSchool = lazy(
  () => import('../teachers-module/pages/CreateSchool'),
);
export const ScanRedirect = lazy(
  () =>
    import('../teachers-module/components/homePage/assignment/ScanRedirect'),
);
export const ColoringBoard = lazy(
  () => import('../components/coloring/ColoringBoard'),
);
export const PostSuccess = lazy(
  () => import('../teachers-module/pages/PostSuccess'),
);
export const QRAssignments = lazy(
  () =>
    import('../teachers-module/components/homePage/assignment/QRAssignments'),
);
export const TeacherRecommendedAssignments = lazy(
  () =>
    import('../teachers-module/components/homePage/assignment/TeacherRecommendedAssignments'),
);
export const StreakPage = lazy(
  () => import('../teachers-module/components/streakComponent/streakPage'),
);
export const StickerBook = lazy(() => import('../pages/StickerBook'));
export const KidsAppLocation = lazy(
  () => import('../teachers-module/pages/KidsAppLocation'),
);
