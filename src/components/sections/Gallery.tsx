import { useCallback, useState } from "react";
import { ArrowUpRight, MapPin, Maximize2 } from "lucide-react";
import { track, useClinic, useContent } from "../../lib/siteContent";
import { Lightbox } from "../ui/Lightbox";
export function Gallery() {
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const clinic = useClinic();
  const {
    gallery,
    copy: { gallery: copy },
  } = useContent();
  const images = gallery.images
    .filter((i) => i.visible)
    .map((i) => ({ ...i, src: i.imageUrl, width: 1200, height: 800 }));
  if (!images.length) return null;
  return (
    <section id="gallery" className="section-space clinic-new">
      <div className="page-shell clinic-layout">
        <div className="clinic-photos">
          {images.map((photo, i) => (
            <button
              key={photo.id}
              className="clinic-photo"
              onClick={() => setOpen(i)}
              aria-label={
                i === 0
                  ? "View the clinic treatment room"
                  : `View ${photo.caption || photo.alt}`
              }
            >
              <img
                src={photo.src}
                alt={photo.alt}
                width={1200}
                height={800}
                loading="lazy"
              />
              <span>
                <Maximize2 size={18} />
                {photo.caption || copy.imageButton}
              </span>
            </button>
          ))}
        </div>
        <div className="clinic-copy">
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2>
            {copy.title}
            <br />
            <em>{copy.titleAccent}</em>
          </h2>
          <p>{gallery.description}</p>
          <div className="clinic-address">
            <MapPin size={22} />
            <div>
              <strong>{clinic.name}</strong>
              <span>{clinic.address}</span>
            </div>
          </div>
          <p className="small-copy">{clinic.accessibilityNote}</p>
          <a
            href={clinic.mapsUrl}
            className="action-primary"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("directions")}
          >
            {copy.directionsButton}
            <ArrowUpRight size={18} />
          </a>
        </div>
      </div>
      <Lightbox
        images={images}
        index={open}
        onClose={close}
        onNavigate={setOpen}
      />
    </section>
  );
}
