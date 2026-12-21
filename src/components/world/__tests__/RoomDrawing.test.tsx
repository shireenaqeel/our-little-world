import { render } from '@testing-library/react-native';

import { ROOM_THEMES, roomLighting } from '@/features/world/room-themes';

import { RoomDrawing } from '../RoomDrawing';

const PHASES = ['dawn', 'day', 'dusk', 'night'] as const;

describe('RoomDrawing', () => {
  it.each(ROOM_THEMES.map((t) => [t.id, t] as const))(
    'draws the %s room at every time of day, with the date on the calendar',
    async (_id, theme) => {
      for (const phase of PHASES) {
        const { unmount, toJSON } = await render(
          <RoomDrawing
            width={360}
            height={350}
            theme={theme}
            lighting={roomLighting(phase)}
            calendarNumber={21}
            leaves={13}
            blooms={6}
            gymStreak={3}
            showTags
          />,
        );
        // SVG text isn't exposed as text in tests, so look in the rendered tree.
        expect(JSON.stringify(toJSON())).toContain('"21"');
        await unmount();
      }
    },
  );

  it('stops its timers when the room goes away', async () => {
    const started = jest.spyOn(global, 'setInterval');
    const cleared = jest.spyOn(global, 'clearInterval');
    const monsoon = ROOM_THEMES.find((t) => t.id === 'monsoon')!;
    const { unmount } = await render(
      <RoomDrawing
        width={360}
        height={350}
        theme={monsoon}
        lighting={roomLighting('night')}
        calendarNumber={1}
        leaves={5}
        showTags={false}
        animate
      />,
    );
    const ids = started.mock.results.map((r) => r.value);
    expect(ids.length).toBeGreaterThan(0);
    await unmount();
    for (const id of ids) expect(cleared).toHaveBeenCalledWith(id);
    started.mockRestore();
    cleared.mockRestore();
  });
});
