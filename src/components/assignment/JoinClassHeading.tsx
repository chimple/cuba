import type { ReactNode } from 'react';

type JoinClassHeadingProps = {
  audioButton: ReactNode;
  hasAudio: boolean;
  homeworkVoiceover: boolean;
  notificationPrompt?: boolean;
  subheading: string;
};

const JoinClassHeading = ({
  audioButton,
  hasAudio,
  homeworkVoiceover,
  notificationPrompt,
  subheading,
}: JoinClassHeadingProps) => {
  if (notificationPrompt || homeworkVoiceover) {
    return (
      <div
        className={
          notificationPrompt
            ? `join-class-notification-heading${hasAudio ? ' join-class-notification-heading--with-audio' : ''}`
            : 'join-class-homework-heading'
        }
      >
        <h2>{subheading}</h2>
        {audioButton}
      </div>
    );
  }

  return <h2>{subheading}</h2>;
};

export default JoinClassHeading;
