import { redirect } from 'next/navigation';
import { ROUTES } from '@/router/routes';

export default function RootPage() {
  redirect(ROUTES.LOGIN);
}
