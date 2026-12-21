import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { randomLook } from '@/features/avatar/look';
import { OBJECT_INFO, OBJECT_ORDER } from '@/features/world/objects';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { WorldStage, type RoomPerson } from '../WorldStage';

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useIsFocused: () => true }));

const people: RoomPerson[] = [
  { id: 'a', name: 'Sam', look: randomLook(() => 0), isMe: true, mood: null },
  {
    id: 'b',
    name: 'Alex',
    look: randomLook(() => 0.5),
    isMe: false,
    mood: 'rainbow',
    energy: 4,
    status: {
      activity: { id: 'gym', emoji: '🏋️', label: 'At the gym' },
      text: 'Leg day, pray for me',
    },
  },
];

const stage = (onCheckIn?: () => void) => (
  <ThemeProvider>
    <WorldStage people={people} onCheckIn={onCheckIn} />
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
    await fireEvent.press(screen.getByRole('button', { name: 'Open the date deck' }));
    expect(router.push).toHaveBeenCalledWith('/dates');
  });

  it('opens Grow together from the plant', async () => {
    const { router } = jest.requireMock('expo-router') as { router: { push: jest.Mock } };
    await render(stage());
    await fireEvent.press(screen.getByRole('button', { name: /^Our plant:/ }));
    expect(screen.queryByText(/Coming soon/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Open Grow together' }));
    expect(router.push).toHaveBeenCalledWith('/grow');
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

  it('shows how your partner is doing and opens your check-in', async () => {
    const onCheckIn = jest.fn();
    await render(stage(onCheckIn));
    expect(
      screen.getByRole('button', {
        name: 'Alex: Excited · 🏋️ At the gym, “Leg day, pray for me”',
      }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Energy 4 of 5')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Check in: how are you doing?' }));
    expect(onCheckIn).toHaveBeenCalled();
  });
});
