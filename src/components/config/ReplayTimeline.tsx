import { useEffect, useState } from 'react';

const speeds = [1, 10, 60];

export function replayTime(seconds: number) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

export function ReplayTimeline({ bucket, count, seconds, onBucket }: {
  bucket: number;
  count: number;
  seconds: number;
  onBucket: (bucket: number) => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (bucket + 1 < count) onBucket(bucket + 1);
      else setPlaying(false);
    }, seconds * 1000 / speed);
    return () => window.clearTimeout(timer);
  }, [bucket, count, onBucket, playing, seconds, speed]);
  return (
    <div className="mc-card__tools mc-replay-timeline">
      <button className="mc-btn mc-btn--ghost" type="button" onClick={() => {
        if (!playing && bucket === count - 1) onBucket(0);
        setPlaying(!playing);
      }}>{playing ? 'Pause' : 'Play'}</button>
      <input type="range" aria-label="Replay time" aria-valuetext={replayTime(bucket * seconds)}
        min={0} max={count - 1} value={bucket} onChange={(event) => onBucket(event.currentTarget.valueAsNumber)} />
      <output className="mc-small">{replayTime(bucket * seconds)} / {replayTime(count * seconds)}</output>
      <div className="mc-segmented" role="group" aria-label="Playback speed">
        {speeds.map((rate) => <button key={rate} type="button" aria-pressed={speed === rate}
          className={speed === rate ? 'mc-segmented__btn is-on' : 'mc-segmented__btn'}
          onClick={() => setSpeed(rate)}>{rate}×</button>)}
      </div>
    </div>
  );
}
