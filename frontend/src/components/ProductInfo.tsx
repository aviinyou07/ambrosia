"use client";
import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Product } from '@/lib/apis';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import SizeGuideModal from './SizeGuideModal';

interface ProductInfoProps {
  product: Product;
}

export default function ProductInfo({ product }: ProductInfoProps) {
  const variantMap = useMemo(() => {
    const map = new Map<string, { stock: number; sku?: string }>();
    if (product.variants && product.variants.length > 0) {
      for (const v of product.variants) {
        map.set(v.size, { stock: v.stock, sku: v.sku });
      }
    }
    return map;
  }, [product.variants]);

  const firstAvailableSize = useMemo(() => {
    if (product.variants && product.variants.length > 0) {
      const available = product.variants.find((v) => v.stock > 0);
      return available?.size || product.sizes[0] || '';
    }
    return product.sizes[0] || '';
  }, [product.variants, product.sizes]);

  const [selectedSize, setSelectedSize] = useState(firstAvailableSize);
  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<number | null>(0);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [isAddedFeedback, setIsAddedFeedback] = useState(false);
  const [wishlistNotice, setWishlistNotice] = useState<string | null>(null);

  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useAuth();
  const router = useRouter();

  const wishlisted = isWishlisted(product.id);
  const selectedVariant = selectedSize ? variantMap.get(selectedSize) : undefined;
  const selectedSizeStock = selectedVariant ? selectedVariant.stock : (product.totalStock ?? 0);
  const isOutOfStock = !selectedSize || (variantMap.size > 0 && selectedSizeStock <= 0);

  const handleSizeSelect = (size: string) => {
    setSelectedSize(size);
    const maxAllowed = variantMap.get(size)?.stock ?? 10;
    setQuantity((prev) => Math.max(1, Math.min(prev, maxAllowed > 0 ? maxAllowed : 1)));
  };

  const accordions = useMemo(() => {
    const list: Array<{ title: string; content: string }> = [];
    if (product.description) {
      list.push({ title: 'Product Description', content: product.description });
    }
    if (product.materialAndCare) {
      list.push({ title: 'Material & Care', content: product.materialAndCare });
    }
    if (product.shippingAndReturns) {
      list.push({ title: 'Shipping & Returns', content: product.shippingAndReturns });
    }
    return list;
  }, [product.description, product.materialAndCare, product.shippingAndReturns]);

  const toggleAccordion = (index: number) => {
    setOpenAccordion(openAccordion === index ? null : index);
  };

  const cartItemPayload = {
    id: product.id,
    title: product.title,
    slug: product.slug,
    price: product.price,
    originalPrice: product.originalPrice,
    image: product.images[0] || '',
    size: selectedSize,
    maxStock: variantMap.size > 0 ? selectedSizeStock : undefined,
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(cartItemPayload, quantity);
    setIsAddedFeedback(true);
    setTimeout(() => setIsAddedFeedback(false), 2000);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    addToCart(cartItemPayload, quantity);
    router.push('/checkout');
  };

  const handleWishlist = async () => {
    const res = await toggleWishlist(product.id);
    if (res.requiresAuth) {
      setWishlistNotice('Sign in to save pieces to your wishlist.');
      setTimeout(() => setWishlistNotice(null), 3000);
    }
  };

  const specs = [
    product.fabric ? { label: 'Fabric', value: product.fabric } : null,
    product.style ? { label: 'Style', value: product.style } : null,
    product.color ? { label: 'Color', value: product.color } : null,
    selectedVariant?.sku ? { label: 'SKU', value: selectedVariant.sku } : null,
  ].filter((x): x is { label: string; value: string } => x !== null);

  return (
    <div className="w-full flex flex-col gap-6">
      <div>
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-[28px] md:text-[34px] font-serif text-gray-900 tracking-wide mb-3 leading-snug">
            {product.title}
          </h1>
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`p-2.5 border transition-colors shrink-0 cursor-pointer ${
              wishlisted ? 'border-[#b52a5c] text-[#b52a5c] bg-pink-50/40' : 'border-gray-200 text-gray-500 hover:border-[#4e342e]'
            }`}
          >
            {wishlisted ? '♥' : '♡'}
          </button>
        </div>

        {wishlistNotice && (
          <p className="text-xs text-[#4e342e] mb-2">{wishlistNotice}</p>
        )}

        <div className="flex items-center gap-4 mb-2">
          <span className="text-[#4e342e] text-[22px] font-medium tracking-wide">
            ₹{product.price.toLocaleString('en-IN')}
          </span>
          {product.originalPrice > product.price && (
            <span className="text-gray-400 line-through text-[16px]">
              ₹{product.originalPrice.toLocaleString('en-IN')}
            </span>
          )}
          {product.discountPercentage > 0 && (
            <span className="bg-[#b52a5c] text-white text-[10px] font-semibold px-2 py-1 uppercase tracking-wider">
              {product.discountPercentage}% OFF
            </span>
          )}
        </div>
        <p className="text-gray-500 text-sm font-light">Inclusive of all taxes.</p>
      </div>

      {specs.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 py-3 border-y border-gray-100 text-xs">
          {specs.map((s) => (
            <div key={s.label} className="flex gap-1.5">
              <span className="text-gray-400 uppercase tracking-wider">{s.label}:</span>
              <span className="text-gray-800 font-medium">{s.value}</span>
            </div>
          ))}
        </div>
      )}

      {product.sizes.length > 0 && (
        <div>
          <div className="flex justify-between items-center mb-3">
            <span className="text-gray-900 text-sm font-medium uppercase tracking-wide">
              Size: <span className="font-bold">{selectedSize}</span>
              {variantMap.size > 0 && selectedSizeStock > 0 && selectedSizeStock <= 5 && (
                <span className="ml-2 text-xs text-amber-700 font-normal normal-case">
                  (Only {selectedSizeStock} left)
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setIsSizeGuideOpen(true)}
              className="text-gray-500 text-[13px] underline hover:text-[#4e342e] transition-colors cursor-pointer"
            >
              Size Guide
            </button>
          </div>
          <div className="flex flex-wrap gap-3">
            {product.sizes.map((size) => {
              const stock = variantMap.has(size) ? variantMap.get(size)!.stock : 0;
              const soldOut = variantMap.size > 0 && stock <= 0;
              return (
                <button
                  key={size}
                  type="button"
                  disabled={soldOut}
                  onClick={() => handleSizeSelect(size)}
                  className={`px-4 h-11 min-w-11 flex items-center justify-center text-[13px] border transition-all duration-200 ${
                    soldOut
                      ? 'border-gray-200 text-gray-300 line-through cursor-not-allowed bg-gray-50'
                      : selectedSize === size
                        ? 'border-[#4e342e] bg-[#4e342e] text-white cursor-pointer'
                        : 'border-gray-200 text-gray-700 hover:border-[#4e342e] cursor-pointer'
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!isOutOfStock && (
        <div className="flex items-center gap-4">
          <span className="text-xs font-medium uppercase tracking-wider text-gray-700">Quantity</span>
          <div className="flex items-center border border-gray-200">
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              −
            </button>
            <span className="w-10 text-center text-xs font-semibold text-gray-900">{quantity}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() =>
                setQuantity((q) =>
                  variantMap.size > 0 ? Math.min(selectedSizeStock, q + 1) : q + 1
                )
              }
              className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleAddToCart}
          className="w-full py-4 border border-[#4e342e] text-[#4e342e] bg-white font-medium tracking-[0.15em] uppercase text-[13px] hover:bg-[#4e342e] hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isOutOfStock ? 'Out of Stock' : isAddedFeedback ? '✓ Added to Bag!' : 'Add to Cart'}
        </button>
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleBuyNow}
          className="w-full py-4 border border-[#4e342e] bg-[#4e342e] text-white font-medium tracking-[0.15em] uppercase text-[13px] hover:bg-[#3e2a25] transition-colors cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isOutOfStock ? 'Unavailable' : 'Buy it Now'}
        </button>
      </div>

      {accordions.length > 0 && (
        <div className="mt-2 border-t border-gray-200">
          {accordions.map((item, index) => (
            <div key={index} className="border-b border-gray-200">
              <button
                type="button"
                aria-expanded={openAccordion === index}
                className="w-full py-5 flex justify-between items-center text-left cursor-pointer"
                onClick={() => toggleAccordion(index)}
              >
                <span className="text-gray-900 text-[14px] font-medium tracking-wide uppercase">{item.title}</span>
                <span className="text-gray-400 text-xl font-light">
                  {openAccordion === index ? '−' : '+'}
                </span>
              </button>
              <div
                className={`overflow-hidden transition-all duration-300 ease-in-out ${
                  openAccordion === index ? 'max-h-[600px] pb-5 opacity-100' : 'max-h-0 opacity-0'
                }`}
              >
                <p className="text-gray-600 text-sm font-light leading-relaxed whitespace-pre-line">{item.content}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <SizeGuideModal isOpen={isSizeGuideOpen} onClose={() => setIsSizeGuideOpen(false)} />
    </div>
  );
}
