/** Buttons that call each weather and choose the hour. */
import { WEATHER_KINDS, type WeatherKind } from 'guigo-voxel-world-creator';
import type { Atmosphere } from 'guigo-voxel-world-creator/render';

const LABELS: Record<WeatherKind, string> = { normal: 'Normal', sunny: 'Sol forte', cloudy: 'Nublado', rain: 'Chuva', storm: 'Tempestade', snow: 'Neve', sandstorm: 'Areia' };
const HOURS = [['Dia', 11, 'Tecla N'], ['Pôr do sol', 17.6, ''], ['Noite', 22, 'Tecla N']] as const;
/** Seconds of a day while the clock runs. */
const DAY = 120;

export interface WeatherBar { /** Handles a key; false when it is not one of these. */ key(code: string): boolean; /** Call now and then. */ refresh(): void }

export function createWeatherBar(root: HTMLElement, air: Atmosphere): WeatherBar {
  const button = (label: string, title: string, run: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.title = title; b.onclick = () => { run(); refresh(); b.blur(); };
    return b;
  };
  const group = (label: string, items: HTMLElement[]): void => {
    const g = document.createElement('div');
    g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); g.append(...items); root.append(g);
  };
  const kinds = WEATHER_KINDS.map((k, i) => button(LABELS[k], `Tecla ${i + 1}`, () => air.setWeather(k)));
  const goTo = (hour: number): void => { air.dayLength = 0; air.setHour(hour, true); };
  const hours = HOURS.map(([label, hour, title]) => button(label, title, () => goTo(hour)));
  const cycle = button('Ciclo', 'O tempo passa: um dia dura 2 minutos', () => { air.dayLength = air.dayLength ? 0 : DAY; });
  const clock = document.createElement('output');
  clock.setAttribute('aria-label', 'Hora');
  group('Clima', kinds); group('Hora do dia', [...hours, cycle, clock]);

  function refresh(): void {
    kinds.forEach((b, i) => b.setAttribute('aria-pressed', String(WEATHER_KINDS[i] === air.weather)));
    cycle.setAttribute('aria-pressed', String(air.dayLength > 0));
    const minutes = Math.floor(air.hour * 6) * 10, text = `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    if (clock.value !== text) clock.value = text;
  }
  refresh();
  return {
    refresh,
    key(code) {
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(code), b = n ? kinds[Number(n[1]) - 1] : undefined;
      if (b) b.click(); else if (code === 'KeyN') goTo(air.darkness > 0.5 ? 11 : 22); else return false;
      return true;
    },
  };
}
