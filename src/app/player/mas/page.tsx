import Link from 'next/link';
import {
  Apple,
  BookOpen,
  CalendarRange,
  ChevronRight,
  HeartPulse,
  MessageSquare,
  Stethoscope,
  Swords,
  User,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { requireAthlete } from '@/lib/auth/guards';
import { Card, PageHeader } from '@/components/ui/primitives';
import { LogoutButton } from '@/components/shell/logout-button';

export const metadata = { title: 'Más' };

interface Entrada {
  href: string;
  label: string;
  description: string;
  icon: ReactNode;
}

const ENTRADAS: Entrada[] = [
  {
    href: '/player/salud',
    label: 'Salud',
    description: 'Tu pauta, lo que has registrado y cuándo parar.',
    icon: <Stethoscope className="h-5 w-5" />,
  },
  {
    href: '/player/wellness',
    label: 'Bienestar',
    description: 'Sueño, energía, fatiga, dolor y calambres.',
    icon: <HeartPulse className="h-5 w-5" />,
  },
  {
    href: '/player/calendario',
    label: 'Calendario',
    description: 'Partidos y entrenamientos importados, con su estado.',
    icon: <CalendarRange className="h-5 w-5" />,
  },
  {
    href: '/player/partidos',
    label: 'Partidos',
    description: 'Ficha de partido y revisión del vídeo.',
    icon: <Swords className="h-5 w-5" />,
  },
  {
    href: '/player/nutricion',
    label: 'Nutrición',
    description: 'Menú del comedor y estructura del día.',
    icon: <Apple className="h-5 w-5" />,
  },
  {
    href: '/player/ciencia',
    label: 'Ciencia',
    description: 'De dónde sale cada cosa y hasta dónde llega.',
    icon: <BookOpen className="h-5 w-5" />,
  },
  {
    href: '/player/messages',
    label: 'Mensajes',
    description: 'Hablar con tu entrenador.',
    icon: <MessageSquare className="h-5 w-5" />,
  },
  {
    href: '/player/profile',
    label: 'Perfil',
    description: 'Tus datos y los ajustes de la cuenta.',
    icon: <User className="h-5 w-5" />,
  },
];

export default async function PlayerMasPage() {
  await requireAthlete();

  return (
    <div className="space-y-5">
      <PageHeader title="Más" />

      <Card className="p-1.5">
        <ul>
          {ENTRADAS.map((entrada) => (
            <li key={entrada.href}>
              <Link
                href={entrada.href}
                className="flex items-center gap-3.5 rounded-xl px-3 py-3.5 transition-colors hover:bg-ink-800"
              >
                <span className="shrink-0 text-ink-400">{entrada.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink-50">{entrada.label}</span>
                  <span className="block text-xs text-ink-500">{entrada.description}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-600" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <LogoutButton className="w-full rounded-xl border border-ink-800 px-4 py-3 text-sm font-medium text-ink-300 transition-colors hover:border-danger-500/40 hover:text-danger-500">
        Cerrar sesión
      </LogoutButton>
    </div>
  );
}
