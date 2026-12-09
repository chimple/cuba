import { getDailyRewardClaimedEvent } from '../../../analytics/rewardEvents';
import {
  LATEST_STARS,
  MUTATE_TYPES,
  RESULT_STATUS,
  REWARD_LESSON,
  SOURCE,
  STUDENT_RESULT,
  TABLES,
  TableTypes,
} from '../../../common/constants';
import { store } from '../../../redux/store';
import logger from '../../../utility/logger';
import { Util } from '../../../utility/util';
import { v4 as uuidv4 } from 'uuid';
import { SqliteApiCourseMedia } from './SqliteApi.course.media';
import { SqliteApi } from '../SqliteApi';
import {
  getFailedPathwayResults,
  removeFailedPathwayResult,
  saveFailedPathwayResult,
} from '../../../utility/localLessonProgress';

export class SqliteApiResultsResultUpdates extends SqliteApiCourseMedia {
  [key: string]: any;
  async updateResult(
    student: TableTypes<'user'>,
    courseId: string | undefined,
    lessonId: string,
    score: number,
    correctMoves: number,
    wrongMoves: number,
    timeSpent: number,
    assignmentId: string | undefined,
    chapterId: string,
    classId: string | undefined,
    schoolId: string | undefined,
    isImediateSync: boolean = false,
    isHomework: boolean = false,
    skill_id?: string | undefined,
    skill_ability?: number | undefined,
    outcome_id?: string | undefined,
    outcome_ability?: number | undefined,
    competency_id?: string | undefined,
    competency_ability?: number | undefined,
    domain_id?: string | undefined,
    domain_ability?: number | undefined,
    subject_id?: string | undefined,
    subject_ability?: number | undefined,
    activities_scores?: string | undefined,
    user_id?: string | undefined,
    status?: RESULT_STATUS | null,
    source?: SOURCE | null,
  ): Promise<TableTypes<'result'>> {
    const normalizedTimeSpent = Number.isFinite(Number(timeSpent))
      ? Math.round(Number(timeSpent))
      : 0;
    let resultId = uuidv4();
    let isDuplicate = true;
    while (isDuplicate) {
      const check = await this.executeQuery(
        `SELECT id FROM result WHERE id = ? LIMIT 1`,
        [resultId],
      );
      if (!check?.values || check.values.length === 0) {
        isDuplicate = false;
      } else {
        resultId = uuidv4(); // now this won't throw error
      }
    }
    const newResult: TableTypes<'result'> = {
      id: resultId,
      assignment_id: assignmentId ?? null,
      correct_moves: correctMoves,
      lesson_id: lessonId,
      school_id: schoolId ?? null,
      score: score,
      student_id: student.id,
      time_spent: normalizedTimeSpent,
      wrong_moves: wrongMoves,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      is_deleted: false,
      chapter_id: chapterId,
      course_id: courseId ?? null,
      class_id: classId ?? null,
      firebase_id: null,
      is_firebase: null,
      skill_id: skill_id ?? null,
      skill_ability: skill_ability ?? null,
      outcome_id: outcome_id ?? null,
      outcome_ability: outcome_ability ?? null,
      competency_id: competency_id ?? null,
      competency_ability: competency_ability ?? null,
      domain_id: domain_id ?? null,
      domain_ability: domain_ability ?? null,
      subject_id: subject_id ?? null,
      subject_ability: subject_ability ?? null,
      activities_scores: activities_scores ?? null,
      user_id: user_id ?? null,
      status: (status ?? null) as TableTypes<'result'>['status'],
      source: source ?? null,
    };
    const resultInserted = await this.insertResultRow(newResult)
      .then(() => true)
      .catch((error: unknown) => {
        if (!saveFailedPathwayResult(student.id, source, courseId, newResult)) {
          throw error;
        }
        logger.error(
          '[Pathway] SQLite result insert failed; saved complete result locally for pathway completion recovery',
          error,
        );
        return false;
      });
    // ⭐ reward update
    const currentUser = await this.getUserByDocId(student.id);
    const rewardLesson = sessionStorage.getItem(REWARD_LESSON);
    let newReward: { reward_id: string; timestamp: string } | null = null;
    let currentUserReward: { reward_id: string; timestamp: string } | null =
      null;

    if (rewardLesson == 'true' && currentUser) {
      sessionStorage.removeItem(REWARD_LESSON);

      const todaysReward = await Util.fetchTodaysReward();
      const todaysTimestamp = new Date().toISOString();

      currentUserReward = currentUser.reward
        ? JSON.parse(currentUser.reward as string)
        : null;

      if (todaysReward) {
        const alreadyGiven =
          currentUserReward &&
          currentUserReward.reward_id === todaysReward.id &&
          new Date(currentUserReward.timestamp).toISOString().split('T')[0] ===
            todaysTimestamp.split('T')[0];

        if (!alreadyGiven) {
          newReward = {
            reward_id: todaysReward.id,
            timestamp: todaysTimestamp,
          };
        }
      }
    }
    const lesson = await this.getLesson(lessonId);

    const isAssessment = lesson?.plugin_type === 'lido_assessment';

    let starsEarned = 0;
    if (isAssessment) {
      const assessmentKey = `assessment_star_state_${student.id}_${lessonId}`;
      const awarded = sessionStorage.getItem(assessmentKey) === 'true';
      if (!awarded) {
        starsEarned = 3;
        sessionStorage.setItem(assessmentKey, 'true');
      }
    } else {
      if (score > 25) starsEarned++;
      if (score > 50) starsEarned++;
      if (score > 75) starsEarned++;
    }

    if (starsEarned > 0) {
      const latestStarsKey = LATEST_STARS(student.id);
      const currentLocalStars = parseInt(
        localStorage.getItem(latestStarsKey) || '0',
      );
      localStorage.setItem(
        latestStarsKey,
        (currentLocalStars + starsEarned).toString(),
      );
    }
    let query = `UPDATE ${TABLES.User} SET `;
    let params: any[] = [];

    if (newReward !== null) {
      query += `reward = ?, `;
      params.push(JSON.stringify(newReward));
    }
    // Fetch fresh value only for star calculation
    const latestUserForStars = await this.getUserByDocId(student.id);
    const totalStars = (latestUserForStars?.stars || 0) + starsEarned;
    const latestLocalStarsForStudent = parseInt(
      localStorage.getItem(LATEST_STARS(student.id)) || '0',
    );
    const finalStarsToSet = Math.max(totalStars, latestLocalStarsForStudent);
    query += `stars =  ? WHERE id = ?;`;
    params.push(finalStarsToSet, student.id);

    await this.executeQuery(query, params);

    const updatedStudent = await this.getUserByDocId(student.id);
    if (updatedStudent) {
      updatedStudent.language_id = student.language_id;
      Util.setCurrentStudent(updatedStudent);
      Util.setLocalStarsForStudent(
        updatedStudent.id,
        updatedStudent.stars || 0,
      );
    }
    if (resultInserted) {
      this.updatePushChanges(TABLES.Result, MUTATE_TYPES.INSERT, newResult);
    }
    // Evaluate cached campaign data locally after a lesson; assignment progress stays in SQLite.
    // Use the root SQLite API singleton because the result-update branch does
    // not inherit the campaign-management methods directly.
    void SqliteApi.getInstance()
      .then((api) => api.hydrateCampaignRewards(student.id))
      .then(() =>
        SqliteApi.getI().evaluateCampaignRewardsAfterLesson(student.id),
      )
      .catch((error: unknown) =>
        logger.error('Campaign reward evaluation failed:', error),
      );
    const pushData: any = {
      id: student.id,
      stars: updatedStudent?.stars,
    };
    if (newReward !== null && currentUser) {
      let userId: string = 'anonymous';
      try {
        const data = store.getState()?.auth?.user;
        if (!data || !data.id)
          throw new Error('User data or ID is missing in the store');
        userId = data?.id ?? 'anonymous';
      } catch (error) {
        logger.error('Failed to get user from redux store:', error);
      }
      pushData.reward = JSON.stringify(newReward);
      await Util.logEvent(getDailyRewardClaimedEvent(source), {
        user_id: userId,
        student_id: currentUser.id,
        reward_id: newReward.reward_id,
        prev_reward_id: currentUserReward?.reward_id ?? null,
        timestamp: newReward.timestamp,
        source: source ?? null,
        course_id: courseId ?? null,
        chapter_id: chapterId,
        lesson_id: lessonId,
        assignment_id: assignmentId ?? null,
        class_id: classId ?? null,
        school_id: schoolId ?? null,
        score: score,
        stars_earned: starsEarned,
      });
    }
    this.updatePushChanges(TABLES.User, MUTATE_TYPES.UPDATE, pushData);

    try {
      const studentResultStr = sessionStorage.getItem(STUDENT_RESULT);
      const studentResultObj = studentResultStr
        ? JSON.parse(studentResultStr)
        : {};
      studentResultObj[student.id] = true;
      sessionStorage.setItem(STUDENT_RESULT, JSON.stringify(studentResultObj));
    } catch (e) {
      logger.error('Failed to set studentResult in sessionStorage', e);
    }

    if (newResult.status === RESULT_STATUS.COMPLETED) {
      window.dispatchEvent(new Event('daily-rewards-pathway-activity-changed'));
    }

    return newResult;
  }

  private async insertResultRow(result: TableTypes<'result'>): Promise<void> {
    await this.executeQuery(
      `
    INSERT INTO result (id, assignment_id, correct_moves, lesson_id, school_id, score, student_id, time_spent, wrong_moves, created_at, updated_at, is_deleted, course_id, chapter_id, class_id, skill_id, skill_ability, outcome_id, outcome_ability, competency_id, competency_ability, domain_id, domain_ability, subject_id, subject_ability, activities_scores, user_id, status, source, is_synced)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
  `,
      [
        result.id,
        result.assignment_id,
        result.correct_moves,
        result.lesson_id,
        result.school_id,
        result.score,
        result.student_id,
        result.time_spent,
        result.wrong_moves,
        result.created_at,
        result.updated_at,
        result.is_deleted,
        result.course_id,
        result.chapter_id,
        result.class_id,
        result.skill_id,
        result.skill_ability,
        result.outcome_id,
        result.outcome_ability,
        result.competency_id,
        result.competency_ability,
        result.domain_id,
        result.domain_ability,
        result.subject_id,
        result.subject_ability,
        result.activities_scores,
        result.user_id,
        result.status,
        result.source,
        // SQLite-created results remain pending for the normal Supabase sync.
        false,
      ],
    );
  }

  async flushFailedPathwayResults(
    studentId: string,
    source: SOURCE,
    courseId?: string,
  ): Promise<boolean> {
    const pending = getFailedPathwayResults(studentId, source, courseId);
    let recoveredAny = false;
    for (const entry of pending) {
      try {
        const existing = await this.executeQuery(
          'SELECT id FROM result WHERE id = ? LIMIT 1',
          [entry.result.id],
        );
        if (!existing?.values?.length) {
          await this.insertResultRow(entry.result);
        }
        removeFailedPathwayResult(studentId, entry.result.id);
        recoveredAny = true;
      } catch (error) {
        if (recoveredAny) {
          void this.updatePushChanges(TABLES.Result, MUTATE_TYPES.INSERT, {
            student_id: studentId,
          }).catch((syncError: unknown) =>
            logger.warn('[Pathway] Result sync request failed', syncError),
          );
        }
        logger.error(
          '[Pathway] Failed to restore a locally cached SQLite result',
          error,
        );
        return false;
      }
    }
    if (recoveredAny) {
      // Trigger the existing unsynced-result upload once after local recovery.
      void this.updatePushChanges(TABLES.Result, MUTATE_TYPES.INSERT, {
        student_id: studentId,
      }).catch((error: unknown) =>
        logger.warn('[Pathway] Result sync request failed', error),
      );
    }
    return true;
  }

  public async getLessonLastPlayed(lessonIds: string[]): Promise<
    {
      lesson_id: string;
      last_played: string | null;
    }[]
  > {
    if (lessonIds.length === 0) {
      return [];
    }

    const placeholders = lessonIds.map(() => '?').join(',');

    const result = await this.executeQuery(
      `
      SELECT
        COALESCE(l.lido_lesson_id, l.cocos_lesson_id) AS lesson_id,
        MAX(r.updated_at) AS last_played
      FROM lesson l
      LEFT JOIN result r
        ON r.lesson_id = l.id
      WHERE r.updated_at IS NOT NULL
        AND COALESCE(l.lido_lesson_id, l.cocos_lesson_id) IN (${placeholders})
      GROUP BY COALESCE(l.lido_lesson_id, l.cocos_lesson_id)
      `,
      lessonIds,
    );

    return result?.values ?? [];
  }
}
