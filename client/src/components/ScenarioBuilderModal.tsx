import { useState } from 'react';
import { Zap } from 'lucide-react';
import { POLICY_LEVERS, SCENARIO_FORCINGS, SCENARIO_TYPES } from '@chronos/shared';
import { Modal } from './Modal';
import { useToast } from './Toast';

export function ScenarioBuilderModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [name, setName] = useState('Carbon transition 2030');
  const [scenarioType, setScenarioType] = useState<string>(SCENARIO_TYPES[0]);
  const [forcing, setForcing] = useState<string>(SCENARIO_FORCINGS[0]);
  const [levers, setLevers] = useState<string[]>(['carbon_price']);
  const [touched, setTouched] = useState(false);
  const { addToast } = useToast();

  const nameError = touched && !name.trim() ? 'Give the scenario a name.' : null;

  const toggleLever = (lever: string) => {
    setLevers((prev) => (prev.includes(lever) ? prev.filter((item) => item !== lever) : [...prev, lever]));
  };

  const handleCreate = () => {
    setTouched(true);
    if (!name.trim()) return;
    addToast({ type: 'success', title: 'Scenario created', message: `“${name.trim()}” is ready to run.` });
    onClose();
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Scenario builder"
      description="Combine a scenario type, a climate forcing and policy levers."
      size="md"
      icon={<Zap className="h-5 w-5" aria-hidden="true" />}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Cancel
          </button>
          <button type="button" onClick={handleCreate} className="btn btn-primary">
            Create scenario
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="scenario-name" className="label">
            Scenario name
          </label>
          <input
            id="scenario-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => setTouched(true)}
            className="input"
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'scenario-name-error' : undefined}
            placeholder="e.g. Carbon transition 2030"
          />
          {nameError && (
            <p id="scenario-name-error" className="field-error" role="alert">
              {nameError}
            </p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="scenario-type" className="label">
              Scenario type
            </label>
            <select
              id="scenario-type"
              value={scenarioType}
              onChange={(event) => setScenarioType(event.target.value)}
              className="input"
            >
              {SCENARIO_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="scenario-forcing" className="label">
              Climate forcing
            </label>
            <select
              id="scenario-forcing"
              value={forcing}
              onChange={(event) => setForcing(event.target.value)}
              className="input"
            >
              {SCENARIO_FORCINGS.map((option) => (
                <option key={option} value={option}>
                  {option.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset>
          <legend className="label">Policy levers</legend>
          <div className="flex flex-wrap gap-2">
            {POLICY_LEVERS.map((lever) => {
              const active = levers.includes(lever);
              return (
                <button
                  key={lever}
                  type="button"
                  onClick={() => toggleLever(lever)}
                  aria-pressed={active}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    active
                      ? 'border-brand-500 bg-brand-500 text-on-brand'
                      : 'border-line bg-surface-raised text-ink-muted hover:border-brand-400/40 hover:text-ink'
                  }`}
                >
                  {lever.replace(/_/g, ' ')}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-ink-faint">{levers.length} selected</p>
        </fieldset>
      </div>
    </Modal>
  );
}
