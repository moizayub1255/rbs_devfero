import Modal from './Modal';
import { AlertTriangle } from 'lucide-react';

export default function ConfirmDialog({ open, title = 'Are you sure?', message, onConfirm, onCancel, confirmLabel = 'Delete' }) {
  return (
    <Modal open={open} onClose={onCancel} title={title} width="max-w-sm">
      <div className="flex gap-3 items-start">
        <div className="h-9 w-9 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center shrink-0">
          <AlertTriangle size={18} />
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 pt-1">{message}</p>
      </div>
      <div className="flex justify-end gap-2 mt-6">
        <button className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button className="btn-danger" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}
