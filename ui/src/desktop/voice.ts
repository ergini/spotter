// The microphone, the screen capture and the media requests from the engine.
// This is the voice and media code of Opensky's bar.js, moved into one class. The arithmetic
// is in logic/media.js and is tested there.
import { sky } from "./bridge";
import { frameGeometry, parseMediaRequest } from "./logic/media.js";
import pcmUrl from "./pcm-worklet.js?url";

type Listener = () => void;

export class Voice {
  voice = false;
  busy = false;
  private version = 0;
  private displayVersion = 0;
  private stream?: MediaStream;
  private context?: AudioContext;
  private display?: MediaStream;
  private recorder?: MediaRecorder;
  private opening?: Promise<void>;
  private readonly video = document.createElement("video");
  private readonly frame = document.createElement("canvas");
  private readonly listeners = new Set<Listener>();

  constructor() {
    this.video.muted = true;
  }

  onChange(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  setBusy(busy: boolean): void {
    this.busy = busy;
    this.notify();
  }

  /** Starts the mic and, when the engine asks, the screen. */
  async start(automatic: boolean): Promise<void> {
    const v = this.version;
    const session = await sky.invoke("voice", automatic);
    if (v !== this.version || !session) return;
    this.voice = true;
    this.notify();
    const mic = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    });
    if (v !== this.version) {
      mic.getTracks().forEach((t) => t.stop());
      return;
    }
    this.stream = mic;
    mic.getAudioTracks()[0].onended = () => {
      if (this.stream === mic) sky.send("stop");
    };
    this.context = new AudioContext({ sampleRate: session.rate || 24000 });
    await this.context.audioWorklet.addModule(pcmUrl);
    if (v !== this.version) return;
    const processor = new AudioWorkletNode(this.context, "pcm");
    processor.port.onmessage = (e) => {
      if (this.voice && v === this.version) sky.send("audio", e.data);
    };
    this.context.createMediaStreamSource(mic).connect(processor).connect(this.context.destination);
    await this.context.resume();
    if (v === this.version && session.capture) await this.capture();
  }

  /** Engine said reset: stop everything the voice session holds. */
  reset(): void {
    this.release();
    this.context?.close();
    this.context = undefined;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    this.voice = false;
    this.busy = false;
    this.notify();
  }

  /** Stops recordings and the screen share, and invalidates pending starts. */
  release(): void {
    this.version++;
    this.releaseDisplay();
  }

  private releaseDisplay(): void {
    this.displayVersion++;
    if (this.recorder?.state === "recording") this.recorder.stop();
    this.display?.getTracks().forEach((t) => t.stop());
    this.display = undefined;
    this.video.srcObject = null;
    this.frame.width = 0;
    this.opening = undefined;
  }

  cancelRecording(): void {
    if (this.recorder?.state === "recording") this.recorder.stop();
  }

  /** The screen share ended in the system UI. */
  shareEnded(stream: MediaStream): void {
    if (stream === this.display) sky.send("stop");
  }

  private capture(): Promise<void> {
    if (this.opening) return this.opening;
    const v = this.displayVersion;
    this.opening = (async () => {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 24 }, audio: false });
      if (v !== this.displayVersion) {
        s.getTracks().forEach((t) => t.stop());
        throw Error("Cancelled");
      }
      this.display = s;
      s.getVideoTracks()[0].onended = () => this.shareEnded(s);
      this.video.srcObject = s;
      await this.video.play();
    })();
    return this.opening;
  }

  /** Answers one "media" request from the engine. Always sends a result. */
  async handle(data: unknown): Promise<void> {
    const parsed = parseMediaRequest(data);
    if (!parsed.ok) {
      const id = (data as { id?: unknown } | null)?.id;
      if (typeof id === "number") sky.send("result", id, null, parsed.error);
      return;
    }
    const { id, kind, arg, fresh } = parsed.request;
    try {
      sky.send("result", id, await this.media(kind, arg, !!fresh));
    } catch (e) {
      sky.send("result", id, null, e instanceof Error ? e.message : String(e));
    }
  }

  private async media(kind: "frame" | "crop" | "record", arg: any, fresh: boolean): Promise<string | ArrayBuffer> {
    if (fresh) {
      // Bind every recording to a new verified source. A failure or cancel
      // leaves the voice session and any newer recording alone.
      this.releaseDisplay();
      const current = this.displayVersion;
      try {
        return await this.media(kind, arg, false);
      } finally {
        if (current === this.displayVersion) this.releaseDisplay();
      }
    }
    await this.capture();
    if (kind === "record") {
      const parts: Blob[] = [];
      const blob = await new Promise<Blob>((resolve, reject) => {
        const recorder = new MediaRecorder(this.display!, { mimeType: "video/webm" });
        this.recorder = recorder;
        recorder.ondataavailable = (e) => parts.push(e.data);
        recorder.onerror = () => reject(Error("Recording failed"));
        recorder.onstop = () => resolve(new Blob(parts));
        recorder.start();
        setTimeout(() => {
          if (recorder.state === "recording") recorder.stop();
        }, arg * 1000);
      });
      return blob.arrayBuffer();
    }
    const { videoWidth: w, videoHeight: h } = this.video;
    const crop = kind === "crop";
    const c = crop ? document.createElement("canvas") : this.frame;
    const g = frameGeometry(kind, arg, w, h);
    if (c.width !== g.dw) c.width = g.dw;
    if (c.height !== g.dh) c.height = g.dh;
    c.getContext("2d")!.drawImage(this.video, g.sx, g.sy, g.sw, g.sh, 0, 0, c.width, c.height);
    return crop ? c.toDataURL() : c.toDataURL("image/jpeg", 0.78);
  }
}
