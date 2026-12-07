import { fireEvent, render, screen } from '@testing-library/react-native';

import { randomLook } from '@/features/avatar/look';
import { OBJECT_INFO, OBJECT_ORDER } from '@/features/world/objects';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { WorldStage, type RoomPerson } from '../WorldStage';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const people: RoomPerson[] = [
  { id: 'a', name: 'Sam', look: randomLook(() => 0), isMe: true },
  { id: 'b', name: 'Alex', look: randomLook(() => 0.5), isMe: false },
];

const stage = () => (
  <ThemeProvider>
    <WorldStage people={people} />
  </ThemeProvider>
);

describe('WorldStage', () => {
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
    fireEvent.press(screen.getByRole('button', { name: /^Date deck:/ }));
    // The sheet opens once your avatar has walked over.
    expect(
      await screen.findByText(OBJECT_INFO.deck.description, {}, { timeout: 3000 }),
    ).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Open Discover' }));
    expect(router.push).toHaveBeenCalledWith('/discover');
  });

  it('says when a place has nothing behind it yet', async () => {
    await render(stage());
    fireEvent.press(screen.getByRole('button', { name: /^Little jar:/ }));
    expect(await screen.findByText('Coming soon.', {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Open / })).toBeNull();
  });
});
