import { useRef, useState, type ReactNode } from 'react';
import { Archive, FileImage, FileSpreadsheet, History, Share2, Upload } from 'lucide-react';
import { Spinner, Switch } from '../../components/ui';
import { downloadBlob, slug } from '../../lib/util';
import { normalizeDoc } from '../../persistence/migrate';
import { replaceWholeDoc } from '../../store/actions';
import { usePlan } from '../../store/planStore';
import { useSession } from '../../store/sessionStore';
import { toast } from '../../store/toastStore';
import { HistoryDialog } from '../shell/HistoryDialog';
import { SharePanel } from '../shell/ShareDialog';

function Card({
  icon,
  title,
  children,
  desc,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  children: ReactNode;
}) {
  return (
    <section className="card p-5">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          {icon}
        </div>
        <div>
          <h2 className="font-display text-2xl font-semibold leading-tight">{title}</h2>
          <p className="text-sm text-muted">{desc}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

async function backdropDataUrl(): Promise<string | null> {
  const u = useSession.getState().backdropUrl;
  if (!u) return null;
  const { blobToDataUrl } = await import('../../export/svgRender');
  return blobToDataUrl(await (await fetch(u.url)).blob());
}

export default function ExportTab() {
  const doc = usePlan((s) => s.doc!);
  const editable = usePlan((s) => s.role === 'edit');
  const [busy, setBusy] = useState<string | null>(null);
  const [names, setNames] = useState(true);
  const [withImage, setWithImage] = useState(true);
  const [history, setHistory] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const base = slug(doc.name);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      toast.error(`Não deu para exportar: ${(e as Error).message || 'erro desconhecido'}`);
    } finally {
      setBusy(null);
    }
  };
  const btn = (key: string, label: string, fn: () => Promise<void>, primary = false) => (
    <button
      className={primary ? 'btn-primary' : 'btn-secondary'}
      disabled={!!busy}
      onClick={() => run(key, fn)}
      data-testid={`export-${key}`}
    >
      {busy === key && <Spinner />} {label}
    </button>
  );

  const restore = async (f: File) => {
    try {
      const next = normalizeDoc(JSON.parse(await f.text()));
      if (
        !window.confirm(
          `Trocar este plano por “${next.name}” (${Object.keys(next.guests).length} convidados)? Dá para desfazer.`,
        )
      )
        return;
      replaceWholeDoc(next, 'Abrir backup');
      toast.success('Backup aberto.');
    } catch (e) {
      toast.error((e as Error).message || 'Não foi possível ler esse arquivo.');
    }
  };

  return (
    <div className="h-full overflow-auto">
      <div className="mx-auto grid max-w-5xl gap-5 p-4 sm:p-6 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <h1 className="font-display text-4xl font-semibold">Compartilhar e exportar</h1>
          <p className="text-sm text-muted">O link para os formandos, a planilha das mesas e o backup.</p>
        </div>

        <Card
          icon={<Share2 size={18} />}
          title="Compartilhar"
          desc="O link de edição é para os formandos. O de visualização é só para ver."
        >
          <SharePanel />
        </Card>

        <Card
          icon={<FileImage size={18} />}
          title="Imagem do mapa"
          desc="Uma imagem grande do salão inteiro."
        >
          <div className="mb-3 grid gap-1 sm:grid-cols-2">
            <Switch label="Nomes dos convidados" checked={names} onChange={setNames} />
            {doc.backdrop && (
              <Switch label="Incluir a foto do salão" checked={withImage} onChange={setWithImage} />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {btn(
              'png',
              'Baixar imagem',
              async () => {
                const { renderPlanSvg, svgToPng } = await import('../../export/svgRender');
                const r = renderPlanSvg(doc, {
                  names,
                  backdropDataUrl: withImage ? await backdropDataUrl() : null,
                  title: true,
                });
                downloadBlob(await svgToPng(r.svg, r.width, r.height, 4000), `${base}-mapa.png`);
              },
              true,
            )}
          </div>
        </Card>

        <Card
          icon={<FileSpreadsheet size={18} />}
          title="Planilha"
          desc="Uma aba com todos os convidados e uma aba por formando, mesa por mesa, com os casais numa linha só."
        >
          <div className="flex flex-wrap gap-2">
            {btn(
              'xlsx',
              'Baixar Excel',
              async () => {
                const { toXlsx } = await import('../../export/tabular');
                downloadBlob(await toXlsx(doc), `${base}-convidados.xlsx`);
              },
              true,
            )}
          </div>
        </Card>

        <Card
          icon={<Archive size={18} />}
          title="Backup"
          desc="Uma cópia completa do plano, para guardar ou abrir em outro lugar."
        >
          <div className="flex flex-wrap gap-2">
            {btn(
              'json',
              'Baixar backup',
              async () => {
                const { backupJson } = await import('../../export/tabular');
                downloadBlob(
                  new Blob([backupJson(doc)], { type: 'application/json' }),
                  `${base}-backup-${new Date().toISOString().slice(0, 10)}.json`,
                );
              },
              true,
            )}
            {editable && (
              <>
                <button className="btn-secondary" onClick={() => fileRef.current?.click()}>
                  <Upload size={16} /> Abrir backup
                </button>
                <button className="btn-secondary" onClick={() => setHistory(true)}>
                  <History size={16} /> Versões anteriores
                </button>
              </>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              data-testid="restore-file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void restore(f);
                e.target.value = '';
              }}
            />
          </div>
        </Card>
      </div>
      {history && <HistoryDialog open onClose={() => setHistory(false)} />}
    </div>
  );
}
