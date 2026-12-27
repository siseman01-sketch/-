import { FormEvent, useCallback, useEffect, useState } from 'react';
import { MapPin, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  deleteServiceLocation,
  fetchServiceLocations,
  saveServiceLocation,
  seedDefaultLocationsToFirestore,
} from '../../lib/dbPhase4';
import type { HiringRequestRecord, WorkerProfilePrivate } from '../../lib/types';
import type { ExpansionStage, ServiceLocationRecord } from '../../lib/phase4Types';

interface LocationsTabProps {
  profiles: WorkerProfilePrivate[];
  requests: HiringRequestRecord[];
}

export function LocationsTab({ profiles, requests }: LocationsTabProps) {
  const { lang } = useApp();
  const isAm = lang === 'am';

  const [locations, setLocations] = useState<ServiceLocationRecord[]>([]);
  const [stageFilter, setStageFilter] = useState<'all' | ExpansionStage>('all');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [draft, setDraft] = useState({
    region: 'Addis Ababa',
    regionAm: 'አዲስ አበባ',
    zone: 'Addis Ababa',
    city: 'Addis Ababa',
    cityAm: 'አዲስ አበባ',
    subCity: '',
    woreda: 'Woreda 01',
    neighborhood: '',
    stage: 'stage_1_addis' as ExpansionStage,
    active: false,
  });

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchServiceLocations();
      setLocations(list);
    } catch {
      setError('Could not load geographic locations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const handleSeed = async () => {
    setMsg('');
    setError('');
    try {
      const count = await seedDefaultLocationsToFirestore();
      setMsg(`Initialized ${count} Ethiopian locations. Only Addis Ababa (Stage 1) is active.`);
      await loadLocations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize locations.');
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.city.trim() || !draft.subCity.trim()) {
      setError('City and sub-city are required.');
      return;
    }
    setError('');
    setMsg('');
    try {
      const id = `${draft.city}-${draft.subCity}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60);
      await saveServiceLocation({
        id,
        ...draft,
        neighborhood: draft.neighborhood.trim() || draft.subCity.trim(),
      });
      setDraft((d) => ({ ...d, subCity: '', neighborhood: '' }));
      setMsg('Location saved.');
      await loadLocations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save location.');
    }
  };

  const handleToggle = async (loc: ServiceLocationRecord) => {
    setError('');
    try {
      await saveServiceLocation({ ...loc, active: !loc.active });
      await loadLocations();
    } catch {
      setError('Could not update location status.');
    }
  };

  const filtered = stageFilter === 'all' ? locations : locations.filter((l) => l.stage === stageFilter);
  const activeCount = locations.filter((l) => l.active).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#0B1D3A]">
            {isAm ? 'የጂኦግራፊያዊ ማስፋፊያ ስርዓት' : 'Geographic Expansion System'}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Stage 1: Addis Ababa (Launch Active) · Stage 2: Major Cities · Stage 3: Nationwide Ethiopia.
            Active areas: <span className="font-semibold text-[#0B1D3A] tabular-nums">{activeCount}</span> / {locations.length}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSeed}
          className="px-3.5 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md hover:bg-[#16315B]"
        >
          {isAm ? 'የኢትዮጵያ አካባቢዎችን አስጀምር' : 'Sync Default Ethiopia Hierarchy'}
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>}

      {/* Add Location Form */}
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0B1D3A] inline-flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-[#9C751D]" />
          {isAm ? 'አዲስ አካባቢ ያክሉ' : 'Add Service Location'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            placeholder="Region (e.g., Oromia)"
            value={draft.region}
            onChange={(e) => setDraft((d) => ({ ...d, region: e.target.value, regionAm: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            placeholder="City (e.g., Adama)"
            value={draft.city}
            onChange={(e) => setDraft((d) => ({ ...d, city: e.target.value, cityAm: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            required
            placeholder="Sub-city *"
            value={draft.subCity}
            onChange={(e) => setDraft((d) => ({ ...d, subCity: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            placeholder="Woreda"
            value={draft.woreda}
            onChange={(e) => setDraft((d) => ({ ...d, woreda: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <input
            type="text"
            placeholder="Neighborhood"
            value={draft.neighborhood}
            onChange={(e) => setDraft((d) => ({ ...d, neighborhood: e.target.value }))}
            className="px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
          <select
            value={draft.stage}
            onChange={(e) => setDraft((d) => ({ ...d, stage: e.target.value as ExpansionStage }))}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
          >
            <option value="stage_1_addis">Stage 1: Addis Ababa</option>
            <option value="stage_2_major_cities">Stage 2: Major Cities</option>
            <option value="stage_3_nationwide">Stage 3: Nationwide</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))}
              className="rounded border-slate-300"
            />
            <span>Activate immediately (leave unchecked for planned rollout)</span>
          </label>
          <button
            type="submit"
            className="px-4 py-2 bg-[#0B1D3A] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add Location
          </button>
        </div>
      </form>

      {/* Stage Filter */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All (${locations.length})` },
          { id: 'stage_1_addis', label: 'Stage 1: Addis Ababa' },
          { id: 'stage_2_major_cities', label: 'Stage 2: Major Cities' },
          { id: 'stage_3_nationwide', label: 'Stage 3: Nationwide' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStageFilter(f.id as 'all' | ExpansionStage)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${
              stageFilter === f.id
                ? 'bg-[#0B1D3A] text-white border-[#0B1D3A]'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Location Table with Real Demand Metrics */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">Region / City</th>
              <th className="py-3 px-4">Sub-city / Woreda / Area</th>
              <th className="py-3 px-4">Stage</th>
              <th className="py-3 px-4">Workers</th>
              <th className="py-3 px-4">Requests</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && locations.length === 0 ? (
              <tr><td colSpan={7} className="py-6 text-center text-slate-500">Loading locations...</td></tr>
            ) : (
              filtered.map((loc) => {
                const wCount = profiles.filter(
                  (p) =>
                    p.city.toLowerCase() === loc.city.toLowerCase() &&
                    p.subCity.toLowerCase().includes(loc.subCity.toLowerCase().split(' ')[0]),
                ).length;
                const rCount = requests.filter((r) =>
                  r.workLocation.toLowerCase().includes(loc.subCity.toLowerCase().split(' ')[0]) ||
                  r.workLocation.toLowerCase().includes(loc.city.toLowerCase()),
                ).length;
                return (
                  <tr key={loc.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0B1D3A]">{loc.city}</p>
                      <p className="text-[11px] text-slate-500">{loc.region}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {loc.subCity} · {loc.woreda} · {loc.neighborhood}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600">
                      {loc.stage === 'stage_1_addis' ? 'Stage 1' : loc.stage === 'stage_2_major_cities' ? 'Stage 2' : 'Stage 3'}
                    </td>
                    <td className="py-3 px-4 tabular-nums">{wCount}</td>
                    <td className="py-3 px-4 tabular-nums">{rCount}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                          loc.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {loc.active ? 'Active' : 'Inactive (Planned)'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => handleToggle(loc)}
                        className="px-2.5 py-1 border border-slate-300 rounded font-semibold hover:border-[#0B1D3A]"
                      >
                        {loc.active ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${loc.subCity}`}
                        onClick={async () => {
                          await deleteServiceLocation(loc.id);
                          await loadLocations();
                        }}
                        className="p-1 text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
