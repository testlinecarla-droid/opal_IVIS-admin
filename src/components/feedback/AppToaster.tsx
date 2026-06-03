'use client';

import { Toaster } from 'sonner';

export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      richColors
      invert
      duration={3000}
      toastOptions={{
        style: {
          width: '380px',
          minHeight: '60px',
          padding: '16px 20px',
          borderRadius: '16px',
          fontSize: '15px',
        },
      }}
    />
  );
}
