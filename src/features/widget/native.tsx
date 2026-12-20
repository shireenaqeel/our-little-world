// The home-screen widget is Android only; everywhere else these do nothing.
import type { WidgetSnapshot } from './snapshot';

export const WIDGET_NAME = 'Us';
export const widgetSupported = false;

export async function showOnWidget(_snapshot: WidgetSnapshot) {}
export async function refreshWidget() {}
export async function clearWidget() {}
export async function pinWidget(): Promise<boolean> {
  return false;
}
