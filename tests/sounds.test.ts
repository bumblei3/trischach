import { expect, test, describe, vi, beforeEach, afterEach } from "vitest";
import { sounds } from "../js/sounds.ts";

// Helper to create a mock AudioContext constructor that can be used with `new`.
// Every created oscillator/gain is recorded on the constructor so tests can
// assert the actual node wiring (type, frequency, envelope, connections)
// instead of merely "a constructor was called".
function createMockAudioContext(): typeof AudioContext {
  const oscillators: MockOsc[] = [];
  const gains: MockGain[] = [];

  const Ctor = vi.fn().mockImplementation(function (this: any) {
    return {
      createOscillator: () => {
        const osc: MockOsc = {
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
          frequency: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          type: "sine" as OscillatorType,
        };
        oscillators.push(osc);
        return osc;
      },
      createGain: () => {
        const gain: MockGain = {
          connect: vi.fn(),
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
          },
        };
        gains.push(gain);
        return gain;
      },
      destination: { __destination: true },
      currentTime: 100,
      state: "running" as AudioContextState,
      resume: vi.fn(),
    } as unknown as AudioContext;
  }) as unknown as typeof AudioContext & {
    oscillators: MockOsc[];
    gains: MockGain[];
  };
  Ctor.oscillators = oscillators;
  Ctor.gains = gains;
  return Ctor;
}

interface MockOsc {
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  frequency: {
    setValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
  type: OscillatorType;
}

interface MockGain {
  connect: ReturnType<typeof vi.fn>;
  gain: {
    setValueAtTime: ReturnType<typeof vi.fn>;
    exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
    linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  };
}

function mockOscillators(): MockOsc[] {
  return (globalThis.AudioContext as unknown as { oscillators: MockOsc[] })
    .oscillators;
}

describe("Sound System", () => {
  beforeEach(() => {
    const MockAudioContext = createMockAudioContext();
    globalThis.AudioContext = MockAudioContext;
    (globalThis.AudioContext as any).prototype = {
      state: "running",
      resume: vi.fn(),
    };

    // Reset sounds state
    (sounds as any).ctx = null;
    (sounds as any).enabled = true;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    delete (window as unknown as Record<string, unknown>).webkitAudioContext;
  });

  test("toggle enables/disables sounds", () => {
    sounds.toggle(true);
    expect((sounds as any).enabled).toBe(true);
    sounds.toggle(false);
    expect((sounds as any).enabled).toBe(false);
  });

  test("playSelect creates sound nodes", () => {
    sounds.playSelect();
    expect(globalThis.AudioContext).toHaveBeenCalled();
  });

  test("playSelect wires sine osc through gain envelope to destination", () => {
    sounds.playSelect();
    const [osc] = mockOscillators();
    expect(osc).toBeDefined();
    expect(osc!.type).toBe("sine");
    expect(osc!.frequency.setValueAtTime).toHaveBeenCalledWith(600, 100);
    expect(osc!.start).toHaveBeenCalled();
    expect(osc!.stop).toHaveBeenCalledWith(100.1);
    const [gain] = (globalThis.AudioContext as unknown as { gains: MockGain[] })
      .gains;
    expect(gain!.gain.setValueAtTime).toHaveBeenCalledWith(0.1, 100);
    expect(gain!.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(
      0.01,
      100.1,
    );
    expect(osc!.connect).toHaveBeenCalledWith(gain);
    expect(gain!.connect).toHaveBeenCalledWith(
      expect.objectContaining({ __destination: true }),
    );
  });

  test("playMove creates sound nodes", () => {
    sounds.playMove();
    expect(globalThis.AudioContext).toHaveBeenCalled();
  });

  test("playMove slides the triangle tone down by 200Hz", () => {
    sounds.playMove();
    const [osc] = mockOscillators();
    expect(osc!.type).toBe("triangle");
    expect(osc!.frequency.setValueAtTime).toHaveBeenCalledWith(400, 100);
    expect(osc!.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(
      200,
      100.2,
    );
  });

  test("resumes AudioContext if suspended", () => {
    const mockResume = vi.fn();
    const MockAudioContextSuspended = vi.fn().mockImplementation(function (
      this: any,
    ) {
      const osc = {
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        type: "sine" as OscillatorType,
      };
      const gain = {
        connect: vi.fn(),
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
        },
      };
      return {
        createOscillator: () => osc,
        createGain: () => gain,
        destination: {},
        currentTime: 100,
        state: "suspended" as AudioContextState,
        resume: mockResume,
      } as unknown as AudioContext;
    });

    globalThis.AudioContext = MockAudioContextSuspended;
    (globalThis.AudioContext as any).prototype = {
      state: "suspended",
      resume: mockResume,
    };

    (sounds as any).ctx = null; // force re-init
    sounds.playSelect();
    expect(mockResume).toHaveBeenCalled();
  });

  test("falls back to webkitAudioContext when AudioContext is missing", () => {
    const WebkitCtor = createMockAudioContext();
    vi.stubGlobal("AudioContext", undefined);
    (window as unknown as Record<string, unknown>).webkitAudioContext =
      WebkitCtor;
    (sounds as any).ctx = null;

    sounds.playSelect();
    expect(WebkitCtor).toHaveBeenCalled();
    const oscs = (WebkitCtor as unknown as { oscillators: MockOsc[] })
      .oscillators;
    expect(oscs).toHaveLength(1);
  });

  test("no AudioContext at all: playing is a silent no-op, not a throw", () => {
    vi.stubGlobal("AudioContext", undefined);
    delete (window as unknown as Record<string, unknown>).webkitAudioContext;
    (sounds as any).ctx = null;

    expect(() => sounds.playSelect()).not.toThrow();
    expect(() => sounds.playMove()).not.toThrow();
    expect((sounds as any).ctx).toBeNull();
  });

  test("constructor that throws leaves the manager silent, not broken", () => {
    const ThrowingCtor = vi.fn().mockImplementation(function (this: any) {
      throw new Error("AudioContext blocked");
    });
    vi.stubGlobal("AudioContext", ThrowingCtor);
    (sounds as any).ctx = null;

    expect(() => sounds.playSelect()).not.toThrow();
    expect((sounds as any).ctx).toBeNull();
  });

  test("playPromotion plays its C5-E5-G5 arpeggio", () => {
    vi.useFakeTimers();
    sounds.playPromotion();
    vi.runAllTimers();
    const freqs = mockOscillators().map(
      (o) => o.frequency.setValueAtTime.mock.calls[0]?.[0],
    );
    expect(freqs).toEqual([523.25, 659.25, 783.99]);
  });

  test("context without createOscillator (headless mock) is guarded", () => {
    const BareCtor = vi.fn().mockImplementation(function (this: any) {
      return {
        destination: {},
        currentTime: 0,
        state: "running" as AudioContextState,
        resume: vi.fn(),
      } as unknown as AudioContext;
    });
    globalThis.AudioContext = BareCtor as unknown as typeof AudioContext;
    (sounds as any).ctx = null;

    expect(() => sounds.playSelect()).not.toThrow();
  });

  test("playCombat creates sound nodes", () => {
    vi.useFakeTimers();
    sounds.playCombat();
    vi.runAllTimers();
    expect(globalThis.AudioContext).toHaveBeenCalled();
    // Immediate impact + delayed low thump.
    expect(mockOscillators()).toHaveLength(2);
    expect(mockOscillators()[0]!.type).toBe("sawtooth");
  });

  test("playElimination creates sound nodes", () => {
    vi.useFakeTimers();
    sounds.playElimination();
    vi.runAllTimers();
    expect(globalThis.AudioContext).toHaveBeenCalled();
    expect(mockOscillators()).toHaveLength(2);
  });

  test("playWin creates sound nodes", () => {
    vi.useFakeTimers();
    sounds.playWin();
    vi.runAllTimers();
    expect(globalThis.AudioContext).toHaveBeenCalled();
  });

  test("playWin plays the C5-E5-G5-C6 arpeggio in order", () => {
    vi.useFakeTimers();
    sounds.playWin();
    vi.runAllTimers();
    const freqs = mockOscillators().map(
      (o) => o.frequency.setValueAtTime.mock.calls[0]?.[0],
    );
    expect(freqs).toEqual([523.25, 659.25, 783.99, 1046.5]);
  });

  test("disabling mid-sequence stops the remaining scheduled tones", () => {
    vi.useFakeTimers();
    sounds.playWin();
    // Even the 0ms tone is timer-scheduled, not synchronous.
    expect(mockOscillators()).toHaveLength(0);
    vi.advanceTimersByTime(0);
    expect(mockOscillators()).toHaveLength(1);
    sounds.toggle(false);
    vi.runAllTimers();
    expect(mockOscillators()).toHaveLength(1);
  });

  test("playCheck creates sound nodes", () => {
    vi.useFakeTimers();
    sounds.playCheck();
    vi.runAllTimers();
    expect(globalThis.AudioContext).toHaveBeenCalled();
    // Three descending warning tones.
    expect(mockOscillators()).toHaveLength(3);
  });

  test("playStalemate creates sound nodes", () => {
    vi.useFakeTimers();
    sounds.playStalemate();
    vi.runAllTimers();
    expect(globalThis.AudioContext).toHaveBeenCalled();
  });

  test("playTick creates sound nodes", () => {
    sounds.playTick();
    expect(globalThis.AudioContext).toHaveBeenCalled();
  });

  test("playAIThinking creates sound nodes", () => {
    sounds.playAIThinking();
    expect(globalThis.AudioContext).toHaveBeenCalled();
  });

  test("playError creates sound nodes", () => {
    vi.useFakeTimers();
    sounds.playError();
    vi.runAllTimers();
    expect(globalThis.AudioContext).toHaveBeenCalled();
  });

  test("disabled sound manager does not create an AudioContext", () => {
    sounds.toggle(false);
    expect((sounds as any).enabled).toBe(false);
    (globalThis.AudioContext as any).mockClear();
    sounds.playMove();
    sounds.playSelect();
    expect(globalThis.AudioContext).not.toHaveBeenCalled();
    sounds.toggle(true); // restore for other tests
  });
});
