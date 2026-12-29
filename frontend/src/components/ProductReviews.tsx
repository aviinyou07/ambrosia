"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  deleteProductReview,
  getProductReviews,
  ProductReviewItem,
  submitProductReview,
} from '@/lib/apis';
import { useAuth } from '@/context/AuthContext';

export default function ProductReviews({ productId }: { productId: string }) {
  const { user, isAuthenticated } = useAuth();
  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [totalReviews, setTotalReviews] = useState(0);
  const [averageRating, setAverageRating] = useState(0);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const refreshReviews = async () => {
    const res = await getProductReviews(productId);
    if (res.success && res.data) {
      setReviews(res.data.reviews);
      setTotalReviews(res.data.totalReviews);
      setAverageRating(res.data.averageRating);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    void getProductReviews(productId).then((res) => {
      if (!active) return;
      if (res.success && res.data) {
        setReviews(res.data.reviews);
        setTotalReviews(res.data.totalReviews);
        setAverageRating(res.data.averageRating);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [productId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setFeedback(null);
    setSubmitting(true);
    const res = await submitProductReview({
      product_id: productId,
      rating,
      title: title.trim() || undefined,
      comment: comment.trim(),
    });
    setSubmitting(false);
    if (!res.success) {
      setFeedback({ text: res.message || 'Could not submit review.', ok: false });
      return;
    }
    setTitle('');
    setComment('');
    setRating(5);
    setFeedback({ text: 'Thank you! Your review has been published.', ok: true });
    void refreshReviews();
  };

  const handleDelete = async (id: string) => {
    const res = await deleteProductReview(id);
    if (res.success) {
      void refreshReviews();
    }
  };

  return (
    <section className="w-full max-w-[1500px] mx-auto px-4 md:px-8 py-14 border-t border-gray-100">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 space-y-4">
          <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase block">
            Customer Reviews
          </span>
          <h2 className="font-serif text-2xl md:text-3xl text-gray-900">Verified Impressions</h2>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-serif text-[#4e342e]">
              {averageRating > 0 ? averageRating.toFixed(1) : 'New'}
            </span>
            <span className="text-xs text-gray-500">
              {totalReviews > 0 ? `Based on ${totalReviews} review${totalReviews > 1 ? 's' : ''}` : 'Be the first to review'}
            </span>
          </div>

          {isAuthenticated ? (
            <form onSubmit={handleSubmit} className="bg-[#faf9f8] p-5 border border-gray-100 space-y-3 text-xs mt-4">
              <h3 className="font-serif text-sm uppercase tracking-wider text-gray-900">Write a Review</h3>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} stars`}
                    onClick={() => setRating(star)}
                    className={`text-lg cursor-pointer ${star <= rating ? 'text-amber-500' : 'text-gray-300'}`}
                  >
                    ★
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Headline (optional)"
                className="w-full border border-gray-200 bg-white p-2.5 outline-none focus:border-[#4e342e]"
              />
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share notes on fit, fabric, and craftsmanship..."
                className="w-full border border-gray-200 bg-white p-2.5 outline-none focus:border-[#4e342e]"
              />
              {feedback && (
                <p className={feedback.ok ? 'text-emerald-700' : 'text-red-600'}>{feedback.text}</p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#4e342e] text-white uppercase tracking-[0.2em] font-semibold hover:bg-[#3e2a25] cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Post Review'}
              </button>
            </form>
          ) : (
            <div className="bg-[#faf9f8] p-5 border border-gray-100 text-xs text-gray-600 space-y-2">
              <p>Sign in to share a verified review of this piece.</p>
              <Link href="/auth/login" className="text-[#4e342e] font-semibold underline inline-block">
                Sign In →
              </Link>
            </div>
          )}
        </div>

        <div className="lg:col-span-8 space-y-4">
          {loading ? (
            <p className="text-xs text-gray-400">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <div className="bg-[#faf9f8] p-8 border border-gray-100 text-xs text-gray-500">
              No reviews posted for this ensemble yet.
            </div>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="border-b border-gray-100 pb-5 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-amber-500 tracking-wider">
                      {'★'.repeat(rev.rating)}
                      <span className="text-gray-300">{'★'.repeat(5 - rev.rating)}</span>
                    </span>
                    <strong className="text-gray-900">{rev.reviewer_name}</strong>
                    {rev.is_verified_purchase && (
                      <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] uppercase tracking-wider">
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-gray-400">
                    <span>{new Date(rev.created_at).toLocaleDateString('en-IN')}</span>
                    {(user?.role === 'admin' || (user && rev.user_id === user.id)) && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(rev.id)}
                        className="text-red-500 hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
                {rev.title && <h4 className="font-semibold text-gray-800">{rev.title}</h4>}
                <p className="text-gray-600 leading-relaxed whitespace-pre-line">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
