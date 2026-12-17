import { describe, expect, it } from 'vitest';
import { esc } from './html.ts';

describe('making text safe for HTML', () => {
  it('escapes every character that could start markup or end an attribute', () => {
    expect(esc(`<img src=x onerror="alert('hi')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;hi&#39;)&quot;&gt;&amp;',
    );
  });
  it('escapes an ampersand only once', () => {
    expect(esc('&amp;')).toBe('&amp;amp;');
  });
  it('turns nothing into an empty string and anything else into text', () => {
    expect(esc(null)).toBe('');
    expect(esc(undefined)).toBe('');
    expect(esc(0)).toBe('0');
    expect(esc(['<b>'])).toBe('&lt;b&gt;');
  });
  it('leaves ordinary text, accents and emoji alone', () => {
    expect(esc('Zoë drew a 🐋, then left.')).toBe('Zoë drew a 🐋, then left.');
  });
});
