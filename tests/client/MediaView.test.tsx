import { describe, expect, test } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MediaView } from '../../src/client/MediaView';

const video = { kind: 'video' as const, src: 'https://x/v.mp4' };
const image = { kind: 'image' as const, src: 'https://x/i.jpg' };
const image2 = { kind: 'image' as const, src: 'https://x/i2.jpg' };

describe('MediaView', () => {
  test('senza media mostra lo sfondo sfumato col titolo', () => {
    render(<MediaView media={[]} title="Risotto" />);
    expect(screen.getByTestId('media-fallback')).toHaveTextContent('Risotto');
  });

  test('video: autoplay muto in loop, poster = prima immagine', () => {
    render(<MediaView media={[video, image]} title="T" />);
    const v = screen.getByTestId('media-video') as HTMLVideoElement;
    expect(v).toHaveAttribute('src', 'https://x/v.mp4');
    expect(v).toHaveAttribute('poster', 'https://x/i.jpg');
    expect(v.autoplay).toBe(true);
    expect(v.loop).toBe(true);
    expect(v.muted).toBe(true);
    expect(v).toHaveAttribute('playsinline');
  });

  test('errore del video → mostra la prima immagine', () => {
    render(<MediaView media={[video, image]} title="T" />);
    fireEvent.error(screen.getByTestId('media-video'));
    expect(screen.queryByTestId('media-video')).toBeNull();
    expect(screen.getByTestId('media-image')).toHaveAttribute('src', 'https://x/i.jpg');
  });

  test('errore del video senza immagini → sfondo sfumato', () => {
    render(<MediaView media={[video]} title="Lasagna" />);
    fireEvent.error(screen.getByTestId('media-video'));
    expect(screen.getByTestId('media-fallback')).toHaveTextContent('Lasagna');
  });

  test('errore immagine → sfondo sfumato, mai immagine rotta', () => {
    render(<MediaView media={[image]} title="Tiramisù" />);
    fireEvent.error(screen.getByTestId('media-image'));
    expect(screen.queryByTestId('media-image')).toBeNull();
    expect(screen.getByTestId('media-fallback')).toHaveTextContent('Tiramisù');
  });

  test('errore della prima immagine → prova la successiva', () => {
    render(<MediaView media={[image, image2]} title="T" />);
    fireEvent.error(screen.getByTestId('media-image'));
    expect(screen.getByTestId('media-image')).toHaveAttribute('src', 'https://x/i2.jpg');
  });

  test('slide non attiva: niente video, solo la locandina', () => {
    render(<MediaView media={[video, image]} title="T" active={false} />);
    expect(screen.queryByTestId('media-video')).toBeNull();
    expect(screen.getByTestId('media-image')).toHaveAttribute('src', 'https://x/i.jpg');
  });
});
