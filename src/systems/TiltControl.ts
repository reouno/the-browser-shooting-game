// Device-orientation (tilt) controls for mobile.
//
// Portrait mapping:
//   gamma (left/right tilt)  -> horizontal movement
//   beta  (front/back tilt)  -> vertical movement
// Values are returned as x/y in [-1, 1], relative to a calibrated neutral pose
// (whatever angle the phone is held at when calibrate() is called).
//
// iOS 13+ requires DeviceOrientationEvent.requestPermission() to be called
// synchronously inside a REAL DOM user-gesture handler (a deferred Phaser input
// callback does NOT count). main.ts wires this on the first window pointer/touch.

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

// If up/down ever feels inverted on a device, flip this sign.
const INVERT_Y = 1;

class TiltControl {
  /** true once we've received at least one real reading */
  enabled = false;
  /** movement output in [-1, 1] */
  x = 0;
  y = 0;
  /** short human-readable status for on-screen diagnostics */
  status = 'init';

  private supported = false;
  private attached = false;
  private requested = false;
  private hasReading = false;
  private beta = 0;
  private gamma = 0;
  private baseBeta = 0;
  private baseGamma = 0;

  /** degrees of tilt for full deflection */
  private range = 22;
  private deadzone = 2.5;

  init() {
    this.supported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
    if (!this.supported) this.status = 'unsupported';
  }

  isSupported() {
    return this.supported;
  }

  /** raw debug snapshot */
  debug() {
    return `b${Math.round(this.beta)} g${Math.round(this.gamma)}`;
  }

  /**
   * Ask for permission (iOS) and start listening. MUST be called from a real
   * DOM user-gesture on iOS. Idempotent — safe to call repeatedly. On Android /
   * desktop there is no permission gate, so it just attaches.
   */
  async requestPermission(): Promise<boolean> {
    if (this.requested) return this.attached;
    this.requested = true;
    this.init();
    if (!this.supported) {
      this.status = 'unsupported';
      return false;
    }
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DOE.requestPermission === 'function') {
      this.status = 'asking';
      try {
        const res = await DOE.requestPermission();
        if (res !== 'granted') {
          this.status = 'denied';
          this.requested = false; // allow a retry on a later tap
          return false;
        }
      } catch {
        this.status = 'error';
        this.requested = false;
        return false;
      }
    }
    this.attach();
    this.status = 'listening';
    return true;
  }

  private attach() {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('deviceorientation', this.onOrient, true);
    // some Android devices only emit the absolute variant
    window.addEventListener('deviceorientationabsolute', this.onOrient as EventListener, true);
  }

  private onOrient = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    this.beta = e.beta;
    this.gamma = e.gamma;
    if (!this.hasReading) {
      this.hasReading = true;
      this.baseBeta = e.beta;
      this.baseGamma = e.gamma;
      this.enabled = true;
      this.status = 'on';
    }
  };

  /** Snapshot the current pose as the new neutral (call when gameplay starts). */
  calibrate() {
    if (this.hasReading) {
      this.baseBeta = this.beta;
      this.baseGamma = this.gamma;
    }
  }

  /** Recompute x/y from the latest reading. Call once per frame. */
  update() {
    if (!this.enabled) {
      this.x = 0;
      this.y = 0;
      return;
    }
    const dz = (v: number) => (Math.abs(v) < this.deadzone ? 0 : v);
    const gx = dz(this.gamma - this.baseGamma);
    const by = dz(this.beta - this.baseBeta);
    this.x = clamp(gx / this.range, -1, 1);
    // tilt the top of the phone away (beta decreases) -> move up
    this.y = clamp((by / this.range) * INVERT_Y, -1, 1);
  }
}

export const tilt = new TiltControl();
