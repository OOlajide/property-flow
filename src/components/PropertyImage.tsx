import { useState } from 'react';
import { Building2 } from 'lucide-react';

interface PropertyImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function PropertyImage({ src, alt, className = 'w-full h-56 object-cover' }: PropertyImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-slate-100 via-slate-50 to-emerald-50 flex flex-col items-center justify-center text-slate-500 border-b border-slate-200`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="w-8 h-8 text-[#0F4C3A] mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium text-slate-600 px-4 text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
