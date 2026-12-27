import { MapPin, ShieldCheck, Clock, ArrowRight, Heart, Scale } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { getDisplayInitials } from '../lib/validation';
import type { PublicWorker } from '../lib/types';
import { SafeImage } from './SafeImage';

interface WorkerCardProps {
  worker: PublicWorker;
  onInquire: (worker: PublicWorker) => void;
  onViewDetails?: (worker: PublicWorker) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (worker: PublicWorker) => void;
  isSelectedCompare?: boolean;
  onToggleCompare?: (worker: PublicWorker) => void;
  matchScore?: number;
  matchReasons?: string[];
}

export function WorkerCard({
  worker,
  onInquire,
  onViewDetails,
  isFavorite = false,
  onToggleFavorite,
  isSelectedCompare = false,
  onToggleCompare,
  matchScore,
  matchReasons,
}: WorkerCardProps) {
  const { t, lang } = useApp();

  const availabilityLabel = {
    full_time: t.common.fullTime,
    part_time: t.common.partTime,
    live_in: t.common.liveIn,
    shift_based: t.common.shiftBased,
  }[worker.availability];

  const verificationLabel = {
    verified: t.common.verified,
    pending_review: t.common.pendingReview,
    unverified: t.common.unverified,
  }[worker.verificationStatus];

  const employmentLabel =
    worker.employmentType === 'maraki_managed'
      ? t.common.managedBadge
      : t.common.independentBadge;

  return (
    <article
      className={`bg-white border rounded-xl overflow-hidden flex flex-col h-full transition-colors ${
        isSelectedCompare ? 'border-[#C49A3A]' : 'border-slate-200/90 hover:border-[#0B1D3A]/35'
      }`}
    >
      {/* Media / Portrait Header */}
      <div className="relative aspect-[4/3] bg-[#0B1D3A] overflow-hidden">
        {worker.photoUrl ? (
          <SafeImage
            src={worker.photoUrl}
            alt={worker.displayName}
            fallbackTitle={getDisplayInitials(worker.displayName)}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#0B1D3A] text-white">
            <span className="text-3xl font-semibold tracking-wider text-[#D9B45B]">
              {getDisplayInitials(worker.displayName)}
            </span>
          </div>
        )}

        {(onToggleFavorite || onToggleCompare) && (
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(worker);
                }}
                aria-label={isFavorite ? 'Remove from saved workers' : 'Save worker'}
                className={`p-2 rounded-md border transition-colors ${
                  isFavorite
                    ? 'bg-white text-[#C49A3A] border-[#C49A3A]'
                    : 'bg-white/95 text-slate-600 border-slate-200 hover:text-[#0B1D3A]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[#C49A3A]' : ''}`} />
              </button>
            )}
            {onToggleCompare && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCompare(worker);
                }}
                aria-label={isSelectedCompare ? 'Remove from comparison' : 'Compare worker'}
                className={`p-2 rounded-md border transition-colors ${
                  isSelectedCompare
                    ? 'bg-[#0B1D3A] text-[#D9B45B] border-[#0B1D3A]'
                    : 'bg-white/95 text-slate-600 border-slate-200 hover:text-[#0B1D3A]'
                }`}
              >
                <Scale className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Content — zero pill badge clutter, clean typographic metadata */}
      <div className="p-6 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <p
            className={`text-xs font-semibold ${
              worker.employmentType === 'maraki_managed' ? 'text-[#0B1D3A]' : 'text-[#9C751D]'
            }`}
          >
            {employmentLabel}
            {worker.isDemo ? ` · ${t.common.demoLabel}` : ''}
          </p>
          {typeof matchScore === 'number' && (
            <span className="text-xs font-semibold text-[#0B1D3A] tabular-nums shrink-0">
              {matchScore}/100
            </span>
          )}
        </div>

        <h3 className="text-lg font-semibold text-[#0B1D3A] leading-snug">
          {worker.profession}
        </h3>
        <p className="text-sm text-slate-600 mt-0.5">{worker.displayName}</p>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            {worker.subCity}, {worker.city}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            {worker.experienceYears} {t.common.yearsExp}
          </span>
          <span aria-hidden="true">·</span>
          <span>{availabilityLabel}</span>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mt-4 flex-1 line-clamp-3">
          {worker.bio}
        </p>

        {matchReasons && matchReasons.length > 0 && (
          <p className="text-[11px] text-[#0B1D3A] bg-[#F7F8FA] border border-slate-200 rounded-md px-2.5 py-1.5 mt-3">
            {matchReasons.slice(0, 2).join(' · ')}
          </p>
        )}

        <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
          <p className="truncate">
            <span className="font-medium text-slate-800">
              {lang === 'am' ? 'ክህሎቶች፡ ' : 'Skills: '}
            </span>
            {worker.skills.join(' · ')}
          </p>
          <p className="truncate">
            <span className="font-medium text-slate-800">
              {lang === 'am' ? 'ቋንቋዎች፡ ' : 'Languages: '}
            </span>
            {worker.languages.join(' · ')}
          </p>
          <p className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <ShieldCheck
              className={`w-3.5 h-3.5 ${
                worker.verificationStatus === 'verified' ? 'text-emerald-700' : 'text-slate-400'
              }`}
            />
            {verificationLabel}
          </p>
        </div>

        <div className={`mt-5 grid gap-2 ${onViewDetails ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {onViewDetails && (
            <button
              type="button"
              onClick={() => onViewDetails(worker)}
              className="py-2.5 px-3 border border-slate-300 text-slate-700 hover:border-[#0B1D3A] hover:text-[#0B1D3A] text-xs font-semibold rounded-md transition-colors maraki-focus"
            >
              {lang === 'am' ? 'ዝርዝር ይመልከቱ' : 'View Profile'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onInquire(worker)}
            className="w-full py-2.5 px-3 border border-[#0B1D3A] text-[#0B1D3A] hover:bg-[#0B1D3A] hover:text-white text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 maraki-focus"
          >
            <span>{onViewDetails ? (lang === 'am' ? 'ቅጥር ጥያቄ' : 'Hire') : t.common.requestStaff}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
