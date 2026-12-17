import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Clock, Eye, FileUp, Pencil, Sparkles, Trash2, Users } from 'lucide-react';
import { Spinner } from '../components/ui';
import { GROUP_COLORS } from '../lib/colors';
import type { PlanDoc } from '../model/types';
import { navigate } from '../lib/router';
import { useTheme } from '../lib/theme';
import { BackendError } from '../persistence/backend';
import { cloudConfigured, getBackend } from '../persistence/index';
import { normalizeDoc } from '../persistence/migrate';
import { forgetPlan, getRecent, type RecentPlan } from '../persistence/recent';
import { createPlan } from '../persistence/session';
import { toast } from '../store/toastStore';

export function Hero() {
  const seats = Array.from({ length: 8 }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 8;
    return { x: 100 + 70 * Math.cos(a), y: 100 + 70 * Math.sin(a), i };
  });
  return (
    <svg viewBox="0 0 200 200" className="h-48 w-48 sm:h-56 sm:w-56" aria-hidden>
      <circle cx="100" cy="100" r="46" className="fill-surface stroke-line" strokeWidth="2" />
      <text
        x="100"
        y="98"
        textAnchor="middle"
        className="fill-ink font-display"
        fontSize="16"
        fontWeight="600"
      >
        Mesa 1
      </text>
      <text x="100" y="114" textAnchor="middle" className="fill-muted" fontSize="10">
        6 / 8
      </text>
      {seats.map((s) => (
        <circle
          key={s.i}
          cx={s.x}
          cy={s.y}
          r="13"
          fill={s.i < 6 ? GROUP_COLORS[s.i] : 'none'}
          className={s.i < 6 ? '' : 'stroke-line'}
          strokeDasharray={s.i < 6 ? undefined : '3 3'}
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

type CloudCheck =
  { state: 'checking' } | { state: 'ok' } | { state: 'fail'; message: string; detail?: string };

/** Tells the owner right away whether the Supabase keys and database setup actually work. */
function CloudStatus() {
  const [check, setCheck] = useState<CloudCheck>({ state: 'checking' });
  useEffect(() => {
    let alive = true;
    getBackend()
      .then((b) => b.ping())
      .then(
        (r) =>
          alive &&
          setCheck(
            r.ok ? { state: 'ok' } : { state: 'fail', message: r.error.message, detail: r.error.detail },
          ),
      )
      .catch((e) => alive && setCheck({ state: 'fail', message: (e as Error).message }));
    return () => {
      alive = false;
    };
  }, []);
  if (check.state === 'checking')
    return (
      <p className="mb-8 text-sm text-muted" role="status">
        Verificando a nuvem…
      </p>
    );
  if (check.state === 'ok')
    return (
      <p className="mb-8 flex items-center gap-2 text-sm text-ok" role="status" data-testid="cloud-ok">
        <Check size={14} /> Nuvem conectada: os planos ficam salvos online e podem ser compartilhados.
      </p>
    );
  return (
    <div
      className="mb-8 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
      role="alert"
      data-testid="cloud-fail"
    >
      <strong>A nuvem não está funcionando.</strong> {check.message}
      {check.detail && <div className="mt-1 break-words font-mono text-xs opacity-80">{check.detail}</div>}
      <div className="mt-1 text-xs opacity-80">Planos criados agora ficam salvos neste aparelho.</div>
    </div>
  );
}

export function Home() {
  const [busy, setBusy] = useState<null | 'new' | 'demo' | 'file'>(null);
  const [recent, setRecent] = useState<RecentPlan[]>(() => getRecent());
  const fileRef = useRef<HTMLInputElement>(null);
  const [dark, toggleTheme] = useTheme();

  const start = async (kind: 'new' | 'demo', doc?: PlanDoc) => {
    setBusy(doc ? 'file' : kind);
    try {
      await createPlan({ demo: kind === 'demo', doc });
    } catch (e) {
      const msg =
        e instanceof BackendError && (e.code === 'network' || e.code === 'unavailable')
          ? 'Não foi possível falar com o servidor. Confira a internet e tente de novo.'
          : `Não deu para criar o plano: ${(e as Error).message}`;
      toast.error(msg);
    } finally {
      setBusy(null);
    }
  };

  const restore = async (f: File) => {
    try {
      const doc = normalizeDoc(JSON.parse(await f.text()));
      await start('new', doc);
    } catch (e) {
      toast.error((e as Error).message || 'Não foi possível ler esse arquivo.');
    }
  };

  return (
    <div className="min-h-full">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2">
          <img src="./favicon.svg" alt="" className="h-7 w-7" />
          <span className="font-display text-xl font-semibold">Mesas da formatura</span>
        </div>
        <button className="btn-ghost" onClick={toggleTheme} aria-pressed={dark}>
          {dark ? 'Modo claro' : 'Modo escuro'}
        </button>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-16">
        <section className="grid items-center gap-8 py-8 sm:grid-cols-[1fr_auto] sm:py-14">
          <div>
            <h1 className="font-display text-5xl font-semibold leading-[1.05] sm:text-6xl">
              Cada formando,
              <br />
              <span className="italic text-accent">cada mesa.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Veja em que mesa está cada convidado de cada formando, arraste para mudar e compartilhe o link
              com a turma.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                className="btn-primary h-12 px-5 text-base"
                onClick={() => start('new')}
                disabled={!!busy}
                data-testid="create-plan"
              >
                {busy === 'new' ? <Spinner /> : <Pencil size={18} />} Criar plano
              </button>
              <button
                className="btn-secondary h-12 px-5 text-base"
                onClick={() => start('demo')}
                disabled={!!busy}
                data-testid="load-demo"
              >
                {busy === 'demo' ? <Spinner /> : <Sparkles size={18} />} Ver um exemplo
              </button>
            </div>
            <button
              className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
              onClick={() => fileRef.current?.click()}
            >
              <FileUp size={14} /> Abrir um backup
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void restore(f);
                e.target.value = '';
              }}
            />
          </div>
          <div className="hidden justify-center sm:flex">
            <Hero />
          </div>
        </section>

        {cloudConfigured() && <CloudStatus />}

        {!cloudConfigured() && (
          <div
            className="mb-8 rounded-xl border border-line bg-sunken px-4 py-3 text-sm text-muted"
            role="note"
          >
            <strong className="text-ink">Modo local.</strong> Os planos ficam salvos só neste navegador.
          </div>
        )}

        {recent.length > 0 && (
          <section aria-labelledby="recent-h">
            <h2
              id="recent-h"
              className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted"
            >
              <Clock size={14} /> Planos recentes
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {recent.map((r) => (
                <li key={r.token} className="card group flex items-center gap-3 p-3 pl-4">
                  <button
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    onClick={() => navigate(`/${r.role === 'edit' ? 'e' : 'v'}/${r.token}`)}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      {r.role === 'edit' ? <Pencil size={16} /> : <Eye size={16} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{r.name}</div>
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <span>{r.role === 'edit' ? 'Pode editar' : 'Só ver'}</span>·
                        {r.guests != null && (
                          <span className="inline-flex items-center gap-1">
                            <Users size={11} /> {r.guests}
                          </span>
                        )}
                        <span>· {new Date(r.openedAt).toLocaleDateString('pt-BR')}</span>
                      </div>
                    </div>
                    <ArrowRight
                      size={16}
                      className="text-muted transition-transform group-hover:translate-x-0.5"
                    />
                  </button>
                  <button
                    className="icon-btn text-muted"
                    aria-label={`Tirar ${r.name} dos recentes`}
                    title="Tirar desta lista (o plano não é excluído)"
                    onClick={() => {
                      forgetPlan(r.token);
                      setRecent(getRecent());
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
