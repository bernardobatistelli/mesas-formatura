import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Dialog, Segmented } from '../../components/ui';
import { fullName } from '../../model/names';
import type { RuleKind, RuleScope } from '../../model/types';
import { addRule, deleteRule } from '../../store/actions';
import { usePlan } from '../../store/planStore';
import { detectConflicts } from '../../rules/conflicts';
import { GuestPicker } from './GuestPicker';

export function RulesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const doc = usePlan((s) => s.doc!);
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [kind, setKind] = useState<RuleKind>('apart');
  const [scope, setScope] = useState<RuleScope>('table');
  const rules = Object.values(doc.rules);
  const report = detectConflicts(doc);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Regras"
      description="Diga quem tem que sentar junto e quem não pode. Regras quebradas aparecem em vermelho."
      testId="rules-dialog"
    >
      <div className="rounded-xl border border-line bg-sunken/50 p-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr]">
          <GuestPicker
            value={a}
            onChange={setA}
            exclude={b ? [b] : []}
            placeholder="Primeiro convidado…"
            label="Primeiro convidado"
          />
          <div className="flex items-center justify-center">
            <Segmented
              label="Tipo de regra"
              size="sm"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'together', label: 'senta com' },
                { value: 'apart', label: 'longe de' },
              ]}
            />
          </div>
          <GuestPicker
            value={b}
            onChange={setB}
            exclude={a ? [a] : []}
            placeholder="Segundo convidado…"
            label="Segundo convidado"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <Segmented
            label="Alcance da regra"
            size="sm"
            value={scope}
            onChange={setScope}
            options={[
              { value: 'table', label: 'Mesma mesa', title: 'Vale para a mesma mesa' },
              {
                value: 'nearby',
                label: 'Mesas próximas',
                title:
                  kind === 'apart'
                    ? 'Nem na mesma mesa nem em mesa vizinha'
                    : 'Pode ser na mesma mesa ou em mesa vizinha',
              },
            ]}
          />
          <button
            className="btn-primary"
            disabled={!a || !b}
            data-testid="add-rule"
            onClick={() => {
              if (a && b) addRule({ a, b, kind, scope });
              setA(null);
              setB(null);
            }}
          >
            <Plus size={16} /> Adicionar regra
          </button>
        </div>
      </div>

      {rules.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          Nenhuma regra ainda. Adicione só as que importam.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {rules.map((r) => {
            const broken = report.list.some((c) => c.id === `rule:${r.id}`);
            const ga = doc.guests[r.a];
            const gb = doc.guests[r.b];
            return (
              <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                <span
                  className={`chip ${r.kind === 'together' ? 'bg-sage/15 text-sage' : 'bg-danger-soft text-danger'}`}
                >
                  {r.kind === 'together' ? 'Juntos' : 'Separados'}
                </span>
                <span className="min-w-0 flex-1">
                  <strong>{ga ? fullName(ga) : '?'}</strong> {r.kind === 'together' ? 'com' : 'longe de'}{' '}
                  <strong>{gb ? fullName(gb) : '?'}</strong>
                  <span className="text-muted">
                    {' '}
                    · {r.scope === 'table' ? 'mesma mesa' : 'mesas próximas'}
                  </span>
                  {r.note && <span className="block text-xs text-muted">{r.note}</span>}
                </span>
                {broken && <span className="chip bg-danger text-white">! Quebrada</span>}
                <button
                  className="icon-btn h-9 w-9 text-muted hover:text-danger"
                  onClick={() => deleteRule(r.id)}
                  aria-label="Excluir regra"
                >
                  <Trash2 size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
