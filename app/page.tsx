import { Hero } from "@/components/home/hero";
import { Impact } from "@/components/home/impact";
import { FeaturedWork } from "@/components/home/featured-work";
import { NowPreview } from "@/components/home/now-preview";

/**
 * Homepage. Composed from content-driven sections. The hero summary, impact
 * metrics, and featured work all respond to the selected role; everything
 * reads from `content/`.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Impact />
      <FeaturedWork />
      <NowPreview />
    </>
  );
}
