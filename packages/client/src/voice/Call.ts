import type { VoiceMember, VoiceMessage } from "@gvvtt/server";
import type { LiveConnection } from "../live/connection";

export interface CallState {
  members: VoiceMember[];
  isIn: boolean;
  isMuted: boolean;
  hasCamera: boolean;
  /** The own camera, to see how one looks. */
  own: MediaStream | undefined;
  /** What arrives from each of the others. */
  streams: ReadonlyMap<string, MediaStream>;
  problem: "denied" | "insecure" | undefined;
}

const SILENCE: CallState = {
  members: [],
  isIn: false,
  isMuted: false,
  hasCamera: false,
  own: undefined,
  streams: new Map(),
  problem: undefined,
};

interface Peer {
  link: RTCPeerConnection;
  /** When both offer at once, this one gives way. */
  isPolite: boolean;
  isOffering: boolean;
  ignoresOffer: boolean;
  video: RTCRtpSender | undefined;
}

type Data = { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };

/**
 * Talks with the others. Each page connects straight to every other one; the server only passes
 * the messages with which they find each other.
 */
export class Call {
  private state = SILENCE;
  private readonly listeners = new Set<() => void>();
  private readonly peers = new Map<string, Peer>();
  private readonly forget: () => void;
  private voice: MediaStream | undefined;
  private camera: MediaStream | undefined;

  constructor(private readonly connection: LiveConnection) {
    this.forget = connection.onVoice((message) => this.receive(message));
  }

  getState = (): CallState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  async join(): Promise<void> {
    // Browsers only give the microphone to pages with https or of this same computer.
    if (!navigator.mediaDevices) return this.publish({ problem: "insecure" });
    try {
      this.voice = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      return this.publish({ problem: "denied" });
    }
    this.publish({ isIn: true, isMuted: false, problem: undefined });
    this.connection.talk({ type: "voice.join" });
  }

  leave(): void {
    this.connection.talk({ type: "voice.leave" });
    this.hangUp();
  }

  mute(isMuted: boolean): void {
    for (const track of this.voice?.getAudioTracks() ?? []) track.enabled = !isMuted;
    this.publish({ isMuted });
  }

  async show(hasCamera: boolean): Promise<void> {
    if (hasCamera) {
      try {
        this.camera = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, frameRate: 15 },
        });
      } catch {
        return this.publish({ problem: "denied" });
      }
    } else {
      stop(this.camera);
      this.camera = undefined;
    }
    for (const peer of this.peers.values()) this.film(peer);
    this.publish({ hasCamera, own: this.camera, problem: undefined });
  }

  close(): void {
    this.forget();
    this.hangUp();
  }

  private hangUp(): void {
    for (const { link } of this.peers.values()) link.close();
    this.peers.clear();
    stop(this.voice);
    stop(this.camera);
    this.voice = this.camera = undefined;
    const { members } = this.state;
    this.publish({ ...SILENCE, members });
  }

  private receive(message: VoiceMessage): void {
    if (message.type === "voice.signal") {
      void this.negotiate(message.from, message.data as Data);
      return;
    }
    const { members } = message;
    const self = members.find((member) => member.self);
    this.publish({ members });
    if (!this.state.isIn) return;
    if (!self) {
      // The connection was lost and came back: the server no longer knows about this page.
      if (this.peers.size) this.closePeers();
      return;
    }
    const others = new Set(members.filter((member) => !member.self).map(({ id }) => id));
    for (const id of this.peers.keys()) if (!others.has(id)) this.drop(id);
    for (const id of others) if (!this.peers.has(id)) this.meet(id, self.id);
  }

  /** After the connection comes back, whoever was talking goes on. */
  rejoin(): void {
    if (!this.state.isIn) return;
    this.closePeers();
    this.connection.talk({ type: "voice.join" });
  }

  private closePeers(): void {
    for (const id of [...this.peers.keys()]) this.drop(id);
  }

  private drop(id: string): void {
    this.peers.get(id)?.link.close();
    this.peers.delete(id);
    const streams = new Map(this.state.streams);
    streams.delete(id);
    this.publish({ streams });
  }

  private meet(id: string, ownId: string): void {
    const urls = this.connection.stun;
    const link = new RTCPeerConnection(urls.length ? { iceServers: [{ urls: [...urls] }] } : {});
    const peer: Peer = {
      link,
      isPolite: ownId < id,
      isOffering: false,
      ignoresOffer: false,
      video: undefined,
    };
    this.peers.set(id, peer);
    const send = (data: Data) => this.connection.talk({ type: "voice.signal", to: id, data });
    link.onicecandidate = ({ candidate }) => {
      if (candidate) send({ candidate: candidate.toJSON() });
    };
    link.onnegotiationneeded = async () => {
      try {
        peer.isOffering = true;
        await link.setLocalDescription();
        if (link.localDescription) send({ description: link.localDescription.toJSON() });
      } catch (error) {
        console.error("A voice cannot be offered", error);
      } finally {
        peer.isOffering = false;
      }
    };
    link.ontrack = ({ track, streams: [stream] }) => {
      const show = () => {
        const streams = new Map(this.state.streams);
        if (stream && this.peers.has(id)) streams.set(id, stream);
        this.publish({ streams });
      };
      show();
      // The picture goes away when they turn off their camera.
      track.onmute = track.onunmute = show;
    };
    link.onconnectionstatechange = () => {
      if (link.connectionState === "failed") link.restartIce();
    };
    for (const track of this.voice?.getTracks() ?? []) {
      if (this.voice) link.addTrack(track, this.voice);
    }
    this.film(peer);
  }

  /** Sends or stops sending the camera to one of them. */
  private film(peer: Peer): void {
    const [track] = this.camera?.getVideoTracks() ?? [];
    if (track && this.voice) {
      // In the same stream as the voice, so that both belong to the same person.
      peer.video = peer.link.addTrack(track, this.voice);
    } else if (peer.video) {
      peer.link.removeTrack(peer.video);
      peer.video = undefined;
    }
  }

  private async negotiate(from: string, { description, candidate }: Data): Promise<void> {
    const self = this.state.members.find((member) => member.self);
    if (!this.peers.has(from) && self) this.meet(from, self.id);
    const peer = this.peers.get(from);
    if (!peer) return;
    const { link } = peer;
    try {
      if (description) {
        const collides =
          description.type === "offer" && (peer.isOffering || link.signalingState !== "stable");
        peer.ignoresOffer = !peer.isPolite && collides;
        if (peer.ignoresOffer) return;
        await link.setRemoteDescription(description);
        if (description.type === "offer") {
          await link.setLocalDescription();
          const answer = link.localDescription?.toJSON();
          this.connection.talk({ type: "voice.signal", to: from, data: { description: answer } });
        }
      } else if (candidate) {
        await link.addIceCandidate(candidate);
      }
    } catch (error) {
      if (!peer.ignoresOffer) console.error("A voice cannot connect", error);
    }
  }

  private publish(change: Partial<CallState>): void {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }
}

function stop(stream: MediaStream | undefined): void {
  for (const track of stream?.getTracks() ?? []) track.stop();
}
