import Can from '@/components/ui/can/index.jsx';
import AccessDenied from '@/components/ui/accessDenied/index.jsx';
import ComandasClient from './ComandasClient.jsx';

export const metadata = {
  title: 'Benedito | Comandas',
  description: 'Abertura, consumo e fechamento de comandas'
};

export default function ComandasPage() {
  return (
    <Can perform="comandas.listar" fallback={<AccessDenied />}>
      <ComandasClient />
    </Can>
  );
}
