import React from 'react';

export default function NotesText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={`space-y-0.5 leading-snug ${className}`}>
      {text.split(/\r\n|\n|\r/).map((line, index) => {
        const bullet = line.match(/^\s*([-•–])\s+(.+)$/);
        return bullet ? (
          <div key={index} className="flex items-start gap-1.5">
            <span className="shrink-0" aria-hidden="true">{bullet[1]}</span>
            <span className="min-w-0 whitespace-pre-wrap break-words">{bullet[2]}</span>
          </div>
        ) : (
          <p key={index} className="whitespace-pre-wrap break-words" style={line.trim() ? undefined : { minHeight: '0.75em' }}>{line}</p>
        );
      })}
    </div>
  );
}
