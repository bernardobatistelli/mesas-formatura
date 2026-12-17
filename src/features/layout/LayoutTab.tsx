import { useRef, useState } from 'react';
import {
  Box,
  Music,
  Mic,
  Wine,
  UtensilsCrossed,
  Disc3,
  Camera,
  LogIn,
  Type,
  DoorOpen,
  Hand,
  ImagePlus,
  Magnet,
  MousePointer2,
  Ruler,
  Trash2,
  Wand2,
  Minus as WallIcon,
  RectangleHorizontal,
  ArrowRight,
} from 'lucide-react';
import { cx, Segmented, Spinner, Switch } from '../../components/ui';
import { useIsMobile } from '../../lib/useMedia';
import { ELEMENT_DEFAULTS, SHAPE_DEFAULTS } from '../../model/factory';
import type { ElementKind, TableShape, ViewLayers } from '../../model/types';
import { addElement, addTable, setBackdrop, updateBackdrop, updateSettings } from '../../store/actions';
import { usePlan } from '../../store/planStore';
import { useSession } from '../../store/sessionStore';
import { toast } from '../../store/toastStore';
import { useUi, type Tool } from '../../store/uiStore';
import { getBackend } from '../../persistence/index';
import { BackendError } from '../../persistence/backend';
import { Canvas } from '../canvas/Canvas';
import { contentBounds } from '../canvas/bounds';
import { Inspector } from '../seating/Inspector';
import { cacheImage } from './useBackdropImage';
import { CalibrationDialog, CalibrationOverlay, useCalibration } from './Calibration';
import { DetectionOverlay, useDetection } from './Detection';

const TABLE_ICONS: Record<TableShape, React.ReactNode> = {
  round: <circle cx="12" cy="12" r="7" />,
  oval: <ellipse cx="12" cy="12" rx="9" ry="6" />,
  rect: <rect x="3" y="8" width="18" height="8" rx="1.5" />,
  square: <rect x="5" y="5" width="14" height="14" rx="1.5" />,
};
const VENUE: ElementKind[] = [
  'danceFloor',
  'stage',
  'bar',
  'buffet',
  'dj',
  'photoBooth',
  'entrance',
  'label',
];
const VENUE_ICONS: Partial<Record<ElementKind, typeof Box>> = {
  danceFloor: Music,
  stage: Mic,
  bar: Wine,
  buffet: UtensilsCrossed,
  dj: Disc3,
  photoBooth: Camera,
  entrance: LogIn,
  label: Type,
};

function viewCenter() {
  const v = useUi.getState().viewport;
  const el = document.querySelector('[data-testid="canvas"]') as HTMLElement | null;
  return {
    x: ((el?.clientWidth ?? 800) / 2 - v.x) / v.zoom,
    y: ((el?.clientHeight ?? 600) / 2 - v.y) / v.zoom,
  };
}

function PaletteButton({
  label,
  icon,
  data,
  onClick,
  testId,
}: {
  label: string;
  icon: React.ReactNode;
  data: string;
  onClick: () => void;
  testId?: string;
}) {
  return (
    <button
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-ws-item', data);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={onClick}
      data-testid={testId}
      className="flex min-h-[64px] min-w-[72px] flex-col items-center justify-center gap-1 rounded-xl border border-line bg-surface px-2 py-2 text-xs text-ink transition hover:-translate-y-0.5 hover:border-accent hover:shadow-soft"
      title="Clique para adicionar ou arraste para o mapa"
    >
      {icon}
      <span className="leading-tight">{label}</span>
    </button>
  );
}

export default function LayoutTab() {
  const doc = usePlan((s) => s.doc!);
  const editable = usePlan((s) => s.role === 'edit');
  const tool = useUi((s) => s.tool);
  const selection = useUi((s) => s.selection);
  const plan = useSession((s) => s.plan);
  const mobile = useIsMobile();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const calib = useCalibration();
  const detect = useDetection();
  const b = doc.backdrop;

  const setTool = (t: Tool) => useUi.getState().set({ tool: t, selection: [] });

  const upload = async (f: File) => {
    if (!plan?.editToken) return;
    setUploading(true);
    try {
      const { loadFloorPlanFile } = await import('../../floorplan/imageLoad');
      const img = await loadFloorPlanFile(f);
      const assetId = await (await getBackend()).putAsset(plan.editToken, img.blob);
      await cacheImage(assetId, img.blob);
      // Place it over the current content, assuming a ~24 m wide room until calibrated.
      const bounds = contentBounds(doc, false);
      const cmPerPx = 2400 / img.width;
      setBackdrop({
        assetId,
        natW: img.width,
        natH: img.height,
        x: bounds ? bounds.x + bounds.w / 2 - (img.width * cmPerPx) / 2 : 0,
        y: bounds ? bounds.y + bounds.h / 2 - (img.height * cmPerPx) / 2 : 0,
        cmPerPx,
        opacity: 0.6,
        calibrated: false,
      });
      updateSettings({ layers: 'both' });
      toast.success('Imagem adicionada. Agora defina a escala para as mesas ficarem no tamanho real.', {
        label: 'Definir escala',
        run: () => calib.start(),
      });
    } catch (e) {
      const msg =
        e instanceof BackendError
          ? e.code === 'too_large'
            ? 'Essa imagem é grande demais.'
            : 'O envio falhou. Confira a internet.'
          : (e as Error).message;
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const tools: { id: Tool; label: string; icon: React.ReactNode; hint: string }[] = [
    {
      id: 'select',
      label: 'Selecionar',
      icon: <MousePointer2 size={16} />,
      hint: 'Selecionar e mover (arraste no vazio para selecionar vários)',
    },
    { id: 'pan', label: 'Mover mapa', icon: <Hand size={16} />, hint: 'Mover o mapa (ou segure Espaço)' },
    {
      id: 'wall',
      label: 'Parede',
      icon: <WallIcon size={16} className="rotate-45" />,
      hint: 'Clique para começar e de novo em cada canto. Dois cliques ou Esc para terminar.',
    },
    { id: 'door', label: 'Porta', icon: <DoorOpen size={16} />, hint: 'Clique nas duas pontas da porta.' },
    {
      id: 'window',
      label: 'Janela',
      icon: <RectangleHorizontal size={16} />,
      hint: 'Clique nas duas pontas da janela.',
    },
  ];

  const palette = (
    <>
      <section>
        <h3 className="label">Mesas</h3>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(SHAPE_DEFAULTS) as TableShape[]).map((s) => (
            <PaletteButton
              key={s}
              testId={`add-table-${s}`}
              label={SHAPE_DEFAULTS[s].label}
              data={`table:${s}`}
              icon={
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  className="fill-accent-soft stroke-accent"
                  strokeWidth="1.5"
                  aria-hidden
                >
                  {TABLE_ICONS[s]}
                </svg>
              }
              onClick={() => {
                const c = viewCenter();
                addTable(s, c.x, c.y);
              }}
            />
          ))}
        </div>
      </section>
      <section>
        <h3 className="label">Salão</h3>
        <div className="grid grid-cols-3 gap-2">
          {VENUE.map((k) => (
            <PaletteButton
              key={k}
              label={ELEMENT_DEFAULTS[k].label}
              data={`element:${k}`}
              icon={(() => {
                const I = VENUE_ICONS[k] ?? Box;
                return <I size={18} className="text-muted" />;
              })()}
              onClick={() => {
                const c = viewCenter();
                useUi.getState().set({ selection: [addElement(k, c.x, c.y)] });
              }}
            />
          ))}
        </div>
      </section>
    </>
  );

  const backdropPanel = (
    <section className="space-y-3">
      <h3 className="label">Planta do salão</h3>
      {!b ? (
        <>
          <button
            className="btn-secondary w-full"
            onClick={() => fileRef.current?.click()}
            disabled={uploading || !editable}
            data-testid="upload-floorplan"
          >
            {uploading ? <Spinner /> : <ImagePlus size={16} />} Enviar JPG, PNG ou PDF
          </button>
          <p className="text-xs text-muted">A planta fica de fundo no mapa. Depois é só definir a escala.</p>
        </>
      ) : (
        <>
          <Segmented<ViewLayers>
            label="Mostrar"
            size="sm"
            value={doc.settings.layers}
            onChange={(v) => updateSettings({ layers: v })}
            options={[
              { value: 'both', label: 'Tudo' },
              { value: 'image', label: 'Imagem' },
              { value: 'vector', label: 'Desenho' },
            ]}
          />
          <label className="block">
            <span className="label">Transparência da imagem</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={b.opacity}
              onChange={(e) => updateBackdrop({ opacity: Number(e.target.value) })}
              className="w-full accent-[rgb(var(--accent))]"
            />
          </label>
          <button
            className={cx('btn-secondary w-full', !b.calibrated && 'border-accent text-accent')}
            onClick={calib.start}
            data-testid="calibrate"
          >
            <Ruler size={16} /> {b.calibrated ? 'Refazer escala' : 'Definir escala (2 cliques)'}
          </button>
          <button className="btn-secondary w-full" onClick={detect.run} disabled={detect.busy}>
            {detect.busy ? <Spinner /> : <Wand2 size={16} />} Sugerir paredes pela imagem
          </button>
          <div className="flex gap-2">
            <button className="btn-ghost flex-1 text-xs" onClick={() => fileRef.current?.click()}>
              Trocar
            </button>
            <button className="btn-ghost flex-1 text-xs text-danger" onClick={() => setBackdrop(null)}>
              <Trash2 size={14} /> Remover
            </button>
          </div>
        </>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.pdf,.heic,.heif"
        className="hidden"
        data-testid="floorplan-file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = '';
        }}
      />
    </section>
  );

  return (
    <div className="flex h-full">
      {!mobile && (
        <aside
          className="flex w-[260px] shrink-0 flex-col gap-5 overflow-auto border-r border-line bg-surface p-4 scrollbar-thin"
          aria-label="Ferramentas do salão"
        >
          {palette}
          {backdropPanel}
          <section className="space-y-1">
            <Switch
              label="Alinhar à grade"
              checked={doc.settings.snap}
              onChange={(v) => updateSettings({ snap: v })}
            />
          </section>
          <button className="btn-primary mt-auto" onClick={() => useUi.getState().set({ tab: 'seating' })}>
            Próximo: mesas <ArrowRight size={16} />
          </button>
        </aside>
      )}
      <div className="relative min-w-0 flex-1">
        <Canvas
          mode="layout"
          doc={doc}
          readOnly={!editable}
          onToolClick={calib.click}
          overlay={
            <>
              <CalibrationOverlay state={calib} />
              <DetectionOverlay state={detect} />
            </>
          }
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-2 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="pointer-events-auto flex rounded-xl border border-line bg-surface p-1 shadow-soft"
              role="toolbar"
              aria-label="Ferramentas de desenho"
            >
              {tools.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTool(t.id)}
                  aria-pressed={tool === t.id}
                  title={t.hint}
                  className={cx(
                    'flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-sm',
                    tool === t.id ? 'bg-accent text-accent-ink' : 'text-ink hover:bg-sunken',
                  )}
                  data-testid={`tool-${t.id}`}
                >
                  {t.icon}
                  <span className="hidden lg:inline">{t.label}</span>
                </button>
              ))}
            </div>
            <button
              className={cx(
                'pointer-events-auto btn shadow-soft',
                doc.settings.snap ? 'bg-accent-soft text-accent' : 'border border-line bg-surface',
              )}
              onClick={() => updateSettings({ snap: !doc.settings.snap })}
              aria-pressed={doc.settings.snap}
              title="Alinhar à grade"
            >
              <Magnet size={16} />
            </button>
          </div>
          {(tool === 'wall' || tool === 'door' || tool === 'window') && (
            <div
              className="pointer-events-auto self-start rounded-full bg-ink px-4 py-2 text-xs text-surface shadow-lift"
              role="status"
            >
              {tools.find((t) => t.id === tool)?.hint} Segure Alt para soltar da grade.
            </div>
          )}
          {calib.phase !== 'idle' && calib.phase !== 'enter' && (
            <div
              className="pointer-events-auto self-start rounded-full bg-ink px-4 py-2 text-xs text-surface shadow-lift"
              role="status"
            >
              {calib.phase === 'p1'
                ? 'Clique no início de uma parede ou de algo que você sabe o comprimento.'
                : 'Agora clique na outra ponta.'}
              <button className="ml-3 underline" onClick={calib.cancel}>
                Cancelar
              </button>
            </div>
          )}
          {detect.segments && <DetectionBar state={detect} />}
        </div>
        {selection.length > 0 && (
          <div
            className={cx(
              'pointer-events-none absolute flex flex-col',
              mobile ? 'inset-x-2 bottom-28 max-h-[50%]' : 'bottom-3 right-3 top-16 w-80',
            )}
          >
            <div className="pointer-events-auto min-h-0">
              <Inspector doc={doc} editable={editable} mode="layout" />
            </div>
          </div>
        )}
        {mobile && (
          <div className="absolute inset-x-0 bottom-0 z-10 max-h-[45%] overflow-auto border-t border-line bg-surface p-3 shadow-lift">
            <details>
              <summary className="flex min-h-[44px] cursor-pointer items-center font-medium">
                Adicionar mesas, itens e planta
              </summary>
              <div className="mt-3 space-y-4">
                {palette}
                {backdropPanel}
              </div>
            </details>
          </div>
        )}
        {calib.phase === 'enter' && <CalibrationDialog state={calib} />}
      </div>
    </div>
  );
}

function DetectionBar({ state }: { state: ReturnType<typeof useDetection> }) {
  const n = state.segments?.filter((s) => s.on).length ?? 0;
  return (
    <div
      className="pointer-events-auto flex max-w-xl flex-wrap items-center gap-2 self-start rounded-2xl border border-accent/40 bg-surface p-3 text-sm shadow-lift"
      role="region"
      aria-label="Sugestões de parede"
    >
      <Wand2 size={16} className="text-accent" />
      <span className="flex-1">
        <strong>{state.segments!.length} paredes sugeridas.</strong> Clique em uma linha tracejada para
        incluir ou tirar. É uma estimativa; corrija com a ferramenta Parede.
      </span>
      <button className="btn-ghost h-9 min-h-0" onClick={state.discard}>
        Descartar
      </button>
      <button className="btn-primary h-9 min-h-0" onClick={state.accept} disabled={!n}>
        Adicionar {n} paredes
      </button>
    </div>
  );
}
