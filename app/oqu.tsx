'use client';
import * as React from 'react';

function pickRandom<T>(arr: T[]): T | null {
  return arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
}

type OquState = {
  oWidth: number,
  qWidth: number,
  uWidth: number,
};

export function Oqu() {
  const [state, setState] = React.useState<OquState>({
    oWidth: 1, //
    qWidth: 1, // 0 = 36px, 1 = 48px, 2 = 60px
    uWidth: 1, //
  });

  React.useEffect(() => {
    let frame = -1;
    const timerId = setInterval(() => {
      frame = (frame + 1) % 400;

      // Don't do anything first 4s.
      if (frame < 4) { return; }

      // Do changes 50% of times
      if (!pickRandom([true, false])) { return; }

      // Transfer widths around
      {
        const widths = [state.oWidth, state.qWidth, state.uWidth];
        const extras: number[] = [];
        [state.oWidth, state.qWidth, state.uWidth].forEach((w, i) => {
          if (w > 0) { extras.push(i); }
          if (w > 1) { extras.push(i); }
        });

        const iterations = pickRandom([1, 2, 3])!;
        for (let i = 0; i < iterations; i += 1) {
          const from = pickRandom(extras)!;

          const directions = []
          if (from > 0 && widths[from - 1] < 2) { directions.push(-1); }
          if (from < 2 && widths[from + 1] < 2) { directions.push(1); }
          const direction = pickRandom(directions);

          if (direction !== null) {
            widths[from] -= 1;
            widths[from + direction] += 1;
          }
        }

        setState(s => ({
          ...s,
          oWidth: widths[0],
          qWidth: widths[1],
          uWidth: widths[2],
        }))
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

    const containerStyle = {
      width: state.oWidth + gap + state.qWidth + gap + state.uWidth,
      height: 60,
    };

    const oStyle = {
      left: 0,
      width: 36 + state.oWidth * 12,
      height: 60,
      borderRadius: 24,
      borderWidth: 6,
    };

    const qLeft = oStyle.left + oStyle.width + gap;
    const qStyle = {
      left: qLeft,
      width: 36 + state.qWidth * 12,
      height: 48,
      borderRadius: 24,
      borderWidth: 6,
    };

    const qStickHeight = 60 - Math.round(qStyle.height * 0.5);
    const qStickStyle = {
      left: qLeft + qStyle.width - 6,
      top: 60 - qStickHeight,
      width: 6,
      height: qStickHeight,
    };

    const uLeft = qStyle.left + qStyle.width + gap;
    const uStyle = {
      left: uLeft,
      width: 36 + state.uWidth * 12,
      height: 60,
      borderRadius: '0 0 24px 24px',
      borderWidth: '0 6px 6px 6px',
    }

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
