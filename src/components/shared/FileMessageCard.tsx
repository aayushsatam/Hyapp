import React, { useState } from 'react';
import {
  Archive,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Music,
  Pause,
  Play,
  Video,
} from 'lucide-react';
import type { Attachment } from '../../types';
import { formatFileSize } from '../../utils/chatLogic';

interface FileMessageCardProps {
  attachment: Attachment;
  onPreview: (att: Attachment) => void;
  compact?: boolean;
}

function triggerDownload(att: Attachment) {
  const link = document.createElement('a');
  link.href = att.url;
  link.download = att.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

/** The file card plus how long the file will still be there. */
export const FileMessageCard: React.FC<FileMessageCardProps> = (props) => {
  const left = Date.parse(props.attachment.createdAt) + KEEP_MS - Date.now();
  const days = Math.min(7, Math.ceil(left / (24 * 60 * 60 * 1000)));
  return (
    <div>
      <FileCard {...props} />
      <p className="flex items-center gap-1 mt-1 text-[10.5px] font-medium text-[var(--cf-text-muted)]">
        <Clock className="w-3 h-3 shrink-0" />
        {days <= 1 ? 'Deletes within a day' : `Deletes in ${days} days`}
      </p>
    </div>
  );
};

const FileCard: React.FC<FileMessageCardProps> = ({
  attachment,
  onPreview,
  compact = false,
}) => {
  const [playing, setPlaying] = useState(false);

  if (attachment.category === 'image') {
    return (
      <button
        type="button"
        onClick={() => onPreview(attachment)}
        className={`group relative block overflow-hidden rounded-[14px] border border-[var(--cf-border)] bg-[var(--cf-bg)] text-left transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-[var(--cf-primary)] ${
          compact ? 'w-44 h-28' : 'w-60 h-40'
        }`}
        aria-label={`Preview image ${attachment.name}`}
      >
        <img
          src={attachment.url}
          alt={attachment.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-2.5 py-2 flex items-end justify-between opacity-95">
          <span className="text-[11px] font-medium text-white truncate max-w-[75%]">
            {attachment.name}
          </span>
          <span className="text-[10px] font-mono-num text-white/85">
            {formatFileSize(attachment.size)}
          </span>
        </div>
      </button>
    );
  }

  if (attachment.category === 'video') {
    return (
      <button
        type="button"
        onClick={() => onPreview(attachment)}
        className={`group relative block overflow-hidden rounded-[14px] border border-[var(--cf-border)] bg-[#06242B] text-left focus-visible:outline-2 focus-visible:outline-[var(--cf-primary)] ${
          compact ? 'w-full max-w-[230px] h-32' : 'w-64 h-36'
        }`}
        aria-label={`Play video ${attachment.name}`}
      >
        <img
          src={attachment.url}
          alt={attachment.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-90"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
          <span className="w-11 h-11 rounded-full bg-white/95 text-[var(--cf-primary)] flex items-center justify-center shadow-lg">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 py-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white truncate">
            <Video className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{attachment.name}</span>
          </span>
          <span className="text-[10px] font-mono-num text-white/85 shrink-0">
            {attachment.durationSec
              ? `${Math.floor(attachment.durationSec / 60)}:${String(
                  attachment.durationSec % 60
                ).padStart(2, '0')}`
              : formatFileSize(attachment.size)}
          </span>
        </div>
      </button>
    );
  }

  if (attachment.category === 'audio') {
    const bars = [14, 24, 18, 30, 22, 16, 28, 20, 12, 26, 20, 16, 24, 14, 19, 27, 15, 21];
    return (
      <div
        className={`cf-file-card flex items-center gap-3 p-2.5 rounded-[14px] bg-[var(--cf-surface)] border border-[var(--cf-border)] ${
          compact ? 'w-full max-w-[240px]' : 'w-64'
        }`}
      >
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="w-9 h-9 rounded-full bg-[var(--cf-primary)] text-white flex items-center justify-center shrink-0 hover:bg-[var(--cf-primary-deep)] transition-colors"
          aria-label={playing ? `Pause ${attachment.name}` : `Play ${attachment.name}`}
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-[3px] h-7">
            {bars.map((h, i) => (
              <span
                key={i}
                className={`w-[3px] rounded-full transition-colors ${
                  playing && i < 8 ? 'bg-[var(--cf-primary)]' : 'bg-[var(--cf-primary)]/35'
                }`}
                style={{ height: `${Math.round(h * 0.72)}px` }}
              />
            ))}
          </div>
          <div className="flex items-center justify-between text-[11px] text-[var(--cf-text-muted)] mt-0.5">
            <span className="inline-flex items-center gap-1 truncate max-w-[110px]">
              <Music className="w-3 h-3 shrink-0" />
              <span className="truncate">{attachment.name}</span>
            </span>
            <span className="font-mono-num shrink-0">
              {attachment.durationSec
                ? `${Math.floor(attachment.durationSec / 60)}:${String(
                    attachment.durationSec % 60
                  ).padStart(2, '0')}`
                : formatFileSize(attachment.size)}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const meta =
    attachment.category === 'spreadsheet'
      ? {
          icon: FileSpreadsheet,
          bg: 'bg-[#E7F8F0] dark:bg-[#193529]',
          fg: 'text-[#2B9D67] dark:text-[#4AD190]',
          label: attachment.extension.toUpperCase() || 'SHEET',
        }
      : attachment.category === 'archive'
      ? {
          icon: Archive,
          bg: 'bg-[#FFF3E3] dark:bg-[#3A2B18]',
          fg: 'text-[#C97B1C] dark:text-[#F4B15B]',
          label: attachment.extension.toUpperCase() || 'ZIP',
        }
      : {
          icon: FileText,
          bg: 'bg-[var(--cf-lavender)]',
          fg: 'text-[var(--cf-primary)]',
          label: attachment.extension.toUpperCase() || 'PDF',
        };

  const Icon = meta.icon;

  return (
    <div
      className={`cf-file-card flex items-center gap-2.5 p-2.5 rounded-[14px] bg-[var(--cf-surface)] border border-[var(--cf-border)] ${
        compact ? 'w-full max-w-[244px]' : 'w-64'
      }`}
    >
      <button
        type="button"
        onClick={() => onPreview(attachment)}
        className={`w-11 h-11 rounded-[12px] ${meta.bg} ${meta.fg} flex flex-col items-center justify-center shrink-0 hover:opacity-90 transition-opacity`}
        aria-label={`Open ${attachment.name}`}
      >
        <Icon className="w-4 h-4" />
        <span className="text-[9px] font-bold tracking-wide mt-0.5">{meta.label}</span>
      </button>
      <button
        type="button"
        onClick={() => onPreview(attachment)}
        className="flex-1 min-w-0 text-left"
      >
        <p className="text-[13px] font-medium text-[var(--cf-text)] truncate">
          {attachment.name}
        </p>
        <p className="text-[11px] font-mono-num text-[var(--cf-text-muted)]">
          {formatFileSize(attachment.size)} · {meta.label}
        </p>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          triggerDownload(attachment);
        }}
        className="w-8 h-8 rounded-full hover:bg-[var(--cf-lavender)] text-[var(--cf-text-muted)] hover:text-[var(--cf-primary)] flex items-center justify-center shrink-0 transition-colors"
        aria-label={`Download ${attachment.name}`}
      >
        <Download className="w-4 h-4" />
      </button>
    </div>
  );
};
