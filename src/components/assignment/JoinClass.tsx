import { useJoinClass } from '../../hooks/useJoinClass';
import './JoinClass.css';
import { TRACKABLE_IDS, getTrackableProps } from '../../analytics/trackable';

type InputAttentionClasses = { fullName: string; inviteCode: string };

const ATTENTION_CLASS = 'join-class-input--attention';

export const getInputAttentionClasses = (
  fullName: string | undefined,
  inviteCode: string | undefined,
  hasError = false,
): InputAttentionClasses => {
  if (hasError) return { fullName: '', inviteCode: '' };
  const nameEmpty = !fullName?.trim();
  const codeEmpty = !inviteCode?.trim();
  return {
    fullName: nameEmpty ? ATTENTION_CLASS : '',
    inviteCode: !nameEmpty && codeEmpty ? ATTENTION_CLASS : '',
  };
};

type JoinClassProps = Parameters<typeof useJoinClass>[0] & {
  prompt?: boolean;
  onClose?: () => void;
};

const JoinClass = (props: JoinClassProps) => {
  const viewProps = useJoinClass(props);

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

  return (
    <div
      className={`join-class-parent-container${props.prompt ? ' join-class-parent-container--prompt' : ''}`}
    >
      {joiningClass && (
        <Loading
          isLoading={true}
          msg={props.prompt ? undefined : 'Joining class...'}
        />
      )}
      {props.prompt && (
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
        <h2>{t('Join your school by entering your details below')}</h2>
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
        </div>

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
        <button
          id="confirm_join_class"
          className="join-class-confirm-button confirm_join_class"
          {...getTrackableProps(TRACKABLE_IDS.CONFIRM_JOIN_CLASS)}
          onClick={onJoin}
          disabled={loading || joiningClass || !isFormValid}
        >
          <span className="join-class-confirm-text">
            {props.prompt ? t('JOIN') : t('Join')}
          </span>
        </button>
      </div>
    </div>
  );
};

export default JoinClass;
