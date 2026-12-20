import { NativeModules, TurboModuleRegistry } from 'react-native';

import { supabase } from '@/services/supabase/client';

import { SIGNED_OUT, fetchSnapshot, type WidgetSnapshot } from './snapshot';

type WidgetLib = typeof import('react-native-android-widget');
type WidgetTaskHandlerProps = import('react-native-android-widget').WidgetTaskHandlerProps;
type MMKV = ReturnType<typeof import('react-native-mmkv').createMMKV>;

/** Must match the widget's name in app.config.ts. */
export const WIDGET_NAME = 'Us';

// Expo Go has neither the widget module nor MMKV, and the widget library
// throws as soon as it's imported without its module. Load both only in
// installed builds.
export const widgetSupported =
  (TurboModuleRegistry.get('AndroidWidget') != null || NativeModules.AndroidWidget != null) &&
  TurboModuleRegistry.get('NitroModules') != null;

/* eslint-disable @typescript-eslint/no-require-imports */
const lib = (): WidgetLib => require('react-native-android-widget');
const view = (): typeof import('./UsWidget.android') => require('./UsWidget.android');
let storeCache: MMKV | null = null;
const store = (): MMKV =>
  (storeCache ??= (require('react-native-mmkv') as typeof import('react-native-mmkv')).createMMKV({
    id: 'olw-widget',
  }));
/* eslint-enable @typescript-eslint/no-require-imports */

const KEY = 'snapshot.v1';

function cached(): WidgetSnapshot {
  try {
    const raw = store().getString(KEY);
    return raw ? (JSON.parse(raw) as WidgetSnapshot) : SIGNED_OUT;
  } catch {
    return SIGNED_OUT;
  }
}

function render(snapshot: WidgetSnapshot, height: number) {
  const { UsWidget } = view();
  return <UsWidget snapshot={snapshot} height={height} />;
}

/** Saves a snapshot and redraws every copy of the widget on the home screen. */
export async function showOnWidget(snapshot: WidgetSnapshot) {
  if (!widgetSupported) return;
  store().set(KEY, JSON.stringify(snapshot));
  await lib().requestWidgetUpdate({
    widgetName: WIDGET_NAME,
    renderWidget: (info) => render(snapshot, info.height),
  });
}

/** Fetches fresh data and redraws. Safe to call often; failures keep the last picture. */
export async function refreshWidget() {
  if (!widgetSupported) return;
  try {
    if (!(await lib().getWidgetInfo(WIDGET_NAME)).length) return;
    await showOnWidget(await fetchSnapshot(supabase));
  } catch {
    // Offline or signed out mid-refresh: the widget keeps what it had.
  }
}

/** Removes personal details from the widget, for signing out. */
export async function clearWidget() {
  try {
    await showOnWidget(SIGNED_OUT);
  } catch {
    // No widget on the home screen.
  }
}

/** Asks the launcher to add the widget. Resolves false where that isn't supported. */
export async function pinWidget(): Promise<boolean> {
  if (!widgetSupported) return false;
  try {
    return await lib().requestPinWidget({ widgetName: WIDGET_NAME });
  } catch {
    return false;
  }
}

/** Runs when Android adds, resizes or periodically updates the widget. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const height = props.widgetInfo.height;
      props.renderWidget(render(cached(), height));
      try {
        const fresh = await fetchSnapshot(supabase);
        store().set(KEY, JSON.stringify(fresh));
        props.renderWidget(render(fresh, height));
      } catch {
        // Keep the cached picture.
      }
      break;
    }
    default:
      break;
  }
}

/** Hooks the handler up so Android can redraw without opening the app. */
export function registerWidget() {
  if (widgetSupported) lib().registerWidgetTaskHandler(widgetTaskHandler);
}
