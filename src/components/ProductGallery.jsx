import { useState } from 'react';
export default function ProductGallery({ images, name }) {
  const [current, setCurrent] = useState(0);
  return <div className="gallery"><div className="gallery-main"><img src={images[current]} alt={name} /></div><div className="gallery-thumbs">{images.map((image, i) => <button key={`${image}-${i}`} onClick={() => setCurrent(i)} aria-label={`${name}, сүрөт ${i + 1}`} aria-pressed={current === i}><img src={image} alt="" /></button>)}</div></div>;
}
