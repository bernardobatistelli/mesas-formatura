import { BackendError } from './backend';

/** What PostgREST / supabase-js / fetch hand us when a call fails. */
export interface RawError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

const short = (s: string, n = 200) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/**
 * Turn a raw failure into a BackendError with a human message and a technical `detail` line.
 * Only genuine connectivity problems are 'network'; wrong keys / missing database functions are 'config' so the
 * app says what is wrong instead of claiming to be offline.
 */
export function classifyError(e: unknown): BackendError {
  const err = (e && typeof e === 'object' ? e : {}) as RawError;
  const msg = err.message ?? String(e);
  const detail = short(
    [err.status ? `HTTP ${err.status}` : '', err.code ?? '', msg].filter(Boolean).join(' · '),
  );

  // Raised on purpose by our SQL functions when the token isn't an edit token.
  if (msg === 'forbidden') return new BackendError('forbidden', 'Este link não pode editar o plano.', detail);
  if (/doc_too_large|asset_too_large|too_large/.test(msg))
    return new BackendError('too_large', 'É grande demais para salvar.', detail);

  // Setup problems: bad key, wrong URL, SQL not run / not exposed, missing grants.
  if (
    err.status === 401 ||
    /invalid api key|invalid jwt|jwt (expired|malformed)|no api key/i.test(msg) ||
    /apikey/i.test(msg)
  )
    return new BackendError(
      'config',
      'O Supabase recusou a chave. Confira se VITE_SUPABASE_ANON_KEY é a chave anon/publishable do mesmo projeto de VITE_SUPABASE_URL.',
      detail,
    );
  if (err.code === 'PGRST125' || /invalid path specified/i.test(msg))
    return new BackendError(
      'config',
      'O endereço do Supabase tem algo a mais depois de “.supabase.co”. Use só a Project URL, por exemplo https://abcd1234.supabase.co (sem /rest/v1).',
      detail,
    );
  if (
    err.status === 404 ||
    /PGRST20[25]|42883|could not find the function|schema cache|does not exist/i.test(`${err.code} ${msg}`)
  )
    return new BackendError(
      'config',
      'O banco ainda não foi criado (ou o endereço do Supabase está errado). Rode supabase/migrations/0001_init.sql no SQL Editor do Supabase.',
      detail,
    );
  if (err.code === '42501' || /permission denied/i.test(msg))
    return new BackendError(
      'config',
      'O banco recusou o acesso às funções. Rode supabase/migrations/0001_init.sql de novo para aplicar as permissões.',
      detail,
    );

  if (err.status && err.status >= 500)
    return new BackendError('unavailable', 'O servidor está fora do ar no momento.', detail);
  if (
    err.status === 0 ||
    /failed to fetch|networkerror|network request failed|fetch failed|load failed|timeout|timed out/i.test(
      msg,
    )
  )
    return new BackendError(
      'network',
      'Não foi possível falar com o servidor. Se a internet está ok, confira VITE_SUPABASE_URL.',
      detail,
    );
  return new BackendError('unknown', 'O servidor respondeu com um erro inesperado.', detail);
}
