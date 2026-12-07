// components/ui/FileDownloadButton.tsx
'use client';

import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { downloadFile } from '@/lib/api/downloadFile';

interface FileDownloadButtonProps {
  url: string;
  fallbackName: string;
  className?: string;
  children: ReactNode;
}

/** Download control for server-generated files; shows the API's error instead of saving it. */
export default function FileDownloadButton({ url, fallbackName, className, children }: FileDownloadButtonProps) {
  const [isPending, setIsPending] = useState(false);

  const handleClick = async () => {
    setIsPending(true);
    try {
      await downloadFile(url, fallbackName);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Download failed. Please try again.');
    } finally {
      setIsPending(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      aria-busy={isPending}
      className={`${className ?? ''} disabled:cursor-wait`}
    >
      {children}
    </button>
  );
}
