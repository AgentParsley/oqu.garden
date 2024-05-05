import * as React from 'react';

export function Oqu() {
  return (
    <div id="oqu-container" className="flex gap-1.5">
      <div className="relative w-12 *:absolute *:ease-in-out *:duration-1000">
        <div id="oqu-o" className="border-emerald-500" />
      </div>
      <div className="relative w-12 *:absolute *:ease-in-out *:duration-1000">
        <div id="oqu-q" className="border-emerald-500" />
        <div id="oqu-q-stick" className="bg-emerald-500" />
      </div>
      <div className="relative w-12 *:absolute *:ease-in-out *:duration-1000">
        <div id="oqu-u" className="border-emerald-500" />
      </div>
    </div>
  );
}
