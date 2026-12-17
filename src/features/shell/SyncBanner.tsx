import { CloudOff, Eye, RefreshCw } from 'lucide-react';
import { getSyncEngine, useSync } from '../../persistence/sync';
import { usePlan } from '../../store/planStore';
import { useSession } from '../../store/sessionStore';

export function SyncBanner() {
  const { status, message } = useSync();
  const role = usePlan((s) => s.role);
  const backend = useSession((s) => s.plan?.backendKind);
  if (role === 'view')
    return (
      <div
        className="flex items-center justify-center gap-2 bg-sunken px-3 py-1.5 text-xs text-muted"
        role="note"
      >
        <Eye size={14} /> Você está só visualizando. Busque um nome para achar a mesa.
      </div>
    );
  if (status === 'offline' || status === 'error')
    return (
      <div
        className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-3 py-1.5 text-xs ${status === 'error' ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-ink'}`}
        role="alert"
      >
        <CloudOff size={14} /> {message ?? 'Sem conexão. As mudanças ficam guardadas neste aparelho.'}
        <button
          className="ml-2 inline-flex items-center gap-1 font-semibold underline"
          onClick={() => void getSyncEngine()?.flush()}
        >
          <RefreshCw size={12} /> Tentar de novo
        </button>
      </div>
    );
  if (backend === 'local') return null;
  return null;
}
