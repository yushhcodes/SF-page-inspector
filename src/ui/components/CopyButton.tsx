import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CheckIcon, CopyIcon } from '@/ui/components/Icons';

interface CopyButtonProps {
  value: string;
  label: string;
  title?: string;
  className?: string;
  inlineText?: string;
  showCopiedLabel?: boolean;
  icon?: ComponentChildren;
}

const COPIED_RESET_MS = 1400;

export function CopyButton({
  value,
  label,
  title,
  className = '',
  inlineText,
  showCopiedLabel = true,
  icon,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = (event: MouseEvent): void => {
    event.stopPropagation();
    const nav = navigator as { clipboard?: { writeText?: (text: string) => Promise<void> } };
    const writeText = nav.clipboard?.writeText;
    if (typeof writeText !== 'function') {
      return;
    }

    void writeText
      .call(nav.clipboard, value)
      .then(() => {
        setCopied(true);
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
        }
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          setCopied(false);
        }, COPIED_RESET_MS);
      })
      .catch(() => undefined);
  };

  return (
    <button
      type="button"
      class={`sfpi-inline-copy${copied ? ' copied' : ''}${className ? ` ${className}` : ''}`}
      onClick={handleCopy}
      aria-label={copied ? `${label} — Copied` : label}
      title={copied ? 'Copied' : (title ?? label)}
    >
      {icon !== undefined && !copied ? icon : null}
      {inlineText !== undefined && <span class="sfpi-inline-copy-text">{inlineText}</span>}
      {copied ? <CheckIcon /> : icon === undefined ? <CopyIcon /> : null}
      {copied && showCopiedLabel && <span class="sfpi-copied-feedback">Copied</span>}
    </button>
  );
}
