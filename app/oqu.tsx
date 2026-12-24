'use client';
import * as React from 'react';

function pickRandom<T>(arr: T[]): T | null {
  return arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
}

type OquState = {
  oWidth: number,
  qWidth: number,
  uWidth: number,
  oHeight: number,
  qHeight: number,
  uHeight: number,
};

export function Oqu() {
  const [state, setState] = React.useState<OquState>({
    oWidth: 1, //
    qWidth: 1, // 0 = 36px, 1 = 48px, 2 = 60px, 3 = 72px
    uWidth: 1, //
    oHeight: 2, //
    qHeight: 1, // 0 = 36px, 1 = 48px, 2 = 60px
    uHeight: 2, //
  });

  React.useEffect(() => {
    let frame = 0;
    const timerId = setInterval(() => {
      frame = (frame + 1) % 4000;

      // Don't do anything first 4s.
      if (frame < 3) { return; }

      // Transfer widths around.
      // 50% of frames, but 100% on the 4s mark.
      if (pickRandom(frame === 3 ? [true] : [true, false])) {
        const widths = [0, 0, 0];
        for (let _ of Array(3)) {
          widths[pickRandom([0, 1, 2])!] += 1;
        }

        setState(s => ({
          ...s,
          oWidth: widths[0],
          qWidth: widths[1],
          uWidth: widths[2],
        }))
      }

      // Change one height at a time.
      // 25% of frames.
      if (pickRandom([true, false, false, false])) {
        const newHeight = pickRandom([0, 1, 2])!;
        switch (pickRandom(['o', 'q', 'u'])) {
          case 'o':
            setState(s => ({ ...s, oHeight: newHeight }));
            break;
          case 'q':
            setState(s => ({ ...s, qHeight: newHeight }));
            break;
          case 'u':
            setState(s => ({ ...s, uHeight: newHeight }));
            break;
        }
      }
    }, 1000);

    return () => clearInterval(timerId);
  }, []);

  const {
    containerStyle,
    oStyle,
    qStyle,
    qStickStyle,
    uStyle,
  } = React.useMemo(() => {
    const gap = 6;

    const oHeight = 36 + state.oHeight * 12;
    const oStyle = {
      left: 0,
      top: Math.round((60 - oHeight) * 0.5),
      width: 36 + state.oWidth * 12,
      height: oHeight,
      borderRadius: 24,
      borderWidth: 6,
    };

    const qLeft = oStyle.left + oStyle.width + gap;
    const qStyle = {
      left: qLeft,
      top: 0,
      width: 36 + state.qWidth * 12,
      height: 36 + state.qHeight * 12,
      borderRadius: 24,
      borderWidth: 6,
    };

    const qStickHeight = Math.round(60 - qStyle.height * 0.5);
    const qStickStyle = {
      left: qLeft + qStyle.width - 6,
      top: 60 - qStickHeight,
      width: 6,
      height: qStickHeight,
    };

    const uLeft = qStyle.left + qStyle.width + gap;
    const uHeight = 36 + state.uHeight * 12;
    const uStyle = {
      left: uLeft,
      top: Math.round((60 - uHeight) * 0.5),
      width: 36 + state.uWidth * 12,
      height: uHeight,
      borderRadius: '0 0 24px 24px',
      borderWidth: '0 6px 6px 6px',
    }

    const containerStyle = {
      width: uStyle.left + uStyle.width,
      height: 60,
    };

    return {
      containerStyle,
      oStyle,
      qStyle,
      qStickStyle,
      uStyle,
    }
  }, [state]);

  return (
    <div style={containerStyle} className="relative *:absolute *:ease-in-out *:duration-1000">
      <div style={oStyle} className="border-emerald-500" />
      <div style={qStyle} className="border-emerald-500" />
      <div style={qStickStyle} className="bg-emerald-500" />
      <div style={uStyle} className="border-emerald-500" />
    </div>
  );
}
