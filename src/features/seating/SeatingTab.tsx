import { useState } from 'react';
import { AlertTriangle, LayoutGrid, Scale, Sparkles, Users, X } from 'lucide-react';
import { cx } from '../../components/ui';
import { useIsMobile } from '../../lib/useMedia';
import { fullName } from '../../model/names';
import { detectConflicts } from '../../rules/conflicts';
import { usePlan } from '../../store/planStore';
import { useUi } from '../../store/uiStore';
import { Canvas } from '../canvas/Canvas';
import { RulesDialog } from '../rules/RulesDialog';
import { AutoSeatDialog, PreviewBanner } from './AutoSeat';
import { ConflictsPanel } from './ConflictsPanel';
import { GroupLegend } from './GroupLegend';
import { GuestSidebar } from './GuestSidebar';
import { Inspector } from './Inspector';
import { useDisplayDoc } from './usePreviewDoc';

export function ArmedBanner() {
  const armed = useUi((s) => s.armed);
  const guests = usePlan((s) => s.doc!.guests);
  if (!armed.length) return null;
  const first = guests[armed[0]];
  return (
    <div
      className="slide-up pointer-events-auto mx-auto flex w-fit items-center gap-3 rounded-full bg-ink px-4 py-2 text-sm text-surface shadow-lift"
      role="status"
      data-testid="armed-banner"
    >
      <span>
        Toque em uma mesa ou lugar para <strong>{first ? fullName(first) : 'o convidado'}</strong>
        {armed.length > 1 ? ` + ${armed.length - 1}` : ''}
      </span>
      <button
        className="rounded-full p-1 hover:bg-white/15"
        onClick={() => useUi.getState().set({ armed: [] })}
        aria-label="Cancelar"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function SeatingTab() {
  const doc = useDisplayDoc();
  const editable = usePlan((s) => s.role === 'edit');
  const mobile = useIsMobile();
  const preview = useUi((s) => s.preview);
  const conflictsOpen = useUi((s) => s.conflictsOpen);
  const selection = useUi((s) => s.selection);
  const focusGuestId = useUi((s) => s.focusGuestId);
  const [autoOpen, setAutoOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const report = detectConflicts(doc);
  const noTables = Object.keys(doc.tables).length === 0;
  const noGuests = Object.keys(doc.guests).length === 0;
  const canEdit = editable && !preview;
  const armedCount = useUi((s) => s.armed.length);
  // on phones the card would cover the seats you need to tap while a guest is picked up
  const showInspector = (selection.length > 0 || !!focusGuestId) && !(mobile && armedCount > 0);

  return (
    <div className="flex h-full">
      {!mobile && <GuestSidebar doc={doc} mobile={false} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-3 py-2">
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <button
                className="btn-primary"
                onClick={() => setAutoOpen(true)}
                disabled={noTables || noGuests}
                data-testid="autoseat-open"
              >
                <Sparkles size={16} /> Distribuir
              </button>
              <button className="btn-secondary" onClick={() => setRulesOpen(true)}>
                <Scale size={16} /> <span className="hidden sm:inline">Regras</span>
              </button>
            </div>
          )}
          <button
            className={cx(
              'btn',
              report.errors
                ? 'bg-danger text-white hover:brightness-110'
                : report.warnings
                  ? 'border border-warn/40 bg-surface text-warn'
                  : 'border border-line bg-surface text-ok',
            )}
            onClick={() => useUi.getState().set({ conflictsOpen: !conflictsOpen })}
            aria-expanded={conflictsOpen}
            data-testid="conflicts-btn"
          >
            <AlertTriangle size={16} />
            {report.errors + report.warnings === 0
              ? 'Sem conflitos'
              : `${report.errors + report.warnings} conflito${report.errors + report.warnings === 1 ? '' : 's'}`}
          </button>
          <GroupLegend doc={doc} />
        </div>
        <div className="relative min-h-0 flex-1">
          <Canvas mode="seating" doc={doc} readOnly={!canEdit} />

          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-2 p-3">
            {(noTables || noGuests) && editable && (
              <div className="pointer-events-auto max-w-sm rounded-2xl border border-line bg-surface p-4 text-sm shadow-soft">
                {noGuests ? (
                  <>
                    <strong className="font-display text-lg">Primeiro, os convidados</strong>
                    <p className="mt-1 text-muted">
                      Adicione as pessoas ou abra um backup com a lista pronta e depois volte aqui.
                    </p>
                    <button
                      className="btn-primary mt-3"
                      onClick={() => useUi.getState().set({ tab: 'guests' })}
                    >
                      <Users size={16} /> Ir para convidados
                    </button>
                  </>
                ) : (
                  <>
                    <strong className="font-display text-lg">Nenhuma mesa ainda</strong>
                    <p className="mt-1 text-muted">Adicione mesas na aba Salão e depois volte aqui.</p>
                    <button
                      className="btn-primary mt-3"
                      onClick={() => useUi.getState().set({ tab: 'layout' })}
                    >
                      <LayoutGrid size={16} /> Ir para o salão
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* right panels */}
          {(conflictsOpen || showInspector) && (
            <div
              className={cx(
                'pointer-events-none absolute flex flex-col gap-3',
                mobile ? 'inset-x-2 bottom-20 top-auto max-h-[55%]' : 'bottom-3 right-3 top-16 w-80',
              )}
            >
              {conflictsOpen && (
                <div className="pointer-events-auto min-h-0 shrink">
                  <ConflictsPanel doc={doc} onClose={() => useUi.getState().set({ conflictsOpen: false })} />
                </div>
              )}
              {showInspector && (
                <div className="pointer-events-auto min-h-0 shrink">
                  <Inspector doc={doc} editable={canEdit} mode="seating" />
                </div>
              )}
            </div>
          )}

          {preview && (
            <div
              className={cx(
                'pointer-events-none absolute inset-x-0 px-3',
                mobile ? 'bottom-20' : 'bottom-16',
              )}
            >
              <PreviewBanner />
            </div>
          )}
          <div
            className={cx('pointer-events-none absolute inset-x-0 px-3', mobile ? 'bottom-20' : 'bottom-3')}
          >
            <ArmedBanner />
          </div>
          {mobile && <GuestSidebar doc={doc} mobile />}
        </div>
      </div>
      <AutoSeatDialog open={autoOpen} onClose={() => setAutoOpen(false)} />
      <RulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
