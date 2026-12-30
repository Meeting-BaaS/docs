import { printFlat } from './flat';
import { HALFTONE } from './halftone';
import { type Ground, type PictureName, picture } from './pictures';

const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const AWAY = -9000;

/** x, y, width and height of a picture inside its canvas, in CSS pixels. */
export type Box = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
];
type Color = readonly [red: number, green: number, blue: number];

const hex = (value: string): Color => [
  Number.parseInt(value.slice(1, 3), 16) / 255,
  Number.parseInt(value.slice(3, 5), 16) / 255,
  Number.parseInt(value.slice(5, 7), 16) / 255,
];

/** The brand's three grounds, each with the two inks that print on it. */
export const TONES = {
  paper: {
    ground: 'light',
    page: hex('#f4f9f8'),
    key: hex('#1a2120'),
    second: hex('#00dacc'),
  },
  ink: {
    ground: 'dark',
    page: hex('#1a2120'),
    key: hex('#e4fffb'),
    second: hex('#0aa99f'),
  },
  deep: {
    ground: 'dark',
    page: hex('#101514'),
    key: hex('#e4fffb'),
    second: hex('#0aa99f'),
  },
  teal: {
    ground: 'light',
    page: hex('#00dacc'),
    key: hex('#1a2120'),
    second: hex('#f4f9f8'),
  },
} as const satisfies Record<
  string,
  { ground: Ground; page: Color; key: Color; second: Color }
>;
export type Tone = keyof typeof TONES;

export interface Scene {
  picture: PictureName;
  tone: Tone;
  box: (width: number, height: number, time: number) => Box;
  /** Face right instead of left. */
  flip?: boolean;
  /** Bend the picture as if it were swimming. */
  swim?: boolean;
}

export interface PressOptions {
  scenes: Scene[];
  /** Dot spacing in CSS pixels. */
  cell?: number;
  /** Which scene to print, asked before each frame: 1.5 is halfway from 1 to 2. */
  position?: () => number;
  /** Runs before each frame while on screen. */
  onFrame?: (seconds: number) => void;
  /** Told the page colour as it changes, as a CSS colour. */
  onPage?: (color: string) => void;
}

const UNIFORMS = [
  'A',
  'B',
  'R',
  'M',
  'off',
  'bA',
  'bB',
  'bP',
  't',
  'cell',
  'mixT',
  'ink',
  'on',
  'flipA',
  'flipB',
  'swimA',
  'swimB',
  'key',
  'second',
  'P',
] as const;

const mix = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

/** Prints scenes onto a canvas, live. Draws only while the canvas is on screen. */
export class Press {
  private gl: WebGLRenderingContext | null = null;
  /** Used instead of `gl` where there is no WebGL. */
  private flat: CanvasRenderingContext2D | null = null;
  private pictures = new Map<string, HTMLCanvasElement>();
  private uniforms = {} as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  private textures = new Map<string, WebGLTexture>();
  /** Prints nothing. Stands in for a picture that has not arrived. */
  private blank: WebGLTexture | null = null;
  private scenes: Scene[];
  private width = 0;
  private height = 0;
  private density = 1;
  private maxDensity = 1.5;
  private time = 1;
  private ink: number;
  private pointer = [AWAY, AWAY];
  private pointerTarget = [AWAY, AWAY];
  private spot: [number, number, number] = [0.5, 0.5, 0.2];
  private spotOn = 0;
  private spotTarget = 0;
  private frame = 0;
  private slowFrames = 0;
  private visible = false;
  private stopped = false;
  private cleanups: Array<() => void> = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private options: PressOptions,
    /** Nothing moves on its own; `refresh` draws. */
    public still: boolean,
  ) {
    this.scenes = options.scenes;
    if (!this.setUp()) {
      this.still = true;
      this.flat = canvas.getContext('2d');
    }
    this.ink = this.still ? 1 : 0;
    this.load();
    this.watch();
  }

  /** Swaps the scenes, for example when the theme changes. */
  setScenes(scenes: Scene[]) {
    this.scenes = scenes;
    this.load();
  }

  /** Lights one part of a picture and lets the rest fade. */
  highlight(spot: readonly [x: number, y: number, radius: number] | null) {
    if (spot) this.spot = [...spot];
    this.spotTarget = spot ? 1 : 0;
    this.refresh();
  }

  /** Redraws when there is no animation to do it. */
  refresh() {
    if (!this.still) return;
    this.spotOn = this.spotTarget;
    this.draw();
  }

  /** Dots swell around the pointer while it is over `area`. */
  followPointer(area: HTMLElement) {
    if (this.still) return;
    const move = (event: PointerEvent) => {
      const bounds = this.canvas.getBoundingClientRect();
      this.pointerTarget = [
        event.clientX - bounds.left,
        event.clientY - bounds.top,
      ];
      if (this.pointer[0] === AWAY) this.pointer = [...this.pointerTarget];
    };
    const leave = () => {
      this.pointer = [AWAY, AWAY];
      this.pointerTarget = [AWAY, AWAY];
    };
    area.addEventListener('pointermove', move);
    area.addEventListener('pointerleave', leave);
    this.cleanups.push(() => {
      area.removeEventListener('pointermove', move);
      area.removeEventListener('pointerleave', leave);
    });
  }

  destroy() {
    this.stopped = true;
    cancelAnimationFrame(this.frame);
    for (const cleanup of this.cleanups) cleanup();
  }

  private setUp(): boolean {
    const gl = this.canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
    });
    if (!gl) return false;

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, HALFTONE],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return false;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'a');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.gl = gl;
    for (const name of UNIFORMS)
      this.uniforms[name] = gl.getUniformLocation(program, name);
    this.blank = this.upload(new Uint8Array(3));
    gl.uniform1i(this.uniforms.A, 0);
    gl.uniform1i(this.uniforms.B, 1);
    return true;
  }

  private watch() {
    const resize = new ResizeObserver(() => this.resize());
    resize.observe(this.canvas);
    const watch = new IntersectionObserver(([entry]) => {
      this.visible = entry?.isIntersecting ?? false;
      cancelAnimationFrame(this.frame);
      if (!this.visible) return;
      if (this.still) this.draw();
      else this.run();
    });
    watch.observe(this.canvas);
    this.cleanups.push(
      () => resize.disconnect(),
      () => watch.disconnect(),
    );
  }

  private textureId(scene: Scene): string {
    return `${scene.picture}/${TONES[scene.tone].ground}`;
  }

  /** Fetches every picture, nearest scenes first, and uploads each as it arrives. */
  private load() {
    for (const scene of this.scenes) {
      const id = this.textureId(scene);
      if (this.pictures.has(id)) continue;
      picture(scene.picture, TONES[scene.tone].ground).then(
        (source) => {
          if (this.stopped || this.pictures.has(id)) return;
          this.pictures.set(id, source);
          const texture = this.upload(source);
          if (texture) this.textures.set(id, texture);
          this.draw();
        },
        () => undefined,
      );
    }
    this.draw();
  }

  private upload(source: HTMLCanvasElement | Uint8Array): WebGLTexture | null {
    const { gl } = this;
    if (!gl) return null;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (source instanceof Uint8Array) {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGB,
        1,
        1,
        0,
        gl.RGB,
        gl.UNSIGNED_BYTE,
        source,
      );
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  private resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    if (!width || !height) return;
    this.density = Math.min(window.devicePixelRatio || 1, this.maxDensity);
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * this.density);
    this.canvas.height = Math.round(height * this.density);
    this.draw();
  }

  private run() {
    let last = performance.now();
    const next = (now: number) => {
      const elapsed = (now - last) / 1000;
      last = now;
      this.keepUp(elapsed);
      const seconds = Math.min(0.05, elapsed);
      const ease = (rate: number) => Math.min(1, seconds * rate);
      this.time += seconds;
      if (this.textures.size) this.ink += (1 - this.ink) * ease(3.2);
      this.spotOn += (this.spotTarget - this.spotOn) * ease(9);
      this.pointer = this.pointer.map((value, axis) =>
        mix(value, this.pointerTarget[axis] ?? AWAY, ease(10)),
      );
      this.options.onFrame?.(seconds);
      this.draw();
      this.frame = requestAnimationFrame(next);
    };
    this.frame = requestAnimationFrame(next);
  }

  /** On slow graphics, print at a lower resolution rather than drop frames. */
  private keepUp(elapsed: number) {
    this.slowFrames =
      elapsed > 0.024 && elapsed < 0.5 ? this.slowFrames + 1 : 0;
    if (this.slowFrames < 20 || this.maxDensity <= 0.75) return;
    this.maxDensity = Math.max(
      0.75,
      Math.min(this.density, this.maxDensity) * 0.75,
    );
    this.slowFrames = 0;
    this.resize();
  }

  private draw() {
    const { gl, uniforms: u, density: d } = this;
    if (!(gl || this.flat) || !this.width) return;

    const last = this.scenes.length - 1;
    const position = Math.min(
      last,
      Math.max(0, this.options.position?.() ?? 0),
    );
    const index = Math.min(Math.floor(position), Math.max(0, last - 1));
    const amount = position - index;
    const from = this.scenes[index];
    const to = this.scenes[Math.min(last, index + 1)];
    if (!from || !to) return;

    const a = TONES[from.tone];
    const b = TONES[to.tone];
    const blend = (one: Color, two: Color) =>
      one.map((channel, i) => mix(channel, two[i] ?? channel, amount)) as [
        number,
        number,
        number,
      ];
    const [red, green, blue] = blend(a.page, b.page);
    this.options.onPage?.(
      `rgb(${Math.round(red * 255)} ${Math.round(green * 255)} ${Math.round(blue * 255)})`,
    );

    const cell = Math.max(
      3.4,
      (this.options.cell ?? 5.4) * Math.min(1, 0.55 + this.width / 2600),
    );
    if (!gl) {
      this.drawFlat(amount < 0.5 ? from : to, cell);
      return;
    }

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const textureA = this.textures.get(this.textureId(from));
    const textureB = this.textures.get(this.textureId(to));
    if (!textureA && !textureB) return;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textureB ?? this.blank);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textureA ?? this.blank);

    let boxA = from.box(this.width, this.height, this.time);
    let boxB = to.box(this.width, this.height, this.time);
    // The same subject in both scenes travels instead of being reprinted.
    if (from.picture === to.picture && from.flip === to.flip) {
      const eased = amount * amount * (3 - 2 * amount);
      const between = boxA.map((value, i) =>
        mix(value, boxB[i] ?? value, eased),
      );
      boxA = between as unknown as Box;
      boxB = boxA;
    }

    const scaled = (box: Box) =>
      box.map((value) => value * d) as [number, number, number, number];
    gl.uniform2f(u.R, this.canvas.width, this.canvas.height);
    gl.uniform2f(
      u.M,
      (this.pointer[0] ?? AWAY) * d,
      (this.pointer[1] ?? AWAY) * d,
    );
    gl.uniform2f(u.off, cell * d * 0.62, cell * d * 0.5);
    gl.uniform4f(u.bA, ...scaled(boxA));
    gl.uniform4f(u.bB, ...scaled(boxB));
    gl.uniform4f(u.bP, ...scaled(amount < 0.5 ? boxA : boxB));
    gl.uniform1f(u.t, this.time);
    gl.uniform1f(u.cell, cell * d);
    gl.uniform1f(u.mixT, amount);
    gl.uniform1f(u.ink, this.ink);
    gl.uniform1f(u.on, this.spotOn);
    gl.uniform1f(u.flipA, from.flip ? 1 : 0);
    gl.uniform1f(u.flipB, to.flip ? 1 : 0);
    gl.uniform1f(u.swimA, from.swim ? 1 : 0);
    gl.uniform1f(u.swimB, to.swim ? 1 : 0);
    gl.uniform3f(u.key, ...blend(a.key, b.key));
    gl.uniform3f(u.second, ...blend(a.second, b.second));
    gl.uniform3f(u.P, ...this.spot);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private drawFlat(scene: Scene, cell: number) {
    const { flat } = this;
    if (!flat) return;
    flat.setTransform(this.density, 0, 0, this.density, 0, 0);
    flat.clearRect(0, 0, this.width, this.height);
    const picture = this.pictures.get(this.textureId(scene));
    if (!picture) return;
    const { key, second } = TONES[scene.tone];
    const css = (color: Color) =>
      `rgb(${color.map((channel) => Math.round(channel * 255)).join(' ')})`;
    const box = scene.box(this.width, this.height, this.time);
    printFlat(
      flat,
      picture,
      box,
      cell,
      { key: css(key), second: css(second) },
      scene.flip,
    );
  }
}
