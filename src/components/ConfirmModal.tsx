import React, { useEffect, useId } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isDestructive?: boolean;
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  isDestructive = true
}: ConfirmModalProps) {
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 animate-fade-in p-3 sm:p-4"
      onClick={onCancel}
    >
      <div 
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="confirm-modal-panel bg-white rounded-2xl border border-outline-variant shadow-2xl overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Icon */}
        <div className="p-xl pb-0 flex items-start gap-md">
          <div className={`p-3 rounded-xl flex-shrink-0 ${
            isDestructive 
              ? 'bg-error-container/25 text-error border border-error/20' 
              : 'bg-primary-container/20 text-primary border border-primary/20'
          }`}>
            {isDestructive ? (
              <Trash2 className="w-6 h-6" />
            ) : (
              <AlertTriangle className="w-6 h-6" />
            )}
          </div>
          
          <div className="space-y-1 flex-1">
            <h3 id={titleId} className="font-display text-lg font-bold text-primary tracking-tight">{title}</h3>
            <p className="font-sans text-xs text-secondary font-medium tracking-wide uppercase">Confirmation Required</p>
          </div>

          <button 
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="text-outline hover:text-primary transition-colors p-1 hover:bg-surface-container rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Message Content */}
        <div className="confirm-modal-message px-xl py-lg overflow-y-auto">
          <p id={messageId} className="font-sans text-sm text-secondary leading-relaxed">
            {message}
          </p>
        </div>

        {/* Footer Actions */}
        <div className="px-xl py-lg bg-surface-container-lowest border-t border-outline-variant flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-sm sm:gap-md">
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-auto px-lg py-2.5 rounded-xl text-secondary hover:text-primary hover:bg-surface-container font-sans text-sm font-semibold transition-all border border-outline-variant sm:border-transparent hover:border-outline-variant"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`w-full sm:w-auto px-xl py-2.5 rounded-xl text-white font-sans text-sm font-semibold transition-all shadow-sm flex items-center justify-center gap-2 hover:translate-y-[-1px] ${
              isDestructive
                ? 'bg-error hover:bg-error/95 shadow-error-container/20'
                : 'bg-primary hover:bg-primary/95 shadow-primary-container/20'
            }`}
          >
            {isDestructive && <Trash2 className="w-4 h-4" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
