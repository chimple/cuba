import { useJoinClass } from '../../hooks/useJoinClass';
import './JoinClass.css';
import { TRACKABLE_IDS, getTrackableProps } from '../../analytics/trackable';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import AudioButton from '../common/AudioButton';
import { normalizeAudioLanguageCode } from '../../utility/audioUtilHelpers';
import { useClassEnrollmentVoiceoverEnabled } from './useClassEnrollmentVoiceoverEnabled';
import { useClassEnrollmentAudio } from './useClassEnrollmentAudio';
import JoinClassHeading from './JoinClassHeading';
import {
  CLASS_ENROLLMENT_SUBHEADING,
  getInputAttentionClasses,
} from './getInputAttentionClasses';

type JoinClassProps = Parameters<typeof useJoinClass>[0] & {
  autoPlayVoiceover?: boolean;
  onClose?: () => void;
};

const JoinClass = (props: JoinClassProps) => {
  const viewProps = useJoinClass(props);
  const { i18n } = useTranslation();
  const hasEnrollmentVoiceover = useClassEnrollmentVoiceoverEnabled(
    props.prompt,
  );

  const {
    InputWithIcons,
    Loading,
    codeResult,
    containerRef,
    currentStudentName,
    error,
    fullName,
    hasExistingStudentName,
    inviteCode,
    isFormValid,
    joiningClass,
    loading,
    onJoin,
    setFullName,
    setInviteCode,
    t,
  } = viewProps;

  const trimmedName = fullName.trim();
  const hasNameError =
    trimmedName.length > 0 &&
    trimmedName.length < 3 &&
    fullName !== currentStudentName;
  const attentionClasses = getInputAttentionClasses(
    fullName,
    inviteCode,
    hasNameError || Boolean(error),
  );
  const isEnrollmentFlow =
    props.prompt || props.notificationPrompt || hasEnrollmentVoiceover;
  const isHomeworkVoiceover =
    hasEnrollmentVoiceover && !props.prompt && !props.notificationPrompt;
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const shouldAutoPlay =
    props.prompt ||
    (props.notificationPrompt && props.autoPlayVoiceover !== false);
  const subheading = t(
    isEnrollmentFlow
      ? CLASS_ENROLLMENT_SUBHEADING
      : 'Join your school by entering your details below',
  );
  const languageCode = normalizeAudioLanguageCode(i18n?.language);

  useEffect(() => {
    // Homework uses notificationPrompt but needs the same keyboard-aware
    // positioning as the regular form. Keep the after-play prompt on its
    // dedicated overlay layout.
    if (isEnrollmentFlow && !props.notificationPrompt) return;
    const container = containerRef.current;
    const updateKeyboardState = () => {
      const visualHeight = window.visualViewport?.height ?? window.innerHeight;
      setKeyboardOpen(window.innerHeight - visualHeight > 100);
    };
    const handleFocusIn = () => {
      // Focus precedes the visual-viewport resize on the first keyboard open.
      // Apply the Homework position immediately instead of waiting for resize.
      setKeyboardOpen(true);
    };
    updateKeyboardState();
    container?.addEventListener('focusin', handleFocusIn);
    const handleViewportResize = () => {
      updateKeyboardState();
    };
    window.visualViewport?.addEventListener('resize', handleViewportResize);
    window.addEventListener('resize', handleViewportResize);
    return () => {
      container?.removeEventListener('focusin', handleFocusIn);
      window.visualViewport?.removeEventListener(
        'resize',
        handleViewportResize,
      );
      window.removeEventListener('resize', handleViewportResize);
    };
  }, [containerRef, isEnrollmentFlow, props.notificationPrompt]);
  const playEnrollmentAudio = useClassEnrollmentAudio({
    enabled: hasEnrollmentVoiceover,
    autoPlay: Boolean(shouldAutoPlay),
    prompt: props.prompt,
    languageCode,
    text: subheading,
  });

  const audioButton = hasEnrollmentVoiceover ? (
    <AudioButton
      id="class-enrollment-voiceover-button"
      className="join-class-audio-button class-enrollment-voiceover-button"
      trackableId={TRACKABLE_IDS.CLASS_ENROLLMENT_VOICEOVER_REPLAY}
      backgroundColor={props.notificationPrompt ? '#fffdee' : '#fffdef'}
      onClick={() => playEnrollmentAudio('replay')}
      ariaLabel={String(t(shouldAutoPlay ? 'Replay audio' : 'Play audio'))}
    />
  ) : null;

  return (
    <div
      className={`join-class-parent-container${props.prompt ? ' join-class-parent-container--prompt' : ''}${props.notificationPrompt ? ' join-class-parent-container--notification' : ''}${isHomeworkVoiceover ? ' join-class-parent-container--homework-voiceover' : ''}${keyboardOpen ? ' join-class-parent-container--keyboard-open' : ''}`}
    >
      {joiningClass &&
        createPortal(
          <div className="join-class-loading-portal">
            <Loading isLoading msg="Joining class..." />
          </div>,
          document.body,
        )}
      {props.prompt && !joiningClass && audioButton}
      {props.prompt && !joiningClass && (
        <button
          id="class-enrollment-prompt-close"
          className="join-class-close-button class-enrollment-prompt-close"
          type="button"
          {...getTrackableProps(TRACKABLE_IDS.CLASS_ENROLLMENT_PROMPT_CLOSE)}
          onClick={props.onClose}
          aria-label={String(t('Close'))}
        ></button>
      )}
      <div
        className={`assignment-join-class-container-scroll`}
        ref={containerRef}
      >
        {props.prompt && <h1>{t('Add your school!')}</h1>}
        <JoinClassHeading
          audioButton={audioButton}
          homeworkVoiceover={isHomeworkVoiceover}
          notificationPrompt={props.notificationPrompt}
          subheading={subheading}
        />
        <div className="join-class-container">
          <InputWithIcons
            label={t('Full Name')}
            placeholder={t('Enter the child’s full name') ?? ''}
            value={fullName}
            setValue={setFullName}
            icon="assets/icons/BusinessCard.svg"
            readOnly={hasExistingStudentName && fullName === currentStudentName}
            statusIcon={
              fullName.length === 0 ? null : fullName &&
                (fullName.trim().length >= 3 ||
                  fullName === currentStudentName) ? (
                <img src="assets/icons/CheckIcon.svg" alt="Status icon" />
              ) : (
                <img src="assets/icons/Vector.svg" alt="Status icon" />
              )
            }
            required={true}
            highlighted={
              fullName.trim().length < 3 &&
              !(hasExistingStudentName && fullName === currentStudentName)
            }
            labelOffsetClass="with-icon-label-offset-small"
            className={attentionClasses.fullName}
          />

          <InputWithIcons
            label={t('Class Code')}
            placeholder={t('Enter class code given by teacher') ?? ''}
            value={inviteCode}
            setValue={(val) => {
              if (typeof val !== 'string') return;
              // Only allow digits to be entered.
              if (/^\d*$/.test(val)) {
                setInviteCode(val);
              }
            }}
            icon="assets/icons/OpenBook.svg"
            type="text"
            maxLength={6}
            statusIcon={
              inviteCode?.length === 6 ? (
                codeResult && !error ? (
                  <img src="assets/icons/CheckIcon.svg" alt="Status icon" />
                ) : error && error !== '' ? (
                  <img
                    className="join-class-status-icon--error"
                    src="assets/icons/Vector.svg"
                    alt="Status icon"
                  />
                ) : null
              ) : null
            }
            required={true}
            highlighted={
              props.prompt
                ? Boolean(error) ||
                  (inviteCode.length > 0 && inviteCode.length < 6)
                : inviteCode.length !== 6 || Boolean(error)
            }
            labelOffsetClass="with-icon-label-offset-small"
            className={attentionClasses.inviteCode}
          />
          <div
            className={`join-class-message${error ? ' join-class-message--error' : ''}`}
            role={error ? 'alert' : undefined}
          >
            {codeResult && !error && inviteCode?.length === 6
              ? props.prompt
                ? `${codeResult.inviteData['school_name']}, ${codeResult.inviteData['class_name']}`
                : `${t('School')}: ${codeResult.inviteData['school_name']}, ${t('Class')}: ${codeResult.inviteData['class_name']}`
              : error && inviteCode?.length === 6
                ? error
                : null}
          </div>
        </div>
        <button
          id="confirm_join_class"
          className="join-class-confirm-button confirm_join_class"
          {...getTrackableProps(TRACKABLE_IDS.CONFIRM_JOIN_CLASS)}
          onClick={onJoin}
          disabled={loading || joiningClass || !isFormValid}
        >
          <span className="join-class-confirm-text">
            {props.prompt || props.notificationPrompt ? t('JOIN') : t('Join')}
          </span>
        </button>
      </div>
    </div>
  );
};

export default JoinClass;
