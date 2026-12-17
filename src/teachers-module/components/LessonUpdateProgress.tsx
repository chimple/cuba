import type { LatestLessonsProgress } from '../../utility/util.latestLessons';

type Props = {
  progress: LatestLessonsProgress;
};

export const LessonUpdateProgress = ({ progress }: Props) => (
  <div className="debug-card debug-lesson-update-card">
    <div className="debug-card-content">
      <div className="debug-stat">
        <strong>Lesson Update Progress:</strong>
        <p>
          {progress.checked} / {progress.total} evaluated; {progress.downloaded}{' '}
          downloaded; {progress.failed.length} failed
        </p>
      </div>
      <div className="debugmode-progress-bar-container">
        <div
          className="debugmode-progress-bar-fill"
          style={{
            width: `${progress.total > 0 ? Math.round((progress.checked / progress.total) * 100) : 0}%`,
          }}
        />
      </div>
    </div>
  </div>
);
