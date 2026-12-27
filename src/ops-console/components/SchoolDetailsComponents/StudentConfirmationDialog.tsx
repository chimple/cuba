import React from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { t } from 'i18next';

export type ConfirmationState =
  | { type: 'merge'; sourceStudentId: string; newPhones: string[] }
  | { type: 'removePhone'; phone: string; onConfirm: () => void }
  | null;

type Props = {
  confirmation: ConfirmationState;
  isMergingStudent: boolean;
  onClose: () => void;
  onConfirmMerge: (sourceStudentId: string, newPhones: string[]) => void;
};

const StudentConfirmationDialog = ({
  confirmation,
  isMergingStudent,
  onClose,
  onConfirmMerge,
}: Props) => (
  <Dialog
    open={confirmation !== null}
    onClose={() => {
      if (!isMergingStudent) onClose();
    }}
    maxWidth={false}
    PaperProps={{
      sx: {
        width: '360px',
        maxWidth: 'calc(100vw - 32px)',
        borderRadius: '12px',
        padding: 1,
      },
    }}
  >
    <DialogTitle
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontWeight: 600,
        fontSize: '18px',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <ErrorOutlineIcon sx={{ color: '#dc2626', fontSize: 20 }} />
        {confirmation?.type === 'merge'
          ? t('Merge Student Profile?')
          : t('Remove Phone Number?')}
      </Box>
      <IconButton
        size="small"
        id="student-confirmation-close"
        className="student-confirmation-close"
        data-trackable-id="student-confirmation-close"
        onClick={onClose}
        disabled={isMergingStudent}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </DialogTitle>

    <DialogContent sx={{ pt: 0, textAlign: 'left' }}>
      <Typography
        variant="body2"
        sx={{ color: '#4B5563', textAlign: 'left', width: '100%' }}
      >
        {confirmation?.type === 'merge'
          ? t('Merge the selected student profile into the current student?')
          : confirmation?.type === 'removePhone' && (
              <>
                <span>{t('Are you sure you want to remove?')}</span>
                <span
                  style={{
                    display: 'block',
                    whiteSpace: 'nowrap',
                    marginTop: 4,
                  }}
                >
                  {confirmation.phone}
                </span>
              </>
            )}
      </Typography>
    </DialogContent>

    <DialogActions sx={{ px: 3, pb: 2 }}>
      <Button
        variant="outlined"
        id="student-confirmation-cancel"
        className="student-confirmation-cancel"
        data-trackable-id="student-confirmation-cancel"
        onClick={onClose}
        disabled={isMergingStudent}
        sx={{
          textTransform: 'none',
          borderRadius: '6px',
          color: 'black',
          borderColor: '#807c7b5b',
        }}
      >
        {t('Cancel')}
      </Button>
      <Button
        variant="contained"
        color="error"
        id="student-confirmation-action"
        className="student-confirmation-action"
        data-trackable-id="student-confirmation-action"
        disabled={isMergingStudent}
        onClick={() => {
          if (!confirmation) return;
          if (confirmation.type === 'merge') {
            onConfirmMerge(
              confirmation.sourceStudentId,
              confirmation.newPhones,
            );
          } else {
            confirmation.onConfirm();
            onClose();
          }
        }}
        sx={{ textTransform: 'none', borderRadius: '6px', fontWeight: 500 }}
      >
        {confirmation?.type === 'merge' ? t('Merge Profile') : t('Remove')}
      </Button>
    </DialogActions>
  </Dialog>
);

export default StudentConfirmationDialog;
