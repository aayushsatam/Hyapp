import React from 'react';
import { Archive, Download, FileSpreadsheet, FileText, Music, Video, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatFileSize } from '../../utils/chatLogic';

export const FilePreviewModal: React.FC = () => {
  const { previewAttachment, setPreviewAttachment, getEmployeeById } = useApp();
  if (!previewAttachment) return null;

  const sender =
    previewAttachment.senderId === 'me'
      ? 'You'
      : getEmployeeById(previewAttachment.senderId)?.name ?? 'Colleague';

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = previewAttachment.url;
    link.download = previewAttachment.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const Icon =
    previewAttachment.category === 'spreadsheet'
      ? FileSpreadsheet
      : previewAttachment.category === 'archive'
      ? Archive
      : previewAttachment.category === 'audio'
      ? Music
      : previewAttachment.category === 'video'
      ? Video
      : FileText;

  return (
    <div
      className="cf-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`File preview: ${previewAttachment.name}`}
      onClick={() => setPreviewAttachment(null)}
    >
      <div
        className="cf-scale-pop w-full max-w-2xl rounded-[26px] cf-glass-strong overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--cf-border)]">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-[var(--cf-text)] truncate">
              {previewAttachment.name}
            </h3>
            <p className="text-xs text-[var(--cf-text-muted)] font-mono-num">
              {formatFileSize(previewAttachment.size)} · Shared by {sender}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={() => setPreviewAttachment(null)}
              className="w-9 h-9 rounded-full hover:bg-[var(--cf-bg)] text-[var(--cf-text-muted)] flex items-center justify-center"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 bg-[var(--cf-bg)] flex items-center justify-center min-h-[280px] max-h-[65vh] overflow-auto">
          {previewAttachment.category === 'image' ? (
            <img
              src={previewAttachment.url}
              alt={previewAttachment.name}
              referrerPolicy="no-referrer"
              className="max-h-[55vh] rounded-[16px] object-contain shadow-sm"
            />
          ) : previewAttachment.category === 'video' ? (
            <div className="w-full max-w-lg rounded-[16px] overflow-hidden border border-[var(--cf-border)] bg-[#06242B]">
              {previewAttachment.url.startsWith('blob:') ? (
                <video src={previewAttachment.url} controls className="w-full max-h-[50vh]" />
              ) : (
                <div className="relative">
                  <img
                    src={previewAttachment.url}
                    alt={previewAttachment.name}
                    className="w-full h-auto"
                  />
                  <div className="p-3 bg-[var(--cf-surface)] text-xs text-[var(--cf-text-muted)]">
                    Sample video thumbnail preview. Upload a local MP4/WebM file to play directly in browser.
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center max-w-md py-6">
              <div className="w-16 h-16 rounded-[20px] bg-[var(--cf-lavender)] text-[var(--cf-primary)] flex items-center justify-center mx-auto mb-4">
                <Icon className="w-8 h-8" />
              </div>
              <p className="font-display font-semibold text-[var(--cf-text)]">
                {previewAttachment.name}
              </p>
              <p className="text-xs text-[var(--cf-text-muted)] mt-2 leading-relaxed">
                {previewAttachment.previewText ??
                  `Inline browser preview is not available for .${previewAttachment.extension} files in this frontend prototype. Use Download above to inspect the file locally.`}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
