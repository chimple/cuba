type InputAttentionClasses = { fullName: string; inviteCode: string };

export const CLASS_ENROLLMENT_SUBHEADING =
  'Join your school: Ask your teacher for the class code and enter it below.';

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
