import { useCallback, useEffect, useRef, useState } from 'react';
import { App as MrbdApp } from '@wearables-ui-toolkit/mrbd/App';
import { Page } from '@wearables-ui-toolkit/mrbd/Page';
import { classifyLocationStatus } from './location/geolocation';
import { loadSavedLocation } from './location/storage';
import type { LocationState } from './location/types';
import { HOME_ITEMS, type ScreenId } from './routes';
import { CalibrationScreen } from './screens/CalibrationScreen';
import { DetailScreen } from './screens/DetailScreen';
import { DiagnosticsScreen } from './screens/DiagnosticsScreen';
import { LiveSkyScreen } from './screens/LiveSkyScreen';
import { LocationScreen } from './screens/LocationScreen';
import { SearchScreen } from './screens/SearchScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { VisibleScreen } from './screens/VisibleScreen';
import { loadCalibration } from './sensors/calibration-storage';
import type { CalibrationData } from './sensors/types';
import { loadSettings, type AppSettings } from './storage/settings';

function parseInitialHash(): { screen: ScreenId; code?: string } {
  if (typeof window === 'undefined') return { screen: 'home' };
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw || raw === 'home') return { screen: 'home' };
  const validScreens: readonly ScreenId[] = [
    'live', 'visible', 'search', 'location', 'calibration', 'settings', 'diagnostics',
  ];
  if (validScreens.includes(raw as ScreenId)) {
    return { screen: raw as ScreenId };
  }
  if (raw.startsWith('detail-') && raw.length > 7) {
    return { screen: 'detail', code: raw.slice(7) };
  }
  return { screen: 'home' };
}

export function App() {
  const initialRoute = parseInitialHash();
  const [screen, setScreen] = useState<ScreenId>(initialRoute.screen);
  const [selectedCode, setSelectedCode] = useState<string>(initialRoute.code ?? 'Ori');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [lastFocusedId, setLastFocusedId] = useState<ScreenId>('live');
  const buttonRefs = useRef<Partial<Record<ScreenId, HTMLButtonElement | null>>>({});

  const [locationState, setLocationState] = useState<LocationState>(() => {
    const saved = loadSavedLocation();
    if (!saved) return { status: 'idle', location: null };
    const status = classifyLocationStatus(saved);
    return {
      status,
      location: saved,
      errorMessage:
        status === 'stale-or-inaccurate'
          ? 'Posizione vecchia o imprecisa: aggiorna GPS o inserisci manualmente.'
          : undefined,
    };
  });

  const [calibration, setCalibration] = useState<CalibrationData>(() => loadCalibration());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const openScreen = useCallback((id: ScreenId) => {
    if (id !== 'detail') setLastFocusedId(id);
    window.history.pushState({ screen: id }, '', `#${id}`);
    setScreen(id);
  }, []);

  const openDetail = useCallback((code: string) => {
    setSelectedCode(code);
    window.history.pushState({ screen: 'detail', code }, '', `#detail-${code}`);
    setScreen('detail');
  }, []);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const next = (event.state?.screen as ScreenId | undefined) ?? 'home';
      if (event.state?.code) setSelectedCode(event.state.code as string);
      setScreen(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (screen === 'home') {
      const target = buttonRefs.current[lastFocusedId] ?? buttonRefs.current.live;
      target?.focus();
    }
  }, [screen, lastFocusedId]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    if (screen !== 'home') return;
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();

    const active = document.activeElement;
    const currentIndex = HOME_ITEMS.findIndex((item) => buttonRefs.current[item.id] === active);
    const baseIndex = currentIndex === -1 ? 0 : currentIndex;
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    const nextIndex = (baseIndex + delta + HOME_ITEMS.length) % HOME_ITEMS.length;
    buttonRefs.current[HOME_ITEMS[nextIndex].id]?.focus();
  };

  const activeItem = HOME_ITEMS.find((item) => item.id === screen);
  const locBadge = locationState.location
    ? locationState.location.source === 'gps'
      ? locationState.status === 'stale-or-inaccurate'
        ? 'GPS (vecchio)'
        : 'GPS'
      : 'Manuale'
    : 'Non impostata';

  return (
    <MrbdApp>
      <Page
        headerText={
          screen === 'home'
            ? 'Cielo Vivo'
            : screen === 'detail'
              ? `Dettaglio · ${selectedCode}`
              : activeItem?.label ?? 'Cielo Vivo'
        }
        headerMetadata={screen === 'home' ? locBadge : 'Guida approssimativa'}
        enableSystemBarInset={false}
      >
        <div className="app-shell">
          {screen === 'home' && (
            <ul className="menu-list compact-home" role="menu" aria-label="Menu principale" onKeyDown={handleKeyDown}>
              {HOME_ITEMS.map((item) => (
                <li key={item.id} role="none">
                  <button
                    ref={(el) => {
                      buttonRefs.current[item.id] = el;
                    }}
                    type="button"
                    role="menuitem"
                    className="menu-button compact-item"
                    onClick={() => openScreen(item.id)}
                  >
                    <span>{item.label}</span>
                    <span className="menu-badge">{item.id === 'location' ? locBadge : 'Apri'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {screen === 'live' && (
            <LiveSkyScreen
              location={locationState.location}
              calibration={calibration}
              fovDeg={settings.fovDeg}
              showLines={settings.showLines}
              showLabels={settings.showLabels}
              showBelowHorizon={settings.showBelowHorizon}
              onGoLocation={() => openScreen('location')}
              onGoCalibration={() => openScreen('calibration')}
            />
          )}

          {screen === 'visible' && (
            <VisibleScreen
              location={locationState.location}
              onGoLocation={() => openScreen('location')}
              onSelectConstellation={openDetail}
            />
          )}

          {screen === 'search' && (
            <SearchScreen
              query={searchQuery}
              onQueryChange={setSearchQuery}
              onSelectConstellation={openDetail}
            />
          )}

          {screen === 'detail' && (
            <DetailScreen
              code={selectedCode}
              location={locationState.location}
              currentGaze={null}
              onOpenLive={() => openScreen('live')}
            />
          )}

          {screen === 'location' && (
            <LocationScreen locationState={locationState} onChange={setLocationState} />
          )}

          {screen === 'calibration' && (
            <CalibrationScreen
              calibration={calibration}
              onSaveCalibration={setCalibration}
              onOpenDiagnostics={() => openScreen('diagnostics')}
            />
          )}

          {screen === 'diagnostics' && (
            <DiagnosticsScreen calibration={calibration} />
          )}

          {screen === 'settings' && (
            <SettingsScreen
              settings={settings}
              onSettingsChange={setSettings}
              onClearAll={() => {
                setLocationState({ status: 'idle', location: null });
                setCalibration({ schemaVersion: 1, azimuthOffsetDeg: 0, altitudeOffsetDeg: 0, updatedAtUtc: '' });
              }}
            />
          )}
        </div>
      </Page>
    </MrbdApp>
  );
}
