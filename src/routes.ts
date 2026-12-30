export type ScreenId =
  | 'home'
  | 'live'
  | 'visible'
  | 'search'
  | 'detail'
  | 'location'
  | 'calibration'
  | 'settings';

export interface HomeMenuItem {
  id: Exclude<ScreenId, 'home' | 'detail'>;
  label: string;
}

export const HOME_ITEMS: readonly HomeMenuItem[] = [
  { id: 'live', label: 'Guarda il cielo' },
  { id: 'visible', label: 'Visibili stanotte' },
  { id: 'search', label: 'Cerca costellazione' },
  { id: 'location', label: 'Posizione' },
  { id: 'calibration', label: 'Calibrazione' },
  { id: 'settings', label: 'Impostazioni e crediti' },
] as const;
