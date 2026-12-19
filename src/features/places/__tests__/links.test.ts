import { cleanLink, serviceName } from '../links';

describe('cleanLink', () => {
  it('keeps https links and adds https:// when it is missing', () => {
    expect(cleanLink(' https://meet.google.com/abc-defg-hij ')).toBe(
      'https://meet.google.com/abc-defg-hij',
    );
    expect(cleanLink('zoom.us/j/123456?pwd=x')).toBe('https://zoom.us/j/123456?pwd=x');
  });

  it('refuses anything that is not a plain https web link', () => {
    for (const bad of [
      '',
      'http://example.com',
      'javascript:alert(1)',
      'data:text/html,hi',
      'spotify:playlist:123',
      'https://user:pass@example.com',
      'https://localhost/room',
      'not a link',
    ]) {
      expect(cleanLink(bad)).toBeNull();
    }
  });
});

describe('serviceName', () => {
  it('names the service', () => {
    expect(serviceName('https://meet.google.com/abc')).toBe('Google Meet');
    expect(serviceName('https://us02web.zoom.us/j/1')).toBe('Zoom');
    expect(serviceName('https://open.spotify.com/playlist/1')).toBe('Spotify');
    expect(serviceName('https://spotify.link/abc')).toBe('Spotify');
    expect(serviceName('https://www.teleparty.com/join/x')).toBe('Teleparty');
    expect(serviceName('https://facetime.apple.com/join#v=1')).toBe('FaceTime');
  });

  it('falls back to the host name', () => {
    expect(serviceName('https://www.example.org/room')).toBe('example.org');
  });
});
