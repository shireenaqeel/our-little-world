import { FlexWidget, TextWidget } from 'react-native-android-widget';

import { WIDGET_LINKS, widgetLines, type WidgetSnapshot } from './snapshot';

const INK = '#2B2233';
const MUTED = '#6E6170';
const CARD = '#FFFDF7';
const SOFT = '#F3E6D8';

/** The home-screen widget: how your partner is doing, a note or the question, and a counter. */
export function UsWidget({ snapshot, height }: { snapshot: WidgetSnapshot; height: number }) {
  const l = widgetLines(snapshot);
  const roomy = height >= 150;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: CARD,
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: WIDGET_LINKS.checkIn }}
        style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}
      >
        <TextWidget text={l.emoji} style={{ fontSize: 30, marginRight: 10 }} />
        <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
          <TextWidget
            text={l.title}
            maxLines={1}
            truncate="END"
            style={{ fontSize: 16, fontWeight: '700', color: INK }}
          />
          <TextWidget
            text={l.subtitle}
            maxLines={roomy ? 2 : 1}
            truncate="END"
            style={{ fontSize: 13, color: MUTED }}
          />
        </FlexWidget>
      </FlexWidget>

      {roomy && l.middle ? (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: l.middle.uri }}
          style={{
            width: 'match_parent',
            backgroundColor: SOFT,
            borderRadius: 14,
            paddingHorizontal: 10,
            paddingVertical: 8,
          }}
        >
          <TextWidget
            text={l.middle.text}
            maxLines={2}
            truncate="END"
            style={{ fontSize: 13, color: INK }}
          />
        </FlexWidget>
      ) : null}

      {l.counter || l.streak ? (
        <FlexWidget
          style={{
            flexDirection: 'row',
            width: 'match_parent',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <TextWidget
            text={l.counter ?? ''}
            maxLines={1}
            style={{ fontSize: 13, fontWeight: '600', color: INK }}
          />
          <TextWidget text={l.streak ?? ''} style={{ fontSize: 13, color: INK }} />
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );
}
