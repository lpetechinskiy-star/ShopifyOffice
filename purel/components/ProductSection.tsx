"use client";

import { useSelection } from "@/lib/selection";
import { ProductCard } from "./ProductCard";
import { ProductGallery } from "./ProductGallery";

export function ProductSection() {
  const { variant } = useSelection();
  return (
    <section id="product" aria-labelledby="product-title" className="aura aura-product aura-fade scroll-mt-20 py-16 md:py-28" data-testid="product-section">
      <div className="container-page grid gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          {/* remount on finish change so the gallery starts at the first image */}
          <ProductGallery key={variant.id} images={variant.images} label={`${variant.name} product images`} />
        </div>
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <ProductCard />
          </div>
        </div>
      </div>
    </section>
  );
}
