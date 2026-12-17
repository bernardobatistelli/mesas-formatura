import { useEffect, useState } from 'react';
import { Check, Copy, Eye, Pencil, ShieldAlert } from 'lucide-react';
import { Dialog, Segmented } from '../../components/ui';
import { planUrl } from '../../lib/router';
import { useSession } from '../../store/sessionStore';
import { toast } from '../../store/toastStore';

export function CopyField({ label, value, testId }: { label: string; value: string; testId?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    toast.success('Link copiado');
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="flex gap-2">
      <input
        className="input font-mono text-xs"
        readOnly
        value={value}
        aria-label={label}
        onFocus={(e) => e.target.select()}
        data-testid={testId}
      />
      <button className="btn-secondary shrink-0" onClick={copy}>
        {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  );
}

export function QrCode({ text, size = 168 }: { text: string; size?: number }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    import('qrcode').then((q) =>
      q
        .toString(text, {
          type: 'svg',
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#24211d', light: '#ffffff' },
        })
        .then((s) => alive && setSvg(s)),
    );
    return () => {
      alive = false;
    };
  }, [text]);
  return (
    <div
      className="shrink-0 rounded-xl border border-line bg-white p-2 [&>svg]:h-full [&>svg]:w-full"
      style={{ width: size, height: size }}
      role="img"
      aria-label="QR code do link"
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}

export function SharePanel() {
  const plan = useSession((s) => s.plan);
  const [qrFor, setQrFor] = useState<'view' | 'edit'>('view');
  if (!plan) return null;
  const viewUrl = plan.viewToken ? planUrl(plan.viewToken, 'v') : null;
  const editUrl = plan.editToken ? planUrl(plan.editToken, 'e') : null;
  const qrUrl = qrFor === 'edit' && editUrl ? editUrl : (viewUrl ?? editUrl ?? window.location.href);
  return (
    <div className="space-y-5">
      {plan.backendKind === 'local' && (
        <div className="flex gap-2 rounded-lg bg-accent-soft px-3 py-2 text-sm" role="note">
          <ShieldAlert size={16} className="mt-0.5 shrink-0 text-accent" />
          <span>
            Modo local: estes links só funcionam neste navegador. Para compartilhar, é preciso ligar a nuvem.
          </span>
        </div>
      )}
      {editUrl && (
        <div>
          <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
            <Pencil size={14} className="text-accent" /> Link de edição
            <span className="font-normal text-muted">(quem tiver pode mudar tudo)</span>
          </div>
          <CopyField label="Link de edição" value={editUrl} testId="edit-link" />
        </div>
      )}
      {viewUrl && (
        <div>
          <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
            <Eye size={14} className="text-sage" /> Link para ver
            <span className="font-normal text-muted">(não dá para mudar nada)</span>
          </div>
          <CopyField label="Link para ver" value={viewUrl} testId="view-link" />
        </div>
      )}
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
        <QrCode text={qrUrl} />
        <div className="space-y-2 text-sm text-muted">
          {editUrl && viewUrl && (
            <Segmented
              label="Link do QR code"
              size="sm"
              value={qrFor}
              onChange={setQrFor}
              options={[
                { value: 'view', label: 'Ver' },
                { value: 'edit', label: 'Editar' },
              ]}
            />
          )}
          <p>Aponte a câmera do celular para abrir.</p>
          <p className="text-xs">
            Os links não podem ser cancelados. Se um vazar, abra um backup para criar um plano novo.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ShareDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Compartilhar este plano"
      description="Não precisa de conta: basta o link."
      testId="share-dialog"
    >
      <SharePanel />
    </Dialog>
  );
}
