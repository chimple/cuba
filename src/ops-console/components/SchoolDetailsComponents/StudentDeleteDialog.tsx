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
import type { StudentInfo } from '../../../common/constants';

type Props = {
  open: boolean;
  student: StudentInfo | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

const StudentDeleteDialog = ({
  open,
  student,
  isDeleting,
  onClose,
  onConfirm,
}: Props) => (
  <Dialog
    open={open}
    onClose={onClose}
    maxWidth="xs"
    fullWidth
    PaperProps={{ sx: { borderRadius: '12px', padding: 1 } }}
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
        {t('Delete Student?')}
      </Box>
      <IconButton
        size="small"
        id="student-delete-close"
        className="student-delete-close"
        data-trackable-id="student-delete-close"
        onClick={onClose}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </DialogTitle>

    <DialogContent sx={{ pt: 0, textAlign: 'left' }}>
      <Typography
        variant="body2"
        sx={{ mb: 2, color: '#4B5563', textAlign: 'left', width: '100%' }}
      >
        {t(
          "You're about to permanently delete {{name}}'s record. This action cannot be undone.",
          { name: student?.user?.name ?? '' },
        )}
      </Typography>
      {student && (
        <Box
          sx={{
            background: '#F9FAFB',
            borderRadius: '8px',
            padding: '12px',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr 1fr',
            gap: 1,
            fontSize: 14,
            border: '1px solid #E5E7EB',
          }}
        >
          <Typography>{student.user.student_id ?? 'N/A'}</Typography>
          <Typography>{student.user.name}</Typography>
          <Typography>{student.user.gender}</Typography>
          <Typography>
            {student.parent?.phone || student.parent?.email || 'N/A'}
          </Typography>
        </Box>
      )}
      <Box
        sx={{
          mt: 2,
          background: '#FEE2E2',
          color: '#B91C1C',
          borderRadius: '6px',
          padding: '10px',
          fontSize: '13px',
          border: '1px solid #FECACA',
        }}
      >
        {t('This cannot be reversed. Please be certain.')}
      </Box>
    </DialogContent>

    <DialogActions sx={{ px: 3, pb: 2 }}>
      <Button
        variant="outlined"
        id="student-delete-cancel"
        className="student-delete-cancel"
        data-trackable-id="student-delete-cancel"
        onClick={onClose}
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
        id="student-delete-action"
        className="student-delete-action"
        data-trackable-id="student-delete-action"
        onClick={onConfirm}
        disabled={isDeleting}
        sx={{ textTransform: 'none', borderRadius: '6px', fontWeight: 500 }}
      >
        {isDeleting ? t('Deleting...') : t('Delete Student')}
      </Button>
    </DialogActions>
  </Dialog>
);

export default StudentDeleteDialog;
