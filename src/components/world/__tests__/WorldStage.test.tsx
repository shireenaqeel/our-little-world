import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { randomLook } from '@/features/avatar/look';
import type { Mood } from '@/features/world/mood';
import { OBJECT_INFO, OBJECT_ORDER } from '@/features/world/objects';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { WorldStage, type RoomPerson } from '../WorldStage';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const people: RoomPerson[] = [
  { id: 'a', name: 'Sam', look: randomLook(() => 0), isMe: true, mood: null },
  { id: 'b', name: 'Alex', look: randomLook(() => 0.5), isMe: false, mood: 'rainbow' },
];

const stage = (onSetMood?: (m: Mood | null) => Promise<unknown>) => (
  <ThemeProvider>
    <WorldStage people={people} onSetMood={onSetMood} />
  </ThemeProvider>
);

describe('WorldStage', () => {
  // Walking is covered in the browser; here avatars move straight to the spot.
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it('has a button for every place in the room', async () => {
    await render(stage());
    for (const id of OBJECT_ORDER) {
      expect(
        screen.getByRole('button', { name: new RegExp(`^${OBJECT_INFO[id].label}:`) }),
      ).toBeTruthy();
    }
  });

  it('opens a place from its button and links to the tab that holds it today', async () => {
    const { router } = jest.requireMock('expo-router') as { router: { push: jest.Mock } };
    await render(stage());
    await fireEvent.press(screen.getByRole('button', { name: /^Date deck:/ }));
    expect(await screen.findByText(OBJECT_INFO.deck.description)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Open Discover' }));
    expect(router.push).toHaveBeenCalledWith('/discover');
  });

  it('says when a place has nothing behind it yet', async () => {
    await render(stage());
    await fireEvent.press(screen.getByRole('button', { name: /^Our plant:/ }));
    expect(await screen.findByText('Coming soon.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Open / })).toBeNull();
  });

  it('opens a finished place without the coming-soon note', async () => {
    const { router } = jest.requireMock('expo-router') as { router: { push: jest.Mock } };
    await render(stage());
    await fireEvent.press(screen.getByRole('button', { name: /^Little jar:/ }));
    expect(await screen.findByText(OBJECT_INFO.jar.description)).toBeTruthy();
    expect(screen.queryByText(/Coming soon/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Open the jar' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/letters', params: { view: 'jar' } });
  });

  it("shows your partner's weather and lets you set yours", async () => {
    const onSetMood = jest.fn().mockResolvedValue(undefined);
    await render(stage(onSetMood));
    expect(screen.getByLabelText("Alex's weather today: Rainbow")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Set your weather for today' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Sleepy' }));
    expect(onSetMood).toHaveBeenCalledWith('sleepy');
    await waitFor(() => expect(screen.queryByRole('radiogroup')).toBeNull());
  });
});
