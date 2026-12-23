import type { ReactNode } from 'react';

type JoinClassHeadingProps = {
  audioButton: ReactNode;
  homeworkVoiceover: boolean;
  notificationPrompt?: boolean;
  subheading: string;
};

const JoinClassHeading = ({
  audioButton,
  homeworkVoiceover,
  notificationPrompt,
  subheading,
}: JoinClassHeadingProps) => {
  if (notificationPrompt || homeworkVoiceover) {
    return (
      <div
        className={
          notificationPrompt
            ? `join-class-notification-heading${audioButton ? ' join-class-notification-heading--with-audio' : ''}`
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
