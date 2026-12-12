import treatmentRoomLarge from "../assets/images/treatment-room-1200.webp";
import treatmentRoomSmall from "../assets/images/treatment-room-700.webp";
export interface GalleryImage {
  id: string;
  src: string;
  srcSet?: string;
  sizes?: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
}
/** The clinic tour contains only the supplied clinic photograph. */
export const galleryImages: readonly GalleryImage[] = [
  {
    id: "treatment-room",
    src: treatmentRoomLarge,
    srcSet: `${treatmentRoomSmall} 700w, ${treatmentRoomLarge} 1200w`,
    sizes: "(min-width: 1024px) 50vw, 100vw",
    width: 1200,
    height: 800,
    alt: "The dental treatment room at Jaskani Dental Care",
    caption: "The treatment room at our G-13 clinic",
  },
];
export const heroImage = galleryImages[0];
