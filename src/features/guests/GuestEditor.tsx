import { useState } from 'react';
import { Link2, Lock, Plus, Star, Trash2, Unlink, X } from 'lucide-react';
import { cx, Dialog, Switch } from '../../components/ui';
import { fullName, orderParty, UNNAMED } from '../../model/names';
import type { Rsvp } from '../../model/types';
import {
  addGroup,
  addRule,
  deleteRule,
  linkHousehold,
  removeGuests,
  setPartyLead,
  unlinkHousehold,
  unseatGuests,
  updateGuest,
} from '../../store/actions';
import { usePlan } from '../../store/planStore';
import { GuestPicker } from '../rules/GuestPicker';

export function GuestEditor({ guestId, onClose }: { guestId: string; onClose: () => void }) {
  const doc = usePlan((s) => s.doc!);
  const g = doc.guests[guestId];
  const [ruleWith, setRuleWith] = useState<string | null>(null);
  const [ruleKind, setRuleKind] = useState<'together' | 'apart'>('apart');
  const [newGroup, setNewGroup] = useState('');
  const [linkTo, setLinkTo] = useState<string | null>(null);
  if (!g) return null;
  const household = g.partyId
    ? Object.values(doc.guests).filter((x) => x.partyId === g.partyId && x.id !== g.id)
    : [];
  const rules = Object.values(doc.rules).filter((r) => r.a === g.id || r.b === g.id);
  const table = g.tableId ? doc.tables[g.tableId] : null;

  return (
    <Dialog
      open
      onClose={onClose}
      title={fullName(g) === UNNAMED ? 'Novo convidado' : fullName(g)}
      footer={
        <>
          <button className="btn-danger mr-auto" onClick={() => (removeGuests([g.id]), onClose())}>
            <Trash2 size={16} /> Excluir
          </button>
          <button className="btn-primary" onClick={onClose}>
            Pronto
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="ge-first">
              Nome
            </label>
            <input
              id="ge-first"
              autoFocus
              className="input"
              value={g.firstName}
              onChange={(e) => updateGuest(g.id, { firstName: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="ge-last">
              Sobrenome
            </label>
            <input
              id="ge-last"
              className="input"
              value={g.lastName}
              onChange={(e) => updateGuest(g.id, { lastName: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="ge-rsvp">
              Presença
            </label>
            <select
              id="ge-rsvp"
              className="input"
              value={g.rsvp}
              onChange={(e) => updateGuest(g.id, { rsvp: e.target.value as Rsvp })}
            >
              <option value="attending">Confirmado</option>
              <option value="pending">Aguardando</option>
              <option value="declined">Não vai</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="ge-group">
              Formando
            </label>
            <select
              id="ge-group"
              className="input"
              value={g.groupId ?? ''}
              onChange={(e) => {
                if (e.target.value === '__new') setNewGroup(' ');
                else updateGuest(g.id, { groupId: e.target.value || null });
              }}
            >
              <option value="">Sem formando</option>
              {Object.values(doc.groups).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
              <option value="__new">+ Novo formando…</option>
            </select>
            {newGroup && (
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newGroup.trim()) updateGuest(g.id, { groupId: addGroup(newGroup.trim()) });
                  setNewGroup('');
                }}
              >
                <input
                  autoFocus
                  className="input"
                  placeholder="Nome do formando"
                  value={newGroup.trimStart()}
                  onChange={(e) => setNewGroup(e.target.value)}
                  aria-label="Nome do novo formando"
                />
                <button className="btn-secondary" type="submit">
                  Adicionar
                </button>
              </form>
            )}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="ge-notes">
            Observações
          </label>
          <textarea
            id="ge-notes"
            className="input min-h-[70px] py-2"
            value={g.notes}
            onChange={(e) => updateGuest(g.id, { notes: e.target.value })}
          />
        </div>

        <div>
          <Switch
            label="Travar na mesa (a distribuição automática não move)"
            checked={g.locked}
            onChange={(v) => updateGuest(g.id, { locked: v })}
          />
        </div>
        {table && (
          <div className="flex items-center justify-between rounded-lg bg-sunken px-3 py-2 text-sm">
            <span>
              {g.locked && <Lock size={12} className="mr-1 inline" />}Na <strong>{table.name}</strong>
            </span>
            <button className="btn-ghost h-8 min-h-0" onClick={() => unseatGuests([g.id])}>
              Tirar da mesa
            </button>
          </div>
        )}

        <section>
          <h3 className="label">Família e acompanhantes</h3>
          {household.length > 0 ? (
            <>
              <ul className="mb-1 space-y-1 text-sm" data-testid="household">
                {orderParty([g, ...household]).map((m, i) => (
                  <li key={m.id} className="flex min-h-[32px] items-center gap-2">
                    <Star
                      size={14}
                      className={i === 0 ? 'text-accent' : 'text-muted/40'}
                      fill={i === 0 ? 'currentColor' : 'none'}
                      aria-hidden
                    />
                    <span className={cx(m.id === g.id && 'font-medium')}>{fullName(m)}</span>
                    {i === 0 ? (
                      <span className="chip bg-accent-soft text-accent">principal</span>
                    ) : (
                      <button
                        className="btn-ghost h-7 min-h-0 px-2 text-xs"
                        onClick={() => setPartyLead(m.id)}
                      >
                        Tornar principal
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mb-2 text-xs text-muted">
                O principal vem primeiro nas listas: “Claimir e Roseli”.
              </p>
            </>
          ) : (
            <p className="mb-2 text-sm text-muted">
              Sem ligação com ninguém. Quem é da mesma família fica sempre na mesma mesa na distribuição.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex min-w-[14rem] flex-1 gap-2">
              <GuestPicker
                value={linkTo}
                onChange={setLinkTo}
                exclude={[g.id, ...household.map((h) => h.id)]}
                placeholder="Buscar na lista quem é da família…"
                label="Ligar à família de"
              />
              <button
                className="btn-secondary shrink-0"
                disabled={!linkTo}
                onClick={() => linkTo && (linkHousehold([g.id, linkTo]), setLinkTo(null))}
              >
                <Link2 size={16} /> Confirmar
              </button>
            </div>
            {g.partyId && (
              <button className="btn-ghost" onClick={() => unlinkHousehold(g.id)}>
                <Unlink size={16} /> Sair da família
              </button>
            )}
          </div>
        </section>

        <section>
          <h3 className="label">Regras</h3>
          {rules.length > 0 && (
            <ul className="mb-2 space-y-1 text-sm">
              {rules.map((r) => {
                const other = doc.guests[r.a === g.id ? r.b : r.a];
                return (
                  <li key={r.id} className="flex items-center gap-2">
                    <span
                      className={`chip ${r.kind === 'together' ? 'bg-sage/15 text-sage' : 'bg-danger-soft text-danger'}`}
                    >
                      {r.kind === 'together' ? 'Junto de' : 'Longe de'}
                    </span>
                    {other ? fullName(other) : '?'}{' '}
                    <span className="text-xs text-muted">
                      ({r.scope === 'table' ? 'mesma mesa' : 'mesas próximas'})
                    </span>
                    <button
                      className="ml-auto rounded p-1 text-muted hover:text-danger"
                      onClick={() => deleteRule(r.id)}
                      aria-label="Excluir regra"
                    >
                      <X size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <select
              className="input w-auto"
              value={ruleKind}
              onChange={(e) => setRuleKind(e.target.value as 'together' | 'apart')}
              aria-label="Tipo de regra"
            >
              <option value="apart">Não pode sentar com</option>
              <option value="together">Tem que sentar com</option>
            </select>
            <div className="min-w-[12rem] flex-1">
              <GuestPicker
                value={ruleWith}
                onChange={setRuleWith}
                exclude={[g.id]}
                placeholder="Escolha um convidado…"
              />
            </div>
            <button
              className="btn-secondary"
              disabled={!ruleWith}
              onClick={() => {
                if (ruleWith) addRule({ a: g.id, b: ruleWith, kind: ruleKind, scope: 'table' });
                setRuleWith(null);
              }}
            >
              <Plus size={16} /> Adicionar
            </button>
          </div>
        </section>
      </div>
    </Dialog>
  );
}
