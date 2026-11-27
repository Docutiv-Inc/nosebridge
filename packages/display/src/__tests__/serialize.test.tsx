import { Button, ButtonGroup, FlexBox, Icon, Image, Text } from '../components';
import { serializeContent } from '../serialize';

function Row({ title }: { title: string }) {
  return (
    <FlexBox direction="row" onPress={() => {}} id={title}>
      <Text>{title}</Text>
    </FlexBox>
  );
}

describe('serializeContent', () => {
  it('serializes a screen with defaults filled in', () => {
    const onStart = jest.fn();
    const { root, handlers } = serializeContent(
      <FlexBox gap={12} padding={16} paddingTop={4}>
        <Text variant="heading">Step {2} of 5</Text>
        <Image source={{ uri: 'https://example.com/a.png' }} cornerRadius="medium" />
        <Icon name="arrowULeft" variant="outline" flexGrow={1} />
        <Button label="Start" icon="arrowRight" onPress={onStart} autoFocus />
      </FlexBox>,
    );

    expect(root).toEqual({
      type: 'flexBox',
      direction: 'column',
      gap: 12,
      alignment: 'start',
      crossAlignment: 'start',
      wrap: false,
      padding: { top: 4, bottom: 16, start: 16, end: 16 },
      background: 'none',
      children: [
        { type: 'text', content: 'Step 2 of 5', variant: 'heading', color: 'primary' },
        {
          type: 'image',
          uri: 'https://example.com/a.png',
          inline: false,
          size: 'fill',
          cornerRadius: 'medium',
        },
        { type: 'icon', name: 'arrowULeft', variant: 'outline', flexGrow: 1 },
        {
          type: 'button',
          label: 'Start',
          variant: 'primary',
          icon: 'arrowRight',
          pressId: '#0',
          autoFocus: true,
        },
      ],
    });
    handlers.get('#0')?.();
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('expands function components, fragments, arrays and conditionals', () => {
    const { root, handlers } = serializeContent(
      <>
        {['a', 'b'].map((t) => (
          <Row key={t} title={t} />
        ))}
        {false}
        {null}
      </>,
    );
    expect(root.children.map((c) => c.type === 'flexBox' && c.pressId)).toEqual(['a', 'b']);
    expect([...handlers.keys()]).toEqual(['a', 'b']);
  });

  it('wraps content that is not a single FlexBox', () => {
    const { root } = serializeContent(<Text>Hi</Text>);
    expect(root.type).toBe('flexBox');
    expect(root.children).toHaveLength(1);
  });

  it('marks non-https images as inline', () => {
    const { root } = serializeContent(
      <FlexBox>
        <Image source={{ uri: 'file:///tmp/a.png' }} />
      </FlexBox>,
    );
    expect(root.children[0]).toMatchObject({ type: 'image', inline: true });
  });

  it('only accepts Buttons in a ButtonGroup', () => {
    expect(() =>
      serializeContent(
        <ButtonGroup>
          <Text>nope</Text>
        </ButtonGroup>,
      ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_CONTENT' }));
  });

  it('rejects unknown icons, duplicate ids and phone components', () => {
    // @ts-expect-error unknown icon
    expect(() => serializeContent(<Icon name="nope" />)).toThrow(/unknown icon/);
    expect(() =>
      serializeContent(
        <FlexBox>
          <Button label="a" id="x" onPress={() => {}} />
          <Button label="b" id="x" onPress={() => {}} />
        </FlexBox>,
      ),
    ).toThrow(/Duplicate id/);
    const View = 'View' as unknown as () => null;
    expect(() => serializeContent(<View />)).toThrow(/can't be shown on the glasses/);
  });
});
