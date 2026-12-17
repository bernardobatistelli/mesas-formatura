import { LinkIcon } from 'lucide-react';
import { EmptyState } from '../components/ui';
import { navigate } from '../lib/router';

export function NotFound({
  title = 'Este link não funciona',
  message = 'O link pode estar incompleto ou o plano foi removido. Peça para quem compartilhou mandar de novo.',
}: {
  title?: string;
  message?: string;
}) {
  return (
    <div className="flex h-full items-center justify-center">
      <EmptyState
        icon={<LinkIcon size={24} />}
        title={title}
        actions={
          <button className="btn-primary" onClick={() => navigate('/')}>
            Ir para o início
          </button>
        }
      >
        {message}
      </EmptyState>
    </div>
  );
}
