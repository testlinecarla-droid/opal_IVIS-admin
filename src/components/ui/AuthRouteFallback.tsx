"use client";

interface AuthRouteFallbackProps {
  message?: string;
}

export function AuthRouteFallback({
  message = 'Loading application...',
}: AuthRouteFallbackProps) {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-white"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
      }}
    >
      <div
        className="flex flex-col items-center gap-3"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-[#101828]"
          style={{
            width: 32,
            height: 32,
            borderRadius: '50%',
            border: '2px solid #e5e7eb',
            borderTopColor: '#101828',
            animation: 'ivis-auth-spin 0.75s linear infinite',
          }}
          aria-hidden
        />
        <p
          className="text-sm font-medium text-slate-500"
          style={{ fontSize: 14, fontWeight: 500, color: '#64748b', margin: 0 }}
        >
          {message}
        </p>
      </div>
    </div>
  );
}
