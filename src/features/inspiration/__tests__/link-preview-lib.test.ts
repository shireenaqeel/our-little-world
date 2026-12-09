import {
  clean,
  detectProvider,
  imageExtension,
  isIpLiteral,
  isPrivateAddress,
  normaliseUrl,
  parseMeta,
} from '../../../../supabase/functions/link-preview/lib';

describe('normaliseUrl', () => {
  it('accepts ordinary web links and drops the fragment', () => {
    expect(normaliseUrl('https://example.com/a?b=1#frag')?.toString()).toBe(
      'https://example.com/a?b=1',
    );
    expect(normaliseUrl('  http://example.org  ')?.hostname).toBe('example.org');
  });

  it.each([
    'ftp://example.com/file',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://user:pass@example.com/',
    'https://example.com:8080/',
    'http://localhost/',
    'http://printer.local/',
    'http://intranet/',
    'http://metadata.internal/',
    'not a url',
    'https://example.com/' + 'a'.repeat(2100),
  ])('refuses %s', (u) => {
    expect(normaliseUrl(u)).toBeNull();
  });
});

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    'fe80::1',
    'fd00::1',
    'fc00::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:10.0.0.1',
    '64:ff9b::a9fe:a9fe',
    '2001:db8::1',
    'nonsense',
  ])('%s is not public', (ip) => {
    expect(isPrivateAddress(ip)).toBe(true);
  });

  it.each(['8.8.8.8', '142.250.72.14', '172.32.0.1', '2606:4700:4700::1111', '::ffff:8.8.8.8'])(
    '%s is public',
    (ip) => {
      expect(isPrivateAddress(ip)).toBe(false);
    },
  );

  it('recognises IP literals', () => {
    expect(isIpLiteral('10.0.0.1')).toBe(true);
    expect(isIpLiteral('::1')).toBe(true);
    expect(isIpLiteral('example.com')).toBe(false);
  });
});

describe('detectProvider', () => {
  const p = (u: string) => detectProvider(new URL(u));
  it('knows the supported sites', () => {
    expect(p('https://www.youtube.com/watch?v=abc')).toBe('youtube');
    expect(p('https://youtu.be/abc')).toBe('youtube');
    expect(p('https://m.youtube.com/watch?v=abc')).toBe('youtube');
    expect(p('https://open.spotify.com/track/1')).toBe('spotify');
    expect(p('https://www.instagram.com/reel/xyz/')).toBe('instagram');
    expect(p('https://www.pinterest.com/pin/123/')).toBe('pinterest');
    expect(p('https://uk.pinterest.co.uk/pin/1/')).toBe('pinterest');
    expect(p('https://pin.it/abc')).toBe('pinterest');
    expect(p('https://example.com/recipe')).toBe('web');
    expect(p('https://notyoutube.com/x')).toBe('web');
  });
});

describe('parseMeta', () => {
  const base = new URL('https://example.com/posts/1');

  it('prefers Open Graph tags and resolves relative images', () => {
    const html = `<html><head>
      <title>Fallback title</title>
      <meta property="og:title" content="Lemon &amp; thyme cake">
      <meta content='Bright, zesty, easy.' property='og:description'>
      <meta property="og:image" content="/img/cake.jpg">
      <meta property="og:site_name" content="Bake Club">
    </head></html>`;
    expect(parseMeta(html, base)).toEqual({
      title: 'Lemon & thyme cake',
      description: 'Bright, zesty, easy.',
      image: 'https://example.com/img/cake.jpg',
      siteName: 'Bake Club',
    });
  });

  it('falls back to <title> and the description meta', () => {
    const html = '<title> A  page </title><meta name="description" content="About it">';
    expect(parseMeta(html, base)).toMatchObject({ title: 'A page', description: 'About it' });
  });

  it('drops markup and non-web image URLs', () => {
    const html =
      '<meta property="og:title" content="&lt;b&gt;Hi&lt;/b&gt; &#x3C;i&#x3E;there"><meta property="og:image" content="javascript:alert(1)">';
    const m = parseMeta(html, base);
    expect(m.title).toBe('Hi there');
    expect(m.image).toBeNull();
  });
});

describe('clean and imageExtension', () => {
  it('collapses whitespace and caps length', () => {
    expect(clean('  a\n\n b  ', 10)).toBe('a b');
    expect(clean('x'.repeat(20), 10)).toHaveLength(10);
    expect(clean('   ', 10)).toBeNull();
  });

  it('keeps only raster images we can show', () => {
    expect(imageExtension('image/jpeg')).toBe('jpg');
    expect(imageExtension('image/png; charset=binary')).toBe('png');
    expect(imageExtension('image/svg+xml')).toBeNull();
    expect(imageExtension('text/html')).toBeNull();
    expect(imageExtension(null)).toBeNull();
  });
});
