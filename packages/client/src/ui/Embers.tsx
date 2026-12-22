/** Sparks that rise inside the frame. Only decoration: they never go over the map. */
export function Embers({ count = 10 }: { count?: number }) {
  return (
    <span className="embers" aria-hidden>
      {Array.from({ length: count }, (_, index) => (
        <i
          key={index}
          style={{
            // Steps that do not repeat a pattern the eye can follow.
            left: `${(index * 61.8 + 7) % 100}%`,
            animationDelay: `${-((index * 2.7) % 9)}s`,
            animationDuration: `${6 + ((index * 1.9) % 5)}s`,
          }}
        />
      ))}
    </span>
  );
}
