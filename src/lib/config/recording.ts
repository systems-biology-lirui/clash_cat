export interface RecordingSample {
  t: number;
  host: string;
  down: number;
  up: number;
}

export interface Recording {
  format: 'meow-clash-recording';
  version: 1;
  bucketSeconds: number;
  samples: RecordingSample[];
}

const hostname = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const latestRelativeTime = 366 * 24 * 60 * 60;

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('Invalid recording');
  return value as Record<string, unknown>;
}

function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function parseRecording(text: string): Recording {
  try {
    const { format, version, bucketSeconds, samples } = record(JSON.parse(text));
    if (format !== 'meow-clash-recording' || version !== 1 || !nonnegative(bucketSeconds) ||
        !Number.isInteger(bucketSeconds) || bucketSeconds < 1 || bucketSeconds > latestRelativeTime ||
        !Array.isArray(samples) || samples.length === 0) throw new Error('Invalid header');
    const allowed = samples.map((sample): RecordingSample => {
      const { t, host, down, up } = record(sample);
      if (!nonnegative(t) || !Number.isInteger(t) || t >= latestRelativeTime || t % bucketSeconds !== 0 ||
          typeof host !== 'string' || host.length > 253 || !hostname.test(host) || /\.\d+$/.test(host) ||
          !nonnegative(down) || !nonnegative(up) || !Number.isSafeInteger(Math.ceil(down + up))) {
        throw new Error('Invalid sample');
      }
      return { t, host, down, up };
    });
    return { format, version, bucketSeconds, samples: allowed };
  } catch {
    throw new Error('Could not read this traffic recording.');
  }
}
