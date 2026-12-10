import { MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Logo({ compact = false, light = false }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="CampusCare 360 home">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-darkPurple text-white shadow-lg shadow-primary/20">
        <MapPin size={21} strokeWidth={2.5} />
      </span>
      {!compact && (
        <span className={light ? 'text-lg font-bold text-white' : 'text-lg font-bold text-ink'}>
          CampusCare <span className="text-primary">360</span>
        </span>
      )}
    </Link>
  );
}
