/** Fixed-capacity particle pool in typed arrays: no per-frame allocation. */
export const MAX_PARTICLES = 220;

export interface ParticlePool {
  /** Spawns one particle (silently dropped when full). `color` is a palette index. */
  spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: number,
  ): void;
  update(dt: number): void;
  /** Calls `fn(x, y, size, alpha, color)` for each live particle. */
  forEach(fn: (x: number, y: number, size: number, alpha: number, color: number) => void): void;
  readonly count: number;
  clear(): void;
}

export const createParticlePool = (capacity: number = MAX_PARTICLES): ParticlePool => {
  const x = new Float32Array(capacity);
  const y = new Float32Array(capacity);
  const vx = new Float32Array(capacity);
  const vy = new Float32Array(capacity);
  const life = new Float32Array(capacity); // remaining
  const maxLife = new Float32Array(capacity);
  const size = new Float32Array(capacity);
  const color = new Uint8Array(capacity);
  let n = 0;

  return {
    spawn(px, py, pvx, pvy, plife, psize, pcolor) {
      if (n >= capacity) return;
      x[n] = px;
      y[n] = py;
      vx[n] = pvx;
      vy[n] = pvy;
      life[n] = plife;
      maxLife[n] = plife;
      size[n] = psize;
      color[n] = pcolor;
      n++;
    },
    update(dt) {
      for (let i = 0; i < n;) {
        life[i] = (life[i] as number) - dt;
        if ((life[i] as number) <= 0) {
          // Swap-remove the last particle into this slot.
          n--;
          x[i] = x[n] as number;
          y[i] = y[n] as number;
          vx[i] = vx[n] as number;
          vy[i] = vy[n] as number;
          life[i] = life[n] as number;
          maxLife[i] = maxLife[n] as number;
          size[i] = size[n] as number;
          color[i] = color[n] as number;
        } else {
          x[i] = (x[i] as number) + (vx[i] as number) * dt;
          y[i] = (y[i] as number) + (vy[i] as number) * dt;
          i++;
        }
      }
    },
    forEach(fn) {
      for (let i = 0; i < n; i++) {
        fn(
          x[i] as number,
          y[i] as number,
          size[i] as number,
          (life[i] as number) / (maxLife[i] as number),
          color[i] as number,
        );
      }
    },
    get count() {
      return n;
    },
    clear() {
      n = 0;
    },
  };
};
