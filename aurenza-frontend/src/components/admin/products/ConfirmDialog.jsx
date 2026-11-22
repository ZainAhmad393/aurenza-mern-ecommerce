export default function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel, danger }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="card-surface rounded-xl p-6 max-w-sm w-full mx-4">
        <h3 className="font-display text-lg mb-2">{title}</h3>
        <p className="text-sm mb-5" style={{ color: 'var(--text-muted)' }}>{message}</p>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="btn-outline text-sm">Cancel</button>
          <button
            type="button"
            onClick={onConfirm}
            className="btn-primary text-sm"
            style={danger ? { background: '#E05353', borderColor: '#E05353' } : undefined}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}