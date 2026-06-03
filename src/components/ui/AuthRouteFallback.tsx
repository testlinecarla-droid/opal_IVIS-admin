"use client";

interface AuthRouteFallbackProps {
  message?: string;
}

export function AuthRouteFallback({
  message = 'Loading...',
}: AuthRouteFallbackProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-3">
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-[#101828]"
          aria-hidden
        />
        <p className="text-sm font-medium text-slate-500">{message}</p>
      </div>
    </div>
  );
}
