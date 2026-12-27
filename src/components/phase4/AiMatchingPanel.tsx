import { useState } from 'react';
import { Sparkles, CheckCircle2, AlertCircle, Scale } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { auth } from '../../lib/firebase';
import { scoreWorkersAdvanced } from '../../lib/phase4Logic';
import type { PublicWorker } from '../../lib/types';
import type { AdvancedWorkerMatch } from '../../lib/phase4Types';

interface AiMatchingPanelProps {
  candidates: PublicWorker[];
  onSelectCandidate?: (worker: PublicWorker) => void;
}

export function AiMatchingPanel({ candidates, onSelectCandidate }: AiMatchingPanelProps) {
  const { lang } = useApp();
  const isAm = lang === 'am';

  const [category, setCategory] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [subCity, setSubCity] = useState('');
  const [minExperience, setMinExperience] = useState(0);
  const [maxSalaryEtb, setMaxSalaryEtb] = useState('');
  const [requirements, setRequirements] = useState('');
  const [employmentType, setEmploymentType] = useState<'all' | 'maraki_managed' | 'independent'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [loading, setLoading] = useState(false);
  const [engineNote, setEngineNote] = useState('');
  const [results, setResults] = useState<AdvancedWorkerMatch[]>([]);
  const [shortlistIds, setShortlistIds] = useState<string[]>([]);

  const handleRun = async (useGemini: boolean) => {
    setLoading(true);
    setEngineNote('');
    const criteria = {
      category: category.trim(),
      requiredSkills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      city: city.trim(),
      subCity: subCity.trim(),
      minExperience: Number(minExperience) || 0,
      maxSalaryEtb: Number(maxSalaryEtb) > 0 ? Number(maxSalaryEtb) : undefined,
      employerRequirementsText: requirements.trim(),
      employmentType,
      verifiedOnly,
    };

    try {
      const user = auth.currentUser;
      if (user) {
        const token = await user.getIdToken();
        const sanitized = candidates.slice(0, 50).map((w) => ({
          id: w.id,
          sourceProfileId: w.sourceProfileId,
          displayName: w.displayName,
          city: w.city,
          subCity: w.subCity,
          profession: w.profession,
          serviceGroup: w.serviceGroup,
          skills: w.skills.slice(0, 15),
          experienceYears: w.experienceYears,
          languages: w.languages.slice(0, 10),
          availability: w.availability,
          expectedSalary: w.expectedSalary,
          expectedSalaryMin: w.expectedSalaryMin,
          bio: w.bio.slice(0, 600),
          employmentType: w.employmentType,
          verificationStatus: w.verificationStatus,
        }));
        const resp = await fetch('/api/ai/match', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ criteria, candidates: sanitized, useGeminiSummary: useGemini }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { note: string; matches: AdvancedWorkerMatch[] };
          setResults(data.matches || []);
          setEngineNote(data.note);
          setLoading(false);
          return;
        }
      }
      // Reliable local rule-based fallback
      const local = scoreWorkersAdvanced(candidates, criteria);
      setResults(local);
      setEngineNote(
        isAm
          ? 'በ10 የሥራ መስፈርቶች ላይ የተመሰረተ ግልጽ ሕግ-ተኮር ውጤት (ያለAI)።'
          : 'Computed using reliable rule-based fallback (10 job-relevant criteria, zero protected attributes).',
      );
    } catch {
      const local = scoreWorkersAdvanced(candidates, criteria);
      setResults(local);
      setEngineNote('Connection issue — displaying local rule-based ranking.');
    } finally {
      setLoading(false);
    }
  };

  const shortlisted = results.filter((r) => shortlistIds.includes(r.worker.id));

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#0B1D3A] inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C49A3A]" />
              {isAm ? 'የAI ሠራተኛ ማዛመጃ ረዳት (10 መስፈርቶች)' : 'AI-Assisted Worker Matching (10 Criteria)'}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {isAm
                ? 'ግላዊ መረጃዎችን (ስልክ፣ አድራሻ) አይጠቀምም፤ በራስ-ሰር አይቀጥርም ወይም አይከለክልም። የመጨረሻ ውሳኔ የሰው ነው።'
                : 'Uses sanitized profile fields only. Never auto-hires, rejects, or scores protected personal attributes.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder={isAm ? 'የሥራ ዓይነት (ምሳሌ፡ Nanny)' : 'Target role (e.g., Nanny)'}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            placeholder={isAm ? 'ክህሎቶች በኮማ' : 'Skills (comma-separated)'}
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            placeholder={isAm ? 'ከተማ' : 'City (e.g., Addis Ababa)'}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            placeholder={isAm ? 'ክፍለ ከተማ (ምሳሌ፡ Bole)' : 'Sub-city (e.g., Bole)'}
            value={subCity}
            onChange={(e) => setSubCity(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="number"
            min={0}
            max={40}
            placeholder={isAm ? 'ዝቅተኛ ልምድ (ዓመት)' : 'Min years exp.'}
            value={minExperience || ''}
            onChange={(e) => setMinExperience(Math.max(0, Number(e.target.value)))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="number"
            min={0}
            step={500}
            placeholder={isAm ? 'ከፍተኛ በጀት (ETB)' : 'Max budget (ETB)'}
            value={maxSalaryEtb}
            onChange={(e) => setMaxSalaryEtb(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <select
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value as 'all' | 'maraki_managed' | 'independent')}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
          >
            <option value="all">All Employment Models</option>
            <option value="maraki_managed">Maraki-Managed Only</option>
            <option value="independent">Independent Workers Only</option>
          </select>
          <input
            type="text"
            placeholder={isAm ? 'ተጨማሪ መስፈርቶች' : 'Extra requirement keywords'}
            value={requirements}
            onChange={(e) => setRequirements(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{isAm ? 'የተረጋገጡ ብቻ' : 'Verified background records only'}</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleRun(false)}
              className="px-3.5 py-2 text-xs font-semibold border border-[#0B1D3A] text-[#0B1D3A] rounded-md hover:bg-slate-50"
            >
              {isAm ? 'ሕግ-ተኮር ደረጃ' : 'Rule-Based Score'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleRun(true)}
              className="px-4 py-2 text-xs font-semibold bg-[#0B1D3A] text-white rounded-md hover:bg-[#16315B] disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D9B45B]" />
              {loading ? (isAm ? 'በማስላት ላይ...' : 'Scoring...') : isAm ? 'AI ማብራሪያ ጋር አዛምድ' : 'Match with AI Summary'}
            </button>
          </div>
        </div>

        {engineNote && (
          <p className="text-xs text-slate-600 bg-[#F7F8FA] border border-slate-200 rounded-md px-3 py-2">
            {engineNote}
          </p>
        )}
      </div>

      {/* Shortlist Comparison Matrix */}
      {shortlisted.length >= 2 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto space-y-3">
          <h4 className="text-sm font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-[#9C751D]" />
            {isAm ? 'የተመረጡ ዕጩዎች ንጽጽር' : 'Shortlisted Candidate Comparison'}
          </h4>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 px-3">Criterion</th>
                {shortlisted.map((s) => (
                  <th key={s.worker.id} className="py-2 px-3 text-[#0B1D3A] font-semibold">
                    {s.worker.displayName} ({s.score}/100)
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2 px-3 font-medium">Model</td>
                {shortlisted.map((s) => (
                  <td key={s.worker.id} className="py-2 px-3">
                    {s.worker.employmentType === 'maraki_managed' ? 'Maraki-Managed' : 'Independent'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-3 font-medium">Location</td>
                {shortlisted.map((s) => (
                  <td key={s.worker.id} className="py-2 px-3">{s.worker.subCity}, {s.worker.city}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-3 font-medium">Experience</td>
                {shortlisted.map((s) => (
                  <td key={s.worker.id} className="py-2 px-3 tabular-nums">{s.worker.experienceYears} yrs</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-3 font-medium">Salary</td>
                {shortlisted.map((s) => (
                  <td key={s.worker.id} className="py-2 px-3">{s.worker.expectedSalary}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-3 font-medium">Verification</td>
                {shortlisted.map((s) => (
                  <td key={s.worker.id} className="py-2 px-3 capitalize">{s.worker.verificationStatus.replace('_', ' ')}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Results Cards */}
      {results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {results.slice(0, 10).map((m) => {
            const isShort = shortlistIds.includes(m.worker.id);
            return (
              <div key={m.worker.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-[#9C751D]">
                      {m.worker.employmentType === 'maraki_managed' ? 'Maraki-Managed Employee' : 'Independent Marketplace Worker'}
                    </p>
                    <h4 className="text-sm font-semibold text-[#0B1D3A]">
                      {m.worker.displayName} · {m.worker.profession}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {m.worker.subCity}, {m.worker.city} · {m.worker.experienceYears} yrs
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xl font-bold text-[#0B1D3A] tabular-nums">{m.score}</p>
                    <p className="text-[10px] text-slate-500">/ 100 · {m.engine === 'gemini_enhanced' ? 'AI' : 'Rules'}</p>
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  {isAm ? m.explanationAm : m.explanationEn}
                </p>

                {m.strengthsEn.length > 0 && (
                  <div className="space-y-1">
                    {(isAm ? m.strengthsAm : m.strengthsEn).slice(0, 3).map((s, idx) => (
                      <p key={idx} className="text-[11px] text-emerald-800 flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </p>
                    ))}
                  </div>
                )}

                {m.missingRequirementsEn.length > 0 && (
                  <div className="space-y-1">
                    {(isAm ? m.missingRequirementsAm : m.missingRequirementsEn).slice(0, 2).map((g, idx) => (
                      <p key={idx} className="text-[11px] text-amber-800 flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{g}</span>
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      setShortlistIds((prev) =>
                        prev.includes(m.worker.id)
                          ? prev.filter((id) => id !== m.worker.id)
                          : prev.length < 3
                            ? [...prev, m.worker.id]
                            : prev,
                      )
                    }
                    className={`px-3 py-1.5 text-xs font-semibold rounded border ${
                      isShort
                        ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                        : 'border-slate-300 text-slate-700 hover:border-[#0B1D3A]'
                    }`}
                  >
                    {isShort ? 'Shortlisted' : 'Shortlist / Compare'}
                  </button>
                  {onSelectCandidate && (
                    <button
                      type="button"
                      onClick={() => onSelectCandidate(m.worker)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#C49A3A]/15 text-[#0B1D3A] rounded hover:bg-[#C49A3A]/25"
                    >
                      {isAm ? 'ጥያቄ ይላኩ' : 'Request Candidate'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
