import { FAQ } from "@/components/FAQ";
import { Anatomy } from "@/components/Anatomy";
import { Features } from "@/components/Features";
import { FinalCTA } from "@/components/FinalCTA";
import { Hero } from "@/components/Hero";
import { HowItWorks } from "@/components/HowItWorks";
import { ProblemSolution } from "@/components/ProblemSolution";
import { ProductDemo } from "@/components/ProductDemo";
import { ProductSection } from "@/components/ProductSection";
import { Reviews } from "@/components/Reviews";
import { TrustBar } from "@/components/TrustBar";
import { StickyAddToCart } from "@/components/StickyAddToCart";
import { product } from "@/data/product";
import { site } from "@/data/site";

export default function Home() {
  // Product structured data. No price is published while it is a placeholder,
  // and no ratings are claimed.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    brand: { "@type": "Brand", name: site.name },
    image: product.variants.map((v) => new URL(v.images[0].src.src, site.url).toString()),
    ...(product.pricing.isPlaceholder
      ? {}
      : {
          offers: product.variants.map((v) => ({
            "@type": "Offer",
            priceCurrency: site.currency,
            price: (v.priceCents / 100).toFixed(2),
            availability: v.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          })),
        }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Hero />
      <TrustBar />
      <ProblemSolution />
      <HowItWorks />
      <ProductDemo />
      <Anatomy />
      <Features />
      <ProductSection />
      <Reviews />
      <FAQ />
      <FinalCTA />
      <StickyAddToCart />
    </>
  );
}
