'use client';
 
import { Toaster } from 'sonner';
import 'sonner/dist/styles.css';
 
export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      richColors
      invert
      duration={3000}
      style={{ zIndex: 99999 }}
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
