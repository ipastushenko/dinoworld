import { useState } from 'react';

/** A kind's picture from public/dinos (its emoji while the picture is missing). */
export function DinoPicture({
  species,
  emoji,
  size = 96,
}: {
  species: string;
  emoji: string;
  size?: number;
}) {
  const [broken, setBroken] = useState(false);
  if (broken) return <span className="big">{emoji}</span>;
  return (
    <img
      className="pedia-pic"
      src={`${import.meta.env.BASE_URL}dinos/${species}.png`}
      alt={emoji}
      width={size}
      height={size}
      onError={() => {
        setBroken(true);
      }}
    />
  );
}
