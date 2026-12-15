import { IonContent, IonPage } from '@ionic/react';
import { FC, useEffect, useState } from 'react';
import { ServiceConfig } from '../services/ServiceConfig';
import { useHistory } from 'react-router';
import {
  GENERIC_POP_UP,
  IS_REWARD_FEATURE_ON,
  LESSONS_PLAYED_COUNT,
  PAGES,
  SOURCE,
  TableTypes,
} from '../common/constants';
import './LiveQuizGame.css';
import LiveQuizCountdownTimer from '../components/liveQuiz/LiveQuizCountdownTimer';
import LiveQuizQuestion from '../components/liveQuiz/LiveQuizQuestion';
import LiveQuiz from '../models/LiveQuiz';
import LiveQuizHeader from '../components/liveQuiz/LiveQuizHeader';
import { useOnlineOfflineErrorMessageHandler } from '../common/onlineOfflineErrorMessageHandler';
import ScoreCard from '../components/scorecards/ScoreCard';
import { Util } from '../utility/util';
import { t } from 'i18next';
import { Capacitor } from '@capacitor/core';
import PopupManager from '../components/GenericPopUp/GenericPopUpManager';
import { useFeatureValue } from '@growthbook/growthbook-react';
import { getAppSearchParams } from '../utility/routerLocation';
import { parsePath } from 'history';
import { PopupConfig } from '../components/GenericPopUp/GenericPopUpType';
import { preparePathwayReturnScene } from '../components/pathwayReturnScene';
import { v4 as uuidv4 } from 'uuid';

const LiveQuizGame: FC = () => {
  const api = ServiceConfig.getI().apiHandler;
  const history = useHistory();
  const urlSearchParams = getAppSearchParams();
  const paramLiveRoomId = urlSearchParams.get('liveRoomId');
  const [roomDoc, setRoomDoc] = useState<TableTypes<'live_quiz_room'>>();
  const [isTimeOut, setIsTimeOut] = useState(false);
  const [liveQuizConfig, setLiveQuizConfig] = useState<LiveQuiz>();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>();
  const [remainingTime, setRemainingTime] = useState<number>();
  const [showAnswer, setShowAnswer] = useState(false);
  const [lesson, setLesson] = useState<TableTypes<'lesson'>>();
  const { presentToast } = useOnlineOfflineErrorMessageHandler();
  const paramLessonId = urlSearchParams.get('lessonId');
  const [showDialogBox, setShowDialogBox] = useState<boolean>(false);
  const [showScoreCard, setShowScoreCard] = useState<boolean>(false);
  const state = history.location.state as any;
  const [quizData, setQuizData] = useState<any>();
  const [scoreData, setScoreData] = useState<any>();
  let initialCount = Number(localStorage.getItem(LESSONS_PLAYED_COUNT)) || 0;
  // Check if the game was played from `learning_pathway`
  const learning_path: boolean = state?.learning_path ?? false;
  const isReward: boolean = state?.reward ?? false;
  const source: SOURCE =
    state?.source ??
    (learning_path
      ? state?.is_assessment
        ? SOURCE.INITIAL_ASSESSMENT
        : SOURCE.LEARNING_PATHWAY_HOME_NO_PAL
      : SOURCE.SUBJECT_PAGE);
  const shouldShowDailyRewardProgressRow =
    localStorage.getItem(IS_REWARD_FEATURE_ON) === 'true';
  const shouldShowScoreCardProgressRows = [
    SOURCE.LEARNING_PATHWAY_HOMEWORK,
    SOURCE.LEARNING_PATHWAY_HOME_NO_PAL,
    SOURCE.LEARNING_PATHWAY_HOME_PAL,
    SOURCE.INITIAL_ASSESSMENT,
  ].includes(source);
  const popupConfig = useFeatureValue<PopupConfig | null>(GENERIC_POP_UP, null);

  useEffect(() => {
    if (!paramLiveRoomId && !paramLessonId) {
      history.replace(PAGES.HOME);
      return;
    }
    if (paramLiveRoomId) {
      api.liveQuizListener(paramLiveRoomId, handleRoomChange);
      return () => {
        api.removeLiveQuizChannel();
      };
    }
  }, []);

  useEffect(() => {
    const courseId = state?.courseId;
    const lessonData = state?.lesson ? JSON.parse(state.lesson) : undefined;
    setLesson(lessonData);

    if (lessonData && courseId) {
      const quizData = {
        lessonid: lessonData.id,
        chapterId: lessonData.chapter_id,
        courseId: courseId,
      };
      setQuizData(quizData);
    }
  }, [paramLessonId]);

  const handleRoomChange = async (
    roomDoc: TableTypes<'live_quiz_room'> | undefined,
  ) => {
    if (!roomDoc) {
      presentToast({
        message: `Device is offline. Cannot join live quiz`,
        color: 'danger',
        duration: 10000,
        position: 'bottom',
        buttons: [
          {
            text: 'Dismiss',
            role: 'cancel',
          },
        ],
      });
      history.replace(PAGES.LIVE_QUIZ);
      return;
    } else {
      setRoomDoc(roomDoc);
      if (roomDoc?.lesson_id) {
        getLesson(roomDoc.lesson_id);
      }
    }
  };
  const getLesson = async (lessonId: string) => {
    const lessonDoc = await api.getLesson(lessonId);
    if (lessonDoc) setLesson(lessonDoc);
  };
  const handleQuizEnd = () => {
    setShowScoreCard(true);
    setShowDialogBox(true);

    if (popupConfig) {
      PopupManager.onGameComplete(popupConfig);
    }
  };

  const push = () => {
    if (state?.learning_path || state?.isHomework) {
      preparePathwayReturnScene(
        state.isHomework ? 'homework' : 'learning',
        Util.getCurrentStudent()?.id,
      );
    }
    const urlParams = getAppSearchParams();
    const fromPath: string = state?.from ?? PAGES.HOME;
    const returnState = {
      ...(state?.returnState ?? state),
      fromLiveQuiz: true,
      ...(state?.learning_path || state?.isHomework
        ? { pathwayUnlockPending: true, pathwayReturnVisitId: uuidv4() }
        : {}),
    };
    if (Capacitor.isNativePlatform()) {
      history.replace({
        ...parsePath(fromPath + '&isReload=false'),
        state: returnState,
      });
    } else if (urlParams.get('isReload')) {
      const separator = fromPath.includes('?') ? '&' : '?';
      history.replace({
        ...parsePath(`${fromPath}${separator}isReload=true`),
        state: returnState,
      });
    } else {
      history.replace({ ...parsePath(fromPath), state: returnState });
    }
  };

  const saveLikedStatus = async () => {
    const api = ServiceConfig.getI().apiHandler;
    const currentStudent = api.currentStudent!;
    await api.updateFavoriteLesson(currentStudent.id, lesson?.id ?? '');
  };

  return (
    <IonPage>
      {paramLessonId ? (
        <div className="live-quiz-container">
          <div className="live-quiz-top-div"></div>
          <div className="live-quiz-center-div">
            {paramLessonId && quizData && (
              <LiveQuizQuestion
                lessonId={paramLessonId}
                lesson={lesson}
                quizData={quizData}
                isTimeOut={true}
                onNewQuestionChange={(newQuestionIndex) => {
                  setCurrentQuestionIndex(newQuestionIndex);
                }}
                onRemainingTimeChange={setRemainingTime}
                onShowAnswer={setShowAnswer}
                showQuiz={true}
                onConfigLoaded={setLiveQuizConfig}
                onTotalScoreChange={(scoreData) => {
                  setScoreData(scoreData);
                }}
                onQuizEnd={handleQuizEnd}
                isLearningPathway={learning_path}
                isReward={isReward}
                source={source}
              />
            )}
          </div>
          <IonContent>
            {showScoreCard ? (
              <ScoreCard
                score={scoreData ?? 0}
                message={t('You Completed the Lesson:')}
                showDialogBox={showDialogBox}
                lessonName={lesson?.name ?? ''}
                noText={t('Continue Playing')}
                handleClose={() => setShowDialogBox(true)}
                progressContext={
                  shouldShowScoreCardProgressRows
                    ? {
                        completedCourseId: state?.courseId,
                        completedLessonId:
                          lesson?.id ?? paramLessonId ?? undefined,
                        animateDailyReward: Boolean(state?.reward),
                        showDailyReward: shouldShowDailyRewardProgressRow,
                      }
                    : undefined
                }
                showProgressRows={shouldShowScoreCardProgressRows}
                variant="progress"
                onContinueButtonClicked={() => {
                  setShowDialogBox(false);
                  if (initialCount >= 5) {
                    Util.showInAppReview();
                    initialCount = 0;
                    localStorage.setItem(
                      LESSONS_PLAYED_COUNT,
                      initialCount.toString(),
                    );
                  }
                  push();
                }}
              />
            ) : null}
          </IonContent>
        </div>
      ) : (
        <div className="live-quiz-container">
          <div className="live-quiz-top-div">
            {roomDoc && (
              <LiveQuizHeader
                roomDoc={roomDoc}
                currentQuestionIndex={currentQuestionIndex}
                remainingTime={remainingTime}
                showAnswer={showAnswer}
                currentQuestion={
                  currentQuestionIndex != null
                    ? liveQuizConfig?.data[currentQuestionIndex].question
                    : undefined
                }
              />
            )}
          </div>
          <div className="live-quiz-center-div">
            {roomDoc && !isTimeOut && (
              <LiveQuizCountdownTimer
                startsAt={new Date(roomDoc.starts_at)}
                onTimeOut={() => {
                  setIsTimeOut(true);
                }}
              />
            )}
            {roomDoc && lesson && (
              <LiveQuizQuestion
                roomDoc={roomDoc}
                isTimeOut={isTimeOut}
                onNewQuestionChange={(newQuestionIndex) => {
                  setCurrentQuestionIndex(newQuestionIndex);
                }}
                onRemainingTimeChange={setRemainingTime}
                onShowAnswer={setShowAnswer}
                showQuiz={isTimeOut}
                onConfigLoaded={setLiveQuizConfig}
                cocosLessonId={lesson?.cocos_lesson_id}
                onQuizEnd={() => {
                  history.replace(
                    PAGES.LIVE_QUIZ_ROOM_RESULT +
                      '?liveRoomId=' +
                      paramLiveRoomId,
                  );
                }}
                source={state?.source ?? SOURCE.LIVE_QUIZ_ROOM}
              />
            )}
          </div>
        </div>
      )}
    </IonPage>
  );
};

export default LiveQuizGame;
