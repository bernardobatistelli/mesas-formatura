import { useRef, useState } from 'react';
import { create } from 'zustand';
import { Check, Sparkles, X } from 'lucide-react';
import { Dialog, Segmented, Spinner, Switch } from '../../components/ui';
import type { OptimizerResult } from '../../optimizer/optimizer';
import { runOptimizer } from '../../optimizer/runOptimizer';
import { applyAssignments, updateGroup } from '../../store/actions';
import { usePlan } from '../../store/planStore';
import { toast } from '../../store/toastStore';
import { useUi } from '../../store/uiStore';

const useResult = create<{ result: OptimizerResult | null; set: (r: OptimizerResult | null) => void }>(
  (set) => ({
    result: null,
    set: (result) => set({ result }),
  }),
);

export function AutoSeatDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const doc = usePlan((s) => s.doc!);
  const anySeated = Object.values(doc.guests).some((g) => g.tableId && !g.locked);
  const [mode, setMode] = useState<'fill' | 'all'>(anySeated ? 'fill' : 'all');
  const [groupWeight, setGroupWeight] = useState(1);
  const [balanceWeight, setBalanceWeight] = useState(1);
  const [includePending, setIncludePending] = useState(doc.settings.includePending);
  const [progress, setProgress] = useState<number | null>(null);
  const cancelRef = useRef<() => void>(() => {});

  const run = async () => {
    if (!Object.keys(doc.tables).length) {
      toast.warn('Adicione mesas primeiro, na aba Salão.');
      return;
    }
    setProgress(0);
    const { promise, cancel } = runOptimizer(
      doc,
      {
        mode,
        includePending,
        groupWeight,
        balanceWeight,
        mixGroups: Object.values(doc.groups)
          .filter((g) => g.mix)
          .map((g) => g.id),
        seed: Math.floor(Math.random() * 1e9),
      },
      setProgress,
    );
    cancelRef.current = cancel;
    try {
      const res = await promise;
      useResult.getState().set(res);
      useUi.getState().set({ preview: res.assignments, selection: [], focusGuestId: null, armed: [] });
      onClose();
    } catch (e) {
      toast.error(`A distribuição falhou: ${(e as Error).message}`);
    } finally {
      setProgress(null);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        cancelRef.current();
        setProgress(null);
        onClose();
      }}
      title="Distribuição automática"
      description="O app sugere quem senta em cada mesa. Nada muda até você aceitar."
      testId="autoseat-dialog"
      footer={
        progress == null ? (
          <button className="btn-primary" onClick={run} data-testid="autoseat-run">
            <Sparkles size={16} /> Sugerir mesas
          </button>
        ) : (
          <button className="btn-secondary" onClick={() => (cancelRef.current(), setProgress(null))}>
            Cancelar
          </button>
        )
      }
    >
      {progress != null ? (
        <div className="py-6" role="status" aria-live="polite">
          <div className="mb-2 flex items-center gap-2 text-sm">
            <Spinner /> Testando milhares de combinações…
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-sunken">
            <div
              className="h-full rounded-full bg-accent transition-[width]"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-5 text-sm">
          <div>
            <span className="label">Quem distribuir</span>
            <Segmented
              label="Quem distribuir"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'fill', label: 'Só quem está sem mesa' },
                { value: 'all', label: 'Todo mundo de novo' },
              ]}
            />
            <p className="mt-1 text-xs text-muted">Convidados e mesas travados nunca mudam.</p>
          </div>
          <Switch
            label="Incluir quem ainda não confirmou"
            checked={includePending}
            onChange={setIncludePending}
          />
          <label className="block">
            <span className="label">Manter cada formando junto</span>
            <input
              type="range"
              min={0}
              max={2}
              step={0.25}
              value={groupWeight}
              onChange={(e) => setGroupWeight(Number(e.target.value))}
              className="w-full accent-[rgb(var(--accent))]"
            />
          </label>
          <label className="block">
            <span className="label">Equilibrar a lotação das mesas</span>
            <input
              type="range"
              min={0}
              max={2}
              step={0.25}
              value={balanceWeight}
              onChange={(e) => setBalanceWeight(Number(e.target.value))}
              className="w-full accent-[rgb(var(--accent))]"
            />
          </label>
          {Object.keys(doc.groups).length > 0 && (
            <div>
              <span className="label">Formandos para espalhar em vez de juntar</span>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(doc.groups).map((g) => (
                  <button
                    key={g.id}
                    aria-pressed={!!g.mix}
                    onClick={() => updateGroup(g.id, { mix: !g.mix || undefined })}
                    className={`chip min-h-[32px] border px-3 ${g.mix ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted'}`}
                  >
                    {g.mix ? '✓ ' : ''}
                    {g.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="text-xs text-muted">
            As regras de quem senta com quem são obrigatórias. Famílias ficam sempre na mesma mesa quando
            cabem.
          </p>
        </div>
      )}
    </Dialog>
  );
}

export function PreviewBanner() {
  const preview = useUi((s) => s.preview);
  const result = useResult((s) => s.result);
  if (!preview || !result) return null;
  const discard = () => useUi.getState().set({ preview: null });
  const accept = () => {
    applyAssignments(preview);
    useUi.getState().set({ preview: null });
    toast.success(`Pronto: ${result.stats.placed} convidados distribuídos. Dá para desfazer.`);
  };
  return (
    <div
      className="slide-up pointer-events-auto mx-auto w-full max-w-2xl rounded-2xl border border-accent/40 bg-surface p-4 shadow-lift"
      role="region"
      aria-label="Prévia da distribuição"
      data-testid="preview-banner"
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-accent-soft text-accent">
          <span className="text-xl font-bold leading-none" data-testid="preview-score">
            {result.score}
          </span>
          <span className="text-[10px] uppercase">nota</span>
        </div>
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">Sugestão de mesas (prévia)</div>
          <div className="text-muted">
            {result.stats.placed} com mesa · {result.stats.rulesTotal - result.stats.rulesBroken}/
            {result.stats.rulesTotal} regras cumpridas · formandos juntos{' '}
            {Math.round(result.breakdown.groups * 100)}%
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={discard} data-testid="preview-discard">
            <X size={16} /> Descartar
          </button>
          <button className="btn-primary" onClick={accept} data-testid="preview-accept">
            <Check size={16} /> Usar esta
          </button>
        </div>
      </div>
      {result.issues.length > 0 && (
        <details className="mt-3 text-sm" open={result.issues.length <= 3}>
          <summary className="cursor-pointer text-warn">O que não deu certo ({result.issues.length})</summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted">
            {result.issues.slice(0, 12).map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
