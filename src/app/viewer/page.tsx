'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ViewerRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/overview');
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-400 text-sm font-semibold">
      Redirecting to Overview...
    </div>
  );
}
