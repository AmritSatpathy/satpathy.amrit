import { Hero } from "@/components/home/hero";
import { Impact } from "@/components/home/impact";
import { FocusAreas } from "@/components/home/focus-areas";
import { FeaturedWork } from "@/components/home/featured-work";
import { NowPreview } from "@/components/home/now-preview";

/**
 * Homepage. Composed from content-driven sections. The hero, focus areas, and
 * featured work respond to the selected role; everything reads from `content/`.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Impact />
      <FocusAreas />
      <FeaturedWork />
      <NowPreview />
    </>
  );
}
